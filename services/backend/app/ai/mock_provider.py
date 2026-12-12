"""
STUBBED: deterministic, offline provider used when no GEMINI_API_KEY or
OPENAI_API_KEY is set — the path actually exercised in this build. Never
fabricates facts about the user; every "suggestion" is a generic, hedged
placeholder clearly distinguishable from a real multimodal analysis.
"""

from app.ai.fallback import build_fallback_storyboard
from app.ai.types import AIProvider, FollowUpQuestion, MediaForAnalysis, MediaSuggestion, StoryContext

THEME_TAGS = ["warm light", "candid moment", "a crowd", "motion blur", "golden hour", "close-up"]


class MockProvider(AIProvider):
    name = "mock"

    def analyze_media(self, items: list[MediaForAnalysis], consent_granted: bool) -> list[MediaSuggestion]:
        if not consent_granted:
            return []
        return [
            MediaSuggestion(
                media_id=item.media_id,
                suggested_themes=[THEME_TAGS[i % len(THEME_TAGS)]],
                suggested_caption="Might be worth a caption here — what's the story?",
                confidence=0.35,
            )
            for i, item in enumerate(items)
        ]

    def transcribe_audio(self, audio_url: str, consent_granted: bool) -> str | None:
        if not consent_granted:
            return None
        return None  # no real transcription without an AI key: the movie skips voice-only answers

    def generate_follow_up_questions(self, context: StoryContext, max_questions: int) -> list[FollowUpQuestion]:
        pool = [
            FollowUpQuestion(
                "fu_biggest_achievement",
                f"Hey {context.first_name or 'there'} — was this one of your proudest moments this year?",
                ["Yes, huge", "Kind of", "Not really"],
            ),
            FollowUpQuestion("fu_relive", "Is this a memory you'd love to experience again?", ["Absolutely", "Not quite"]),
            FollowUpQuestion("fu_special_place", "Was this somewhere special to you?", ["Yes", "Just passing through"]),
        ]
        return pool[: max(0, min(max_questions, len(pool)))]

    def generate_storyboard_draft(self, context: StoryContext) -> dict:
        # Mirrors the deterministic fallback — this is a stand-in for a real
        # model call, not a second independent fallback path.
        return build_fallback_storyboard(context)


mock_provider = MockProvider()
