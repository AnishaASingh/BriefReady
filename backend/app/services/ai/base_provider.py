from abc import ABC, abstractmethod


class AIProviderError(Exception):
    """Base error for AI provider failures."""


class AIConfigurationError(AIProviderError):
    """Raised when required AI provider environment configuration is missing or invalid."""


class AITimeoutError(AIProviderError):
    """Raised when an AI provider request exceeds the configured timeout."""


class AIRateLimitError(AIProviderError):
    """Raised when an AI provider rejects a request due to rate limiting (429)."""


class AIInvalidResponseError(AIProviderError):
    """Raised when an AI provider returns malformed or schema-invalid output."""


class BaseAIProvider(ABC):
    provider_name: str
    model_name: str

    @abstractmethod
    def generate_structured_json(self, system_prompt: str, user_prompt: str) -> str:
        """
        Send prompts to the configured LLM and return a raw JSON string.
        Implementations must enforce timeouts and must never log API keys or raw client text.
        """
