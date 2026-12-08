"""Modelo ORM del catálogo farmacéutico."""

from decimal import Decimal
from typing import Any

from sqlalchemy import Boolean, CheckConstraint, Numeric, String, text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db import Base


class Medication(Base):
    """Medicamento del catálogo editable con indicaciones, riesgos, dosis y fuente."""

    __tablename__ = "medications"
    __table_args__ = (
        CheckConstraint(
            "seguro_embarazo IN ('si', 'no', 'precaucion', 'desconocido')",
            name="ck_medications_seguro_embarazo_valid",
        ),
        CheckConstraint(
            "edad_min_anios IS NULL OR edad_max_anios IS NULL OR edad_min_anios <= edad_max_anios",
            name="ck_medications_edad_range_valid",
        ),
    )

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    nombre_comercial_o_generico: Mapped[str] = mapped_column(
        String(255), nullable=False
    )
    principio_activo: Mapped[str] = mapped_column(
        String(150), nullable=False, index=True
    )
    presentacion: Mapped[str] = mapped_column(String(150), nullable=False)
    via: Mapped[str] = mapped_column(String(100), nullable=False)
    indicaciones: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    contraindicaciones: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    interacciones: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    edad_min_anios: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 2), nullable=True
    )
    edad_max_anios: Mapped[Decimal | None] = mapped_column(
        Numeric(5, 2), nullable=True
    )
    seguro_embarazo: Mapped[str] = mapped_column(String(20), nullable=False)
    dosis_referencia: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    fuente_dailymed: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    activo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )
