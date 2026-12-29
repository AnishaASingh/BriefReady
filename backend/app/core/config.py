from functools import lru_cache
from urllib.parse import quote_plus
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    app_name: str = "BriefReady API"
    environment: str = "development"
    debug: bool = False

    mysql_host: str = "127.0.0.1"
    mysql_port: int = 3306
    mysql_user: str = "root"
    mysql_password: str = ""
    mysql_database: str = "briefready"
    database_url: str | None = None

    jwt_secret_key: str = "dev-only-override-in-env"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 15
    refresh_token_expire_days: int = 7

    refresh_cookie_name: str = "briefready_refresh_token"
    cookie_secure: bool = False
    cookie_samesite: str = "lax"

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

    # AI Provider Configuration (provider-agnostic; no hardcoded keys)
    ai_provider: str = "gemini"  # gemini | groq | openai
    ai_api_key: str | None = None
    ai_model: str | None = None  # Falls back to provider-specific default if unset
    ai_base_url: str | None = None
    ai_timeout_seconds: float = 45.0
    ai_temperature: float = 0.1

    # Public frontend URL for generating full client review / approval links
    frontend_base_url: str = "http://127.0.0.1:5173"

    # Dedicated Judge Demo Account (strictly isolated non-admin workspace)
    demo_account_enabled: bool = True
    demo_account_email: str = "demo@briefready.app"
    demo_account_password: str = "BriefReadyDemo2026!"
    demo_account_name: str = "Judge Demo Workspace"

    # Email Notification Configuration (backend-only secrets)
    # Supported: smtp | resend
    email_provider: str = "smtp"
    email_from: str | None = None
    smtp_host: str | None = None
    smtp_port: int = 587
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = True
    resend_api_key: str | None = None

    # WhatsApp Notification Configuration (backend-only secrets)
    # Supported: meta | twilio
    whatsapp_provider: str = "meta"
    whatsapp_api_token: str | None = None
    whatsapp_phone_number_id: str | None = None
    twilio_account_sid: str | None = None
    twilio_auth_token: str | None = None
    twilio_whatsapp_from: str | None = None

    @property
    def sqlalchemy_database_uri(self) -> str:
        if self.database_url:
            uri = self.database_url.strip().strip('"').strip("'").strip()
            if "://" in uri:
                scheme, rest = uri.split("://", 1)
                if scheme.lower() in {"mysql", "mysql+mysqldb", "mysql+mysqlconnector"}:
                    uri = f"mysql+pymysql://{rest}"
                else:
                    uri = f"{scheme}://{rest}"
            query_part = uri.split("?", 1)[1] if "?" in uri else ""
            if "charset=" not in query_part.lower():
                sep = "&" if "?" in uri else "?"
                uri = f"{uri}{sep}charset=utf8mb4"
            return uri
        user = quote_plus(self.mysql_user)
        password = quote_plus(self.mysql_password)
        return (
            f"mysql+pymysql://{user}:{password}@{self.mysql_host}:{self.mysql_port}"
            f"/{self.mysql_database}?charset=utf8mb4"
        )

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip().rstrip("/")]

    @property
    def is_production(self) -> bool:
        return self.environment.lower() == "production"


@lru_cache
def get_settings() -> Settings:
    return Settings()
