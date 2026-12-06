from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "sqlite:///./timewatch.db"
    admin_token: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"

settings = Settings()
ADMIN_TOKEN_FILE = Path(__file__).resolve().parents[1] / ".admin-token"
CATALOG_BACKGROUND_FILE = Path(__file__).resolve().parents[1] / ".catalog-background"

def get_admin_token() -> str:
    if ADMIN_TOKEN_FILE.is_file():
        return ADMIN_TOKEN_FILE.read_text(encoding="utf-8").strip()
    return settings.admin_token.strip()

def set_admin_token(value: str) -> None:
    ADMIN_TOKEN_FILE.write_text(value.strip() + "\n", encoding="utf-8")

def get_catalog_background() -> str | None:
    if not CATALOG_BACKGROUND_FILE.is_file():
        return "/assets/imperial-tourbillon.webm"
    value = CATALOG_BACKGROUND_FILE.read_text(encoding="utf-8").strip()
    return value or None

def set_catalog_background(value: str | None) -> None:
    CATALOG_BACKGROUND_FILE.write_text((value or "").strip() + "\n", encoding="utf-8")
