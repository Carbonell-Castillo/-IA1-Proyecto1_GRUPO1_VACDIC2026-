"""Modelos ORM clínicos: casos, pacientes, candidatas, evidencias, factores y declaraciones."""

import uuid
from datetime import datetime
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class Case(Base):
    """Caso clínico editable que agrupa paciente, candidatas y elementos investigables."""

    __tablename__ = "cases"

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    titulo: Mapped[str] = mapped_column(String(255), nullable=False)
    motivo_consulta: Mapped[str] = mapped_column(Text, nullable=False)
    dificultad_sugerida: Mapped[str] = mapped_column(String(50), nullable=False)
    activo: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )
    # Reglas ejecutables de casos importados (O10, #48); los casos base usan sus módulos Prolog.
    reglas: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    patient: Mapped["Patient | None"] = relationship(
        back_populates="case", cascade="all, delete-orphan", uselist=False
    )
    candidates: Mapped[list["Candidate"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    evidences: Mapped[list["Evidence"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    risk_factors: Mapped[list["RiskFactor"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )
    statements: Mapped[list["Statement"]] = relationship(
        back_populates="case", cascade="all, delete-orphan"
    )


class Patient(Base):
    """Perfil demográfico y clínico base del paciente ficticio (1:1 con Case)."""

    __tablename__ = "patients"
    __table_args__ = (
        CheckConstraint("edad_anios >= 0", name="ck_patients_edad_anios_non_negative"),
        CheckConstraint("peso_kg > 0", name="ck_patients_peso_kg_positive"),
        CheckConstraint(
            "embarazo IN ('positivo', 'negativo', 'desconocido', 'no_aplica')",
            name="ck_patients_embarazo_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    edad_anios: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    peso_kg: Mapped[Decimal] = mapped_column(Numeric(6, 2), nullable=False)
    sexo: Mapped[str] = mapped_column(String(30), nullable=False)
    embarazo: Mapped[str] = mapped_column(String(20), nullable=False)
    alergias: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    enfermedades_cronicas: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )
    medicamentos_actuales: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )

    case: Mapped["Case"] = relationship(back_populates="patient")


class Candidate(Base):
    """Enfermedad candidata dentro de un caso clínico."""

    __tablename__ = "candidates"

    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    nombre: Mapped[str] = mapped_column(String(255), nullable=False)
    complicaciones_asociadas: Mapped[list[Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'[]'::jsonb")
    )

    case: Mapped["Case"] = relationship(back_populates="candidates")


class Evidence(Base):
    """Evidencia clínica (síntoma, signo o prueba) revelable progresivamente."""

    __tablename__ = "evidences"
    __table_args__ = (
        CheckConstraint(
            "tipo IN ('sintoma', 'signo', 'prueba')",
            name="ck_evidences_tipo_valid",
        ),
        CheckConstraint(
            "resultado IN ('positivo', 'negativo', 'inconcluso')",
            name="ck_evidences_resultado_valid",
        ),
    )

    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    tipo: Mapped[str] = mapped_column(String(20), nullable=False)
    descripcion: Mapped[str] = mapped_column(Text, nullable=False)
    resultado: Mapped[str] = mapped_column(String(20), nullable=False)
    valor_medido: Mapped[str | None] = mapped_column(String(100), nullable=True)
    unidad: Mapped[str | None] = mapped_column(String(50), nullable=True)
    dia_inicio: Mapped[int | None] = mapped_column(Integer, nullable=True)
    orden_temporal: Mapped[int] = mapped_column(Integer, nullable=False)
    visible_inicio: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    es_alarma: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )

    case: Mapped["Case"] = relationship(back_populates="evidences")


class RiskFactor(Base):
    """Antecedente o factor de riesgo asociado al caso clínico."""

    __tablename__ = "risk_factors"
    __table_args__ = (
        CheckConstraint(
            "valor IN ('positivo', 'negativo', 'desconocido')",
            name="ck_risk_factors_valor_valid",
        ),
    )

    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    categoria: Mapped[str] = mapped_column(String(100), nullable=False)
    descripcion: Mapped[str] = mapped_column(Text, nullable=False)
    valor: Mapped[str] = mapped_column(String(20), nullable=False)
    visible_inicio: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )

    case: Mapped["Case"] = relationship(back_populates="risk_factors")


class Statement(Base):
    """Declaración del paciente o familiar usada para detectar contradicciones."""

    __tablename__ = "statements"
    __table_args__ = (
        CheckConstraint(
            "fuente IN ('paciente', 'familiar')",
            name="ck_statements_fuente_valid",
        ),
    )

    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="CASCADE"),
        primary_key=True,
    )
    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    fuente: Mapped[str] = mapped_column(String(20), nullable=False)
    texto: Mapped[str] = mapped_column(Text, nullable=False)
    momento_temporal: Mapped[str | None] = mapped_column(String(100), nullable=True)
    ref_concepto: Mapped[str] = mapped_column(String(100), nullable=False)
    valor_declarado: Mapped[str] = mapped_column(String(50), nullable=False)
    visible_inicio: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )

    case: Mapped["Case"] = relationship(back_populates="statements")
