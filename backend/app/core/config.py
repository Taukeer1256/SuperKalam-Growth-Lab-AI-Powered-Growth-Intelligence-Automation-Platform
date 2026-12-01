from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict

BASE_DIR = Path(__file__).resolve().parents[2]
ROOT_DIR = BASE_DIR.parent


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""

    APP_NAME: str = "SuperKalam Growth Lab"
    APP_ENV: str = "development"
    DEMO_MODE: bool = True
    READ_ONLY_MODE: bool = False
    DATABASE_URL: str = f"sqlite:///{(BASE_DIR / 'growthlab.db').as_posix()}"

    AI_PROVIDER: str = "ollama"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "qwen2.5:3b"
    AI_TIMEOUT_SECONDS: int = 60

    N8N_WEBHOOK_URL: str = ""
    ENABLE_EXTERNAL_RESEARCH: bool = False

    CORS_ORIGINS: str = "http://localhost:3000,http://127.0.0.1:3000"
    CORS_ORIGIN_REGEX: str = ""
    RATE_LIMIT_PER_MINUTE: int = 180
    MAX_REQUEST_BODY_BYTES: int = 1_048_576  # 1 MB default
    SARVAM_UPLOAD_MAX_BYTES: int = 5_242_880  # 5 MB audio upload cap

    # Sarvam AI Server-Side Configuration (never expose SARVAM_API_KEY to frontend)
    SARVAM_API_KEY: str = ""
    SARVAM_BASE_URL: str = "https://api.sarvam.ai"
    SARVAM_STT_MODEL: str = "saaras:v4"
    SARVAM_TTS_MODEL: str = "bulbul:v3"
    SARVAM_TRANSLATION_MODEL: str = "sarvam-translate:v1"
    SARVAM_CHAT_MODEL: str = "sarvam-105b"
    SARVAM_DEFAULT_LANGUAGE: str = "hi-IN"
    SARVAM_VOICE_ENABLED: bool = True
    SARVAM_MAX_RECORDING_SECONDS: int = 25
    SARVAM_MAX_DAILY_REQUESTS: int = 100
    SARVAM_MAX_SESSION_REQUESTS: int = 35
    SARVAM_TIMEOUT_SECONDS: int = 30

    model_config = SettingsConfigDict(
        env_file=[str(ROOT_DIR / ".env"), str(BASE_DIR / ".env")],
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def cors_origins_list(self) -> List[str]:
        return [origin.strip() for origin in self.CORS_ORIGINS.split(",") if origin.strip()]

    @property
    def is_sqlite(self) -> bool:
        return self.DATABASE_URL.startswith("sqlite")

    @property
    def sarvam_configured(self) -> bool:
        return self.SARVAM_VOICE_ENABLED and bool(self.SARVAM_API_KEY.strip())


@lru_cache
def get_settings() -> Settings:
    return Settings()
