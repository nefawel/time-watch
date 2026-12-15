from pathlib import Path
from typing import Literal
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite:///./timewatch.db"
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    app_environment: Literal["development", "test", "production"] = "development"
    payment_provider: str = "unconfigured"
    payment_webhook_secret: str = ""
    reservation_minutes: int = 30
    admin_session_hours: int = Field(default=8, ge=1, le=720)
    site_url: str = "http://localhost:3000"
    storage_backend: Literal["local", "s3"] = "local"
    s3_endpoint_url: str = ""
    s3_bucket: str = ""
    s3_region: str = ""
    s3_access_key_id: str = ""
    s3_secret_access_key: str = ""
    s3_public_base_url: str = ""
    local_asset_dir: str = ""

settings = Settings()
CATALOG_BACKGROUND_FILE = Path(__file__).resolve().parents[1] / ".catalog-background"

def get_catalog_background() -> str | None:
    if not CATALOG_BACKGROUND_FILE.is_file():
        return "/assets/imperial-tourbillon.webm"
    value = CATALOG_BACKGROUND_FILE.read_text(encoding="utf-8").strip()
    return value or None

def set_catalog_background(value: str | None) -> None:
    CATALOG_BACKGROUND_FILE.write_text((value or "").strip() + "\n", encoding="utf-8")
