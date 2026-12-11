"""Configuración de entorno para FastAPI, SQLAlchemy, Alembic, Seed y CORS."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

DEFAULT_SEED_DIR = Path(__file__).resolve().parents[1] / "data" / "casos"
DEFAULT_MEDICATION_SEED_PATH = (
    Path(__file__).resolve().parents[1]
    / "data"
    / "medicamentos"
    / "catalogo_medicamentos.json"
)


def normalize_database_url(raw_url: str) -> str:
    """Normaliza URLs PostgreSQL al dialecto psycopg v3 requerido por SQLAlchemy."""
    if raw_url.startswith("postgres://"):
        return "postgresql+psycopg://" + raw_url[len("postgres://") :]
    if raw_url.startswith("postgresql://"):
        return "postgresql+psycopg://" + raw_url[len("postgresql://") :]
    return raw_url


class Settings(BaseSettings):
    """Variables de configuración leídas desde el entorno."""

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    database_url: str = (
        "postgresql+psycopg://logic_detective:cambiar_esta_clave@db:5432/logic_detective"
    )
    admin_api_token: str = ""
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    auto_seed_on_startup: bool = True
    seed_data_dir: str = str(DEFAULT_SEED_DIR)
    medication_seed_path: str = str(DEFAULT_MEDICATION_SEED_PATH)

    @property
    def sqlalchemy_database_url(self) -> str:
        """Devuelve la URL normalizada lista para SQLAlchemy y Alembic."""
        return normalize_database_url(self.database_url)

    @property
    def cors_origins_list(self) -> list[str]:
        """Devuelve la lista de orígenes permitidos para CORS."""
        return [
            origin.strip()
            for origin in self.cors_origins.split(",")
            if origin.strip()
        ]


settings = Settings()
