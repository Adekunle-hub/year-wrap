"""
Gemini (Google Generative Language REST API): storyboard plans, voice-note
transcription and the short AI movie lines. Verified against the live API
with gemini-3.5-flash / gemini-3.5-flash-lite.

Speed: one shared HTTP client keeps the TLS connection to Google open
between requests (a new connection costs ~0.3-0.5s each time), and a model
that answered "quota exhausted" is skipped until the quota can have come
back, so the built-in planner answers at once instead of every movie
waiting on a request that will fail.
"""

import base64
import json
import logging
import re
import threading
import time
from pathlib import Path

import httpx

from app.ai.prompts import (
    FOLLOW_UP_SYSTEM_PROMPT,
    STORYBOARD_SYSTEM_PROMPT,
    build_storyboard_user_prompt,
    parse_story_line,
    story_line_prompt,
)
from app.ai.types import AIProvider, FollowUpQuestion, MediaForAnalysis, MediaSuggestion, StoryContext

logger = logging.getLogger(__name__)

AUDIO_MIME = {".webm": "audio/webm", ".ogg": "audio/ogg", ".mp3": "audio/mp3", ".m4a": "audio/aac", ".wav": "audio/wav"}
TRANSCRIBE_PROMPT = (
    "Transcribe this voice note word for word, in the language it is spoken. Reply with only "
    "the transcript, no quotes or notes. If nothing is said, reply [SILENCE]."
)
GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"

# Thread-safe; shared by request handlers and background tasks.
_client = httpx.Client(timeout=30.0, limits=httpx.Limits(max_keepalive_connections=8, keepalive_expiry=120))
_blocked_until: dict[str, float] = {}
_blocked_lock = threading.Lock()


class GeminiQuotaExhausted(RuntimeError):
    """The model's quota is used up; callers fall back without waiting."""


def _block_seconds(resp: httpx.Response) -> float:
    """How long to skip a model after a 429: 15 minutes for a daily limit
    (then try again), Google's retryDelay for a per-minute one."""
    text = resp.text
    if "PerDay" in text:
        return 15 * 60
    match = re.search(r'"retryDelay":\s*"(\d+(?:\.\d+)?)s"', text)
    return min(float(match.group(1)) + 1, 120) if match else 30


def _post(model: str, api_key: str, body: dict, timeout: float) -> dict:
    with _blocked_lock:
        wait = _blocked_until.get(model, 0) - time.monotonic()
    if wait > 0:
        raise GeminiQuotaExhausted(f"{model} quota exhausted; skipped (retrying in {wait:.0f}s)")
    url = GEMINI_ENDPOINT.format(model=model)
    for attempt in range(3):
        # Key goes in a header, never the URL: httpx error messages (and so
        # our logs) include the full URL.
        resp = _client.post(url, headers={"x-goog-api-key": api_key}, json=body, timeout=timeout)
        # 500/503: Google busy, usually gone in a second or two.
        if resp.status_code not in (500, 503) or attempt == 2:
            break
        time.sleep(1.5 * (attempt + 1))
    if resp.status_code == 429:
        with _blocked_lock:
            _blocked_until[model] = time.monotonic() + _block_seconds(resp)
        raise GeminiQuotaExhausted(f"{model} quota exhausted (429)")
    resp.raise_for_status()
    return resp.json()


