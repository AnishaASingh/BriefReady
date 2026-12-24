import logging
import httpx

from app.core.config import get_settings
from app.services.ai.base_provider import (
    AIConfigurationError,
    AIProviderError,
    AIRateLimitError,
    AITimeoutError,
    BaseAIProvider,
)

logger = logging.getLogger("briefready.ai")


class GeminiProvider(BaseAIProvider):
    provider_name = "gemini"

    def __init__(self, api_key: str, model_name: str, timeout_seconds: float, temperature: float):
        self._api_key = api_key
        self.model_name = model_name
        self._timeout = timeout_seconds
        self._temperature = temperature

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        url = (
            f"https://generativelanguage.googleapis.com/v1beta/models/"
            f"{self.model_name}:generateContent"
        )
        payload = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": {
                "temperature": self._temperature,
                "responseMimeType": "application/json",
            },
        }
        headers = {
            "Content-Type": "application/json",
            "x-goog-api-key": self._api_key,
        }

        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            logger.warning("Gemini API request timed out after %.1fs", self._timeout)
            raise AITimeoutError("AI analysis request timed out. Please retry.") from exc
        except httpx.RequestError as exc:
            logger.warning("Gemini API connection error: %s", type(exc).__name__)
            raise AIProviderError("Unable to reach the configured AI provider.") from exc

        if response.status_code == 429:
            raise AIRateLimitError("AI provider rate limit reached. Please try again shortly.")
        if response.status_code in (401, 403):
            raise AIConfigurationError("AI provider rejected the configured API key.")
        if response.status_code >= 400:
            logger.warning("Gemini API returned HTTP %s", response.status_code)
            raise AIProviderError(f"AI provider returned an error (HTTP {response.status_code}).")

        data = response.json()
        candidates = data.get("candidates") or []
        if not candidates:
            raise AIProviderError("AI provider returned no output candidates.")
        parts = (candidates[0].get("content") or {}).get("parts") or []
        text = "".join(part.get("text", "") for part in parts if isinstance(part, dict)).strip()
        if not text:
            raise AIProviderError("AI provider returned an empty response.")
        return text


class OpenAICompatibleProvider(BaseAIProvider):
    provider_name = "openai"

    def __init__(
        self,
        api_key: str,
        model_name: str,
        base_url: str,
        timeout_seconds: float,
        temperature: float,
    ):
        self._api_key = api_key
        self.model_name = model_name
        self._base_url = base_url.rstrip("/")
        self._timeout = timeout_seconds
        self._temperature = temperature

    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        url = f"{self._base_url}/chat/completions"
        payload = {
            "model": self.model_name,
            "temperature": self._temperature,
            "response_format": {"type": "json_object"},
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
        }
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self._api_key}",
        }

        try:
            with httpx.Client(timeout=self._timeout) as client:
                response = client.post(url, json=payload, headers=headers)
        except httpx.TimeoutException as exc:
            logger.warning("OpenAI-compatible request timed out after %.1fs", self._timeout)
            raise AITimeoutError("AI analysis request timed out. Please retry.") from exc
        except httpx.RequestError as exc:
            logger.warning("OpenAI-compatible connection error: %s", type(exc).__name__)
            raise AIProviderError("Unable to reach the configured AI provider.") from exc

        if response.status_code == 429:
            raise AIRateLimitError("AI provider rate limit reached. Please try again shortly.")
        if response.status_code in (401, 403):
            raise AIConfigurationError("AI provider rejected the configured API key.")
        if response.status_code >= 400:
            logger.warning("OpenAI-compatible API returned HTTP %s", response.status_code)
            raise AIProviderError(f"AI provider returned an error (HTTP {response.status_code}).")

        data = response.json()
        choices = data.get("choices") or []
        if not choices:
            raise AIProviderError("AI provider returned no completion choices.")
        content = (choices[0].get("message") or {}).get("content")
        if not content or not str(content).strip():
            raise AIProviderError("AI provider returned an empty response.")
        return str(content).strip()


def get_ai_provider() -> BaseAIProvider:
    settings = get_settings()
    provider_name = (settings.ai_provider or "").strip().lower()
    api_key = (settings.ai_api_key or "").strip()

    if not api_key or api_key == "YOUR_AI_PROVIDER_API_KEY":
        raise AIConfigurationError(
            "AI provider API key is not configured. Set AI_PROVIDER, AI_API_KEY, and AI_MODEL in backend/.env."
        )

    if provider_name == "gemini":
        return GeminiProvider(
            api_key=api_key,
            model_name=settings.ai_model or "gemini-2.5-flash",
            timeout_seconds=settings.ai_timeout_seconds,
            temperature=settings.ai_temperature,
        )

    if provider_name == "groq":
        return OpenAICompatibleProvider(
            api_key=api_key,
            model_name=settings.ai_model or "llama-3.3-70b-versatile",
            base_url=settings.ai_base_url or "https://api.groq.com/openai/v1",
            timeout_seconds=settings.ai_timeout_seconds,
            temperature=settings.ai_temperature,
        )

    if provider_name == "openai":
        return OpenAICompatibleProvider(
            api_key=api_key,
            model_name=settings.ai_model or "gpt-4o-mini",
            base_url=settings.ai_base_url or "https://api.openai.com/v1",
            timeout_seconds=settings.ai_timeout_seconds,
            temperature=settings.ai_temperature,
        )

    raise AIConfigurationError(
        f"Unsupported AI_PROVIDER '{settings.ai_provider}'. Supported values: gemini, groq, openai."
    )
