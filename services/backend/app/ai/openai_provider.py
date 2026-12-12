
import json

import httpx

from app.ai.prompts import FOLLOW_UP_SYSTEM_PROMPT, STORYBOARD_SYSTEM_PROMPT, build_storyboard_user_prompt
from app.ai.types import AIProvider, FollowUpQuestion, MediaForAnalysis, MediaSuggestion, StoryContext

OPENAI_ENDPOINT = "https://api.openai.com/v1/chat/completions"


class OpenAIProvider(AIProvider):
    name = "openai"

    def __init__(self, api_key: str, model: str = "gpt-4o-mini") -> None:
        self._api_key = api_key
        self._model = model

    def _call(self, system_prompt: str, user_prompt: str, timeout: float = 20.0) -> str:
        body = {
            "model": self._model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            "response_format": {"type": "json_object"},
            "temperature": 0.7,
        }
        headers = {"Authorization": f"Bearer {self._api_key}"}
        with httpx.Client(timeout=timeout) as client:
            resp = client.post(OPENAI_ENDPOINT, headers=headers, json=body)
            resp.raise_for_status()
            data = resp.json()
        return data["choices"][0]["message"]["content"]

    def analyze_media(self, items: list[MediaForAnalysis], consent_granted: bool) -> list[MediaSuggestion]:
        if not consent_granted or not items:
            return []
        raise NotImplementedError("OpenAIProvider.analyze_media is unverified/unimplemented in this build")

    def transcribe_audio(self, audio_url: str, consent_granted: bool) -> str | None:
        if not consent_granted:
            return None
        raise NotImplementedError("OpenAIProvider.transcribe_audio is unverified/unimplemented in this build")

    def generate_follow_up_questions(self, context: StoryContext, max_questions: int) -> list[FollowUpQuestion]:
        prompt = (
            f"User's first name: {context.first_name}. Year: {context.year}. "
            f"Existing answers: {json.dumps(context.answers)}. "
            f"Return a JSON object: "
            '{"questions": [{"id": str, "prompt": str, "suggested_quick_replies": [str]}]}, '
            f"at most {max_questions} items."
        )
        raw = self._call(FOLLOW_UP_SYSTEM_PROMPT, prompt)
        parsed = json.loads(raw)
        return [FollowUpQuestion(**item) for item in parsed.get("questions", [])][:max_questions]

    def generate_storyboard_draft(self, context: StoryContext) -> dict:
        context_json = json.dumps(
            {
                "year": context.year,
                "first_name": context.first_name,
                "theme": context.theme,
                "tone_hint": context.tone_hint,
                "statistics": context.statistics,
                "answers": context.answers,
                "available_media": context.available_media,
            }
        )
        raw = self._call(STORYBOARD_SYSTEM_PROMPT, build_storyboard_user_prompt(context_json))
        return json.loads(raw)