class GeminiProvider(AIProvider):
    name = "gemini"

    def __init__(self, api_key: str, model: str = "gemini-3.5-flash", transcribe_model: str = "gemini-3.5-flash-lite") -> None:
        self._api_key = api_key
        self._model = model
        self._transcribe_model = transcribe_model

    def _call(self, system_prompt: str, user_prompt: str, timeout: float = 30.0, json_schema: dict | None = None, model: str | None = None) -> str:
        generation_config: dict = {
            "responseMimeType": "application/json",
            "temperature": 0.7,
            # Default thinking took ~30s for a storyboard; "low" takes ~5s.
            "thinkingConfig": {"thinkingLevel": "low"},
        }
        if json_schema is not None:
            generation_config["responseJsonSchema"] = json_schema
        body = {
            "system_instruction": {"parts": [{"text": system_prompt}]},
            "contents": [{"role": "user", "parts": [{"text": user_prompt}]}],
            "generationConfig": generation_config,
        }
        data = _post(model or self._model, self._api_key, body, timeout)
        return data["candidates"][0]["content"]["parts"][0]["text"]

    def analyze_media(self, items: list[MediaForAnalysis], consent_granted: bool) -> list[MediaSuggestion]:
        if not consent_granted or not items:
            return []
        # Real multimodal analysis would attach each item's URL as inline/file data;
        # left as a documented gap since no key/quota has been exercised here.
        raise NotImplementedError("GeminiProvider.analyze_media is unverified/unimplemented in this build")

    def _generate(self, model: str, parts: list[dict], *, json_out: bool, timeout: float = 120) -> str:
        generation_config: dict = {"temperature": 0.4, "thinkingConfig": {"thinkingLevel": "minimal"}}
        if json_out:
            generation_config["responseMimeType"] = "application/json"
        body = {"contents": [{"role": "user", "parts": parts}], "generationConfig": generation_config}
        data = _post(model, self._api_key, body, timeout)
        return data["candidates"][0]["content"]["parts"][0]["text"].strip()

    @staticmethod
    def _audio_part(audio_path: str) -> dict:
        path = Path(audio_path)
        mime = AUDIO_MIME.get(path.suffix.lower(), "audio/webm")
        return {"inline_data": {"mime_type": mime, "data": base64.b64encode(path.read_bytes()).decode()}}

    def transcribe_audio(self, audio_url: str, consent_granted: bool) -> str | None:
        """audio_url is a local file path (the voice note in our own storage)."""
        if not consent_granted:
            return None
        text = self._generate(self._transcribe_model, [self._audio_part(audio_url), {"text": TRANSCRIBE_PROMPT}], json_out=False)
        return None if not text or text.upper() == "[SILENCE]" else text

    def voice_story(self, audio_path: str, question: str, first_name: str) -> dict | None:
        """Transcribe a voice answer AND write its movie line, in one request
        (browser WebM takes Gemini 30-50s, and the free tier counts requests)."""
        raw = self._generate(
            self._transcribe_model,
            [self._audio_part(audio_path), {"text": story_line_prompt(question, first_name, answer=None)}],
            json_out=True,
        )
        return parse_story_line(raw, with_transcript=True)

    def text_story(self, text: str, question: str, first_name: str) -> dict | None:
        raw = self._generate(self._transcribe_model, [{"text": story_line_prompt(question, first_name, answer=text)}], json_out=True, timeout=20)
        return parse_story_line(raw, with_transcript=False)

    def generate_follow_up_questions(self, context: StoryContext, max_questions: int) -> list[FollowUpQuestion]:
        prompt = (
            f"User's first name: {context.first_name}. Year: {context.year}. "
            f"Existing answers: {json.dumps(context.answers)}. "
            f"Suggest up to {max_questions} follow-up questions as a JSON array of "
            '{"id": str, "prompt": str, "suggested_quick_replies": [str]}.'
        )
        raw = self._call(FOLLOW_UP_SYSTEM_PROMPT, prompt)
        parsed = json.loads(raw)
        return [FollowUpQuestion(**item) for item in parsed][:max_questions]

    def generate_storyboard_draft(self, context: StoryContext) -> dict:
        from app.ai.awards import photo_facts

        context_json = json.dumps(
            {
                "year": context.year,
                "first_name": context.first_name,
                "theme": context.theme,
                "tone_hint": context.tone_hint,
                "statistics": context.statistics,
                "answers": context.answers,
                "photo_facts": photo_facts(context.available_media),
                "available_media": context.available_media,
            }
        )
        user_prompt = build_storyboard_user_prompt(context_json)
        models = _storyboard_models(self._model)
        last_error: Exception = RuntimeError("no storyboard model available")
        for i, model in enumerate(models):
            last = i == len(models) - 1
            if not last and _is_skipped(model):
                continue
            try:
                # The schema is in the prompt rather than responseJsonSchema: Gemini rejects
                # it there ("too many states": number bounds, list limits). The backend
                # validates every rule afterwards anyway.
                raw = self._call(STORYBOARD_SYSTEM_PROMPT, user_prompt, timeout=40.0 if last else 25.0, model=model)
                return _loads_lenient(raw)
            except httpx.TimeoutException as exc:
                _skip_for(model, SLOW_MODEL_SKIP_SECONDS)
                last_error = exc
                logger.warning("storyboard model %s timed out; trying the next one", model)
            except Exception as exc:  # noqa: BLE001 — quota, 4xx/5xx, bad JSON: try the next model
                last_error = exc
                logger.warning("storyboard model %s failed (%s); trying the next one", model, str(exc)[:200])
        raise last_error


def _loads_lenient(raw: str) -> dict:
    """JSON from a model, forgiving the slips lighter models make: a code
    fence around it, or a comma before a closing bracket."""
    try:
        return json.loads(raw)
    except ValueError:
        text = raw.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[-1].rsplit("```", 1)[0]
        text = re.sub(r",(\s*[}\]])", r"\1", text)
        return json.loads(text)


# A model that just timed out is usually slow for a while: skip it for 10 minutes.
SLOW_MODEL_SKIP_SECONDS = 600


def _skip_for(model: str, seconds: float) -> None:
    with _blocked_lock:
        _blocked_until[model] = max(_blocked_until.get(model, 0), time.monotonic() + seconds)


def _is_skipped(model: str) -> bool:
    with _blocked_lock:
        return _blocked_until.get(model, 0) > time.monotonic()


def _storyboard_models(primary: str) -> list[str]:
    from app.core.config import get_settings

    listed = [m.strip() for m in get_settings().gemini_storyboard_models.split(",") if m.strip()]
    return [primary] + [m for m in listed if m != primary] if primary not in listed else listed
