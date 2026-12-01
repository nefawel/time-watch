from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")
    database_url: str = "postgresql+psycopg://timewatch:timewatch@localhost:5432/timewatch"
    admin_token: str = ""
    cors_origins: str = "http://localhost:3000"

settings = Settings()
