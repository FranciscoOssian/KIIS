"""Application settings loaded from environment variables."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    # Database
    database_url: str = "postgresql+asyncpg://localhost:5432/kiis"

    @property
    def asyncpg_url(self) -> str:
        """Returns an asyncpg-compatible URL by fixing Neon query parameters."""
        return self.database_url.replace("sslmode=require", "ssl=require").replace("&channel_binding=require", "").replace("?channel_binding=require", "")

    # Authentication
    reweb_api_token: str = "change-me"

    # Ollama embedding configuration
    ollama_base_url: str = "http://localhost:11434"
    ollama_embedding_model: str = "qwen3-embedding:0.6b"

    # HTTP fetching
    fetch_timeout: int = 15

    # Pipeline versioning
    extraction_version: str = "1.0.0"

    # Fallback fetcher (Firecrawl)
    firecrawl_api_key: str = ""
    firecrawl_max_rpm: int = 10
    firecrawl_max_concurrency: int = 2

    # Rate limiting (requests per minute for authenticated endpoints)
    rate_limit: str = "30/minute"


settings = Settings()
