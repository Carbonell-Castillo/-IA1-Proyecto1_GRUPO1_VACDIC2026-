"""Reloj UTC centralizado y cálculo puro de duración para sesiones clínicas."""

from datetime import datetime, timezone


def ensure_utc(dt: datetime) -> datetime:
    """Normaliza un datetime naive o timezone-aware a UTC."""
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def utcnow() -> datetime:
    """Devuelve la marca de tiempo actual en UTC (punto único inyectable para pruebas)."""
    return datetime.now(timezone.utc)


def compute_duration_seconds(
    started_at: datetime,
    finished_at: datetime | None = None,
    now: datetime | None = None,
) -> int:
    """Calcula la duración en segundos enteros >= 0; si hay cierre, ignora ``now``."""
    start_utc = ensure_utc(started_at)
    end_utc = ensure_utc(finished_at) if finished_at is not None else ensure_utc(now or utcnow())
    return max(0, int((end_utc - start_utc).total_seconds()))
