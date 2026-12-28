import json
import re
from pydantic import ValidationError

from app.schemas.requirement import AIExtractionPayload
from app.services.ai.base_provider import AIInvalidResponseError


def _normalize_whitespace(text: str) -> str:
    return re.sub(r"\s+", " ", text, flags=re.UNICODE).strip().casefold()


def _strip_code_fences(raw_text: str) -> str:
    cleaned = raw_text.strip()
    if cleaned.startswith("```"):
        cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned, flags=re.IGNORECASE)
        cleaned = re.sub(r"\s*```$", "", cleaned)
    return cleaned.strip()


def _verify_source_phrase(source_phrase: str | None, original_request: str) -> bool:
    if not source_phrase or not source_phrase.strip():
        return False
    return _normalize_whitespace(source_phrase) in _normalize_whitespace(original_request)


def parse_and_validate_ai_output(raw_text: str, original_request: str) -> AIExtractionPayload:
    """
    Safely parses raw LLM JSON, validates against Pydantic schema, and enforces
    BriefReady's source-phrase traceability rule:
      - Any 'confirmed' requirement whose source_phrase is missing or not found
        verbatim inside the original client request is downgraded to 'review'.
      - Same check applies to timeline/budget status if marked 'confirmed'.
    """
    cleaned = _strip_code_fences(raw_text)
    try:
        parsed_json = json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise AIInvalidResponseError("AI provider returned malformed JSON output.") from exc

    if not isinstance(parsed_json, dict):
        raise AIInvalidResponseError("AI provider output must be a JSON object.")

    try:
        validated = AIExtractionPayload.model_validate(parsed_json)
    except ValidationError as exc:
        first_err = exc.errors()[0] if exc.errors() else {}
        field_loc = ".".join(str(p) for p in first_err.get("loc", [])) or "response"
        raise AIInvalidResponseError(
            f"AI output failed schema validation at '{field_loc}'."
        ) from exc

    # Enforce strict source-phrase verification for confirmed items
    for req in validated.requirements:
        if req.status == "confirmed" and not _verify_source_phrase(req.source_phrase, original_request):
            req.status = "review"
            req.reason = (
                f"{req.reason} [Validation note: downgraded from confirmed to review because "
                "source_phrase could not be verified verbatim in the original client request.]"
            )

    if validated.timeline.status == "confirmed" and not _verify_source_phrase(
        validated.timeline.source_phrase, original_request
    ):
        validated.timeline.status = "unclear"

    if validated.budget.status == "confirmed" and not _verify_source_phrase(
        validated.budget.source_phrase, original_request
    ):
        validated.budget.status = "unclear"

    return validated
