from dataclasses import dataclass

from app.schemas.requirement import AIExtractionPayload
from app.services.ai.base_provider import BaseAIProvider
from app.services.ai.prompts import SYSTEM_PROMPT, build_extraction_user_prompt
from app.services.ai.provider_factory import get_ai_provider
from app.services.ai.response_parser import parse_and_validate_ai_output


@dataclass
class ExtractionResult:
    payload: AIExtractionPayload
    provider_name: str
    model_name: str


def extract_requirements(
    *,
    project_name: str,
    category: str,
    original_request: str,
    provider: BaseAIProvider | None = None,
) -> ExtractionResult:
    active_provider = provider or get_ai_provider()
    user_prompt = build_extraction_user_prompt(
        project_name=project_name,
        category=category,
        original_request=original_request,
    )
    raw_json = active_provider.generate_structured_json(
        system_prompt=SYSTEM_PROMPT,
        user_prompt=user_prompt,
    )
    validated = parse_and_validate_ai_output(raw_json, original_request)
    return ExtractionResult(
        payload=validated,
        provider_name=active_provider.provider_name,
        model_name=active_provider.model_name,
    )
