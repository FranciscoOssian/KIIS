"""Application settings loaded from environment variables."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
    )

    # Database
    database_url: str = "postgresql+asyncpg://localhost:5432/kiis"

    @property
    def asyncpg_url(self) -> str:
        """Returns an asyncpg-compatible URL by fixing Neon query parameters."""
        return self.database_url.replace("sslmode=require", "ssl=require").replace("&channel_binding=require", "").replace("?channel_binding=require", "")

    # Authentication
    reweb_api_token: str = "change-me"

    # LLM provider (OpenAI-compatible)
    llm_api_key: str = ""
    llm_base_url: str = ""
    llm_model: str = ""

    # Embedding model (local, via sentence-transformers)
    embedding_model: str = "BAAI/bge-small-en-v1.5"
    embedding_dimensions: int = 384

    # HTTP fetching
    fetch_timeout: int = 15

    # Pipeline versioning
    extraction_version: str = "1.0.0"

    # Rate limiting (requests per minute for authenticated endpoints)
    rate_limit: str = "30/minute"


settings = Settings()
