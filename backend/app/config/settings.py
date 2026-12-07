"""Environment-driven application configuration classes."""

from __future__ import annotations

import os
from datetime import timedelta
from pathlib import Path

from dotenv import load_dotenv

BACKEND_ROOT = Path(__file__).resolve().parents[2]
load_dotenv(BACKEND_ROOT / ".env")

_PLACEHOLDER_MARKERS = ("replace-with", "changeme", "example", "placeholder")


def _parse_bool(value: str | None, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def _parse_origins(raw: str | None) -> list[str]:
    if not raw:
        return ["http://localhost:5173"]
    return [origin.strip() for origin in raw.split(",") if origin.strip()]


def _resolve_db_path(raw_path: str | None, default_rel: str) -> str:
    target = (raw_path or default_rel).strip()
    if target == ":memory:":
        return target
    path = Path(target)
    if not path.is_absolute():
        path = BACKEND_ROOT / path
    return str(path)


class BaseConfig:
    """Shared defaults across all environments."""

    ENV_NAME = "base"
    DEBUG = False
    TESTING = False

    SECRET_KEY = os.getenv("SECRET_KEY", "dev-insecure-secret-key-change-me-32bytes")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "dev-insecure-jwt-key-change-me-32bytes")
    JWT_ACCESS_TOKEN_EXPIRES = timedelta(
        seconds=int(os.getenv("JWT_ACCESS_TOKEN_EXPIRES", "3600"))
    )
    JWT_TOKEN_LOCATION = ["headers"]

    PORT = int(os.getenv("PORT", "5050"))
    DATABASE_PATH = _resolve_db_path(
        os.getenv("DATABASE_PATH"), "instance/expense_tracker_dev.db"
    )

    FRONTEND_ORIGINS = _parse_origins(os.getenv("FRONTEND_ORIGIN"))
    PASSWORD_RESET_BASE_URL = os.getenv(
        "PASSWORD_RESET_BASE_URL", "http://localhost:5173/reset-password"
    )
    PASSWORD_RESET_TOKEN_TTL_MINUTES = int(
        os.getenv("PASSWORD_RESET_TOKEN_TTL_MINUTES", "15")
    )
    PASSWORD_RESET_DEV_LOG = False

    RATELIMIT_ENABLED = _parse_bool(os.getenv("RATELIMIT_ENABLED"), default=True)
    RATELIMIT_STORAGE_URI = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
    MAX_CONTENT_LENGTH = 1 * 1024 * 1024  # 1 MiB JSON payload guard


class DevelopmentConfig(BaseConfig):
    """Local development settings."""

    ENV_NAME = "development"
    DEBUG = _parse_bool(os.getenv("FLASK_DEBUG"), default=True)
    PASSWORD_RESET_DEV_LOG = True


class TestingConfig(BaseConfig):
    """Isolated settings for pytest runs."""

    ENV_NAME = "testing"
    TESTING = True
    DEBUG = False
    SECRET_KEY = "test-secret-key-minimum-length-32-bytes"
    JWT_SECRET_KEY = "test-jwt-secret-key-minimum-length-32-bytes"
    DATABASE_PATH = ":memory:"
    RATELIMIT_ENABLED = False
    PASSWORD_RESET_DEV_LOG = False


class ProductionConfig(BaseConfig):
    """Strict production settings for Render deployment."""

    ENV_NAME = "production"
    DEBUG = False
    TESTING = False
    SECRET_KEY = os.getenv("SECRET_KEY", "")
    JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "")
    PASSWORD_RESET_DEV_LOG = False


_CONFIG_MAP = {
    "development": DevelopmentConfig,
    "dev": DevelopmentConfig,
    "testing": TestingConfig,
    "test": TestingConfig,
    "production": ProductionConfig,
    "prod": ProductionConfig,
}


def get_config(env_name: str | None = None) -> type[BaseConfig]:
    """Return the configuration class matching the requested or current environment."""
    resolved = (env_name or os.getenv("FLASK_ENV") or "development").strip().lower()
    return _CONFIG_MAP.get(resolved, DevelopmentConfig)


def validate_config(config_cls: type[BaseConfig]) -> None:
    """Validate mandatory security settings before serving production traffic."""
    if config_cls.ENV_NAME != "production":
        return

    for key_name in ("SECRET_KEY", "JWT_SECRET_KEY"):
        val = getattr(config_cls, key_name, "") or ""
        lowered = val.lower()
        if len(val) < 32 or any(marker in lowered for marker in _PLACEHOLDER_MARKERS):
            raise RuntimeError(
                f"{key_name} must be a strong secret (>= 32 chars) in production."
            )

    if config_cls.SECRET_KEY == config_cls.JWT_SECRET_KEY:
        raise RuntimeError("SECRET_KEY and JWT_SECRET_KEY must be distinct.")

    if not config_cls.FRONTEND_ORIGINS or "*" in config_cls.FRONTEND_ORIGINS:
        raise RuntimeError(
            "FRONTEND_ORIGIN must list explicit allowed origins without '*' in production."
        )
