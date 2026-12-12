from abc import ABC, abstractmethod
from dataclasses import dataclass, field


@dataclass
class StoryContext:
    first_name: str
    year: int
    experience_mode: str
    theme: str | None
    tone_hint: str | None  # derived from chosen genre/mood answers, if any
    statistics: list[dict]
    answers: dict
    available_media: list[dict] = field(default_factory=list)  # [{id, category, media_type, month}]


@dataclass
class MediaForAnalysis:
    media_id: str
    media_type: str
    url: str


@dataclass
class MediaSuggestion:
    media_id: str
    suggested_themes: list[str]
    suggested_caption: str | None
    confidence: float


@dataclass
class FollowUpQuestion:
    id: str
    prompt: str
    suggested_quick_replies: list[str]


class AIProvider(ABC):
    name: str

    @abstractmethod
    def analyze_media(self, items: list[MediaForAnalysis], consent_granted: bool) -> list[MediaSuggestion]: ...

    @abstractmethod
    def transcribe_audio(self, audio_url: str, consent_granted: bool) -> str | None: ...

    @abstractmethod
    def generate_follow_up_questions(self, context: StoryContext, max_questions: int) -> list[FollowUpQuestion]: ...

    @abstractmethod
    def generate_storyboard_draft(self, context: StoryContext) -> dict: ...
