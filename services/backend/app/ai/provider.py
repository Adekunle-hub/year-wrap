from functools import lru_cache

from app.ai.types import AIProvider
from app.core.config import get_settings


@lru_cache
def get_ai_provider() -> AIProvider:
    settings = get_settings()
    provider = settings.resolved_ai_provider

    if provider == "gemini":
        from app.ai.gemini_provider import GeminiProvider

        return GeminiProvider(api_key=settings.gemini_api_key, model=settings.gemini_model, transcribe_model=settings.gemini_transcribe_model)  # type: ignore[arg-type]
    if provider == "openai":
        from app.ai.openai_provider import OpenAIProvider

        return OpenAIProvider(api_key=settings.openai_api_key, model=settings.openai_model)  # type: ignore[arg-type]

    from app.ai.mock_provider import mock_provider

    return mock_provider
