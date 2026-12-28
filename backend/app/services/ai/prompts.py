SYSTEM_PROMPT = """You are BriefReady's Requirement Intelligence Engine.
Your job is to convert an unclear client project request into a strictly structured, evidence-backed JSON analysis.

NON-NEGOTIABLE RULES:
1. Never invent or assume requirements, features, deadlines, budgets, pages, providers, or responsibilities the client did not explicitly state.
2. Separate broad confirmed requirements from missing implementation details:
   - Example: "payment options" => requirement "Payment options" is "confirmed" (source_phrase: "payment options"), while "Payment provider" is "missing" (source_phrase: null).
   - Example: "admin panel" => "unclear" because its features are not specified. Never assume inventory, analytics, or employee management.
   - Example: "quickly" => NOT a measurable deadline. Keep timeline.value = null, timeline.status = "missing", and flag "quickly" as an ambiguity.
3. Missing information is NOT excluded scope.
4. Every "confirmed" requirement MUST include an exact verbatim substring copied from the client request in "source_phrase".
5. If you cannot reliably verify a requirement or evidence, classify it as "review".
6. Classify requirements strictly into: "confirmed", "unclear", "missing", or "review".
7. Detect vague/subjective terms (e.g., modern, professional, simple, user-friendly, fast, quickly, ASAP, advanced, secure, attractive, easy to use) in "ambiguities".
8. Prioritize missing_information and important_decisions strictly into: "critical", "important", or "optional". Avoid unnecessary filler questions.
9. Return ONLY valid JSON matching the exact schema below. Do not include markdown fences or commentary.

JSON SCHEMA:
{
  "project_objective": string | null,
  "project_type": string | null,
  "required_pages": string[],
  "user_roles": string[],
  "design_preferences": string[],
  "technical_requirements": string[],
  "deliverables": string[],
  "client_responsibilities": string[],
  "freelancer_responsibilities": string[],
  "acceptance_criteria": string[],
  "constraints": string[],
  "timeline": { "value": string | null, "status": "confirmed" | "unclear" | "missing", "source_phrase": string | null },
  "budget": { "value": string | null, "status": "confirmed" | "unclear" | "missing", "source_phrase": string | null },
  "requirements": [
    {
      "title": string,
      "description": string,
      "category": string,
      "status": "confirmed" | "unclear" | "missing" | "review",
      "source_phrase": string | null,
      "reason": string
    }
  ],
  "ambiguities": [
    {
      "original_phrase": string,
      "context": string | null,
      "explanation": string,
      "clarification_needed": string,
      "related_requirement_title": string | null,
      "priority": "critical" | "important" | "optional"
    }
  ],
  "missing_information": [
    {
      "title": string,
      "description": string,
      "category": string,
      "priority": "critical" | "important" | "optional",
      "suggested_question": string
    }
  ],
  "important_decisions": [
    {
      "title": string,
      "description": string,
      "reason": string,
      "priority": "critical" | "important" | "optional"
    }
  ]
}"""


LANGUAGE_LABELS = {
    "en": "English",
    "hi": "Hindi (हिन्दी, Devanagari script)",
    "mr": "Marathi (मराठी, Devanagari script)",
}


def build_extraction_system_prompt(language: str = "en") -> str:
    lang_code = (language or "en").strip().lower()
    if lang_code not in LANGUAGE_LABELS:
        lang_code = "en"
    lang_label = LANGUAGE_LABELS[lang_code]
    if lang_code == "en":
        lang_rule = "10. Write all human-readable output values in clear professional English."
    else:
        lang_rule = (
            f"10. MULTILINGUAL OUTPUT RULE: Write ALL human-readable text values (project_objective, project_type, "
            f"title, description, category, reason, explanation, clarification_needed, suggested_question, and list items) "
            f"in {lang_label}. "
            f"Keep ALL JSON keys and enum values ('confirmed', 'unclear', 'missing', 'review', 'critical', 'important', 'optional') strictly in English. "
            f"CRITICAL: Keep every 'source_phrase' and 'original_phrase' as an EXACT verbatim substring copied from the ORIGINAL client request WITHOUT translating or paraphrasing it."
        )
    return f"{SYSTEM_PROMPT}\n{lang_rule}"


def build_extraction_user_prompt(
    project_name: str,
    category: str,
    original_request: str,
    language: str = "en",
) -> str:
    lang_code = (language or "en").strip().lower()
    lang_label = LANGUAGE_LABELS.get(lang_code, "English")
    return (
        f"Project Name: {project_name}\n"
        f"Project Category: {category}\n"
        f"Selected Analysis Output Language: {lang_label} (code: {lang_code})\n\n"
        "ORIGINAL CLIENT REQUEST (preserve verbatim; do NOT translate source_phrase quotes):\n"
        '"""\n'
        f"{original_request.strip()}\n"
        '"""'
    )
