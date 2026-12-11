"""Modelos ORM de sesiones, rondas multicaso, bitácora de acciones e informes finales."""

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
    UniqueConstraint,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import JSONB, UUID as PGUUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base


class MulticaseRound(Base):
    """Ronda multicaso que agrupa múltiples sesiones encadenadas."""

    __tablename__ = "multicase_rounds"
    __table_args__ = (
        CheckConstraint(
            "status IN ('open', 'closed')",
            name="ck_multicase_rounds_status_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    sessions: Mapped[list["Session"]] = relationship(back_populates="round")


class Session(Base):
    """Sesión aislada de investigación clínica con temporizador persistente."""

    __tablename__ = "sessions"
    __table_args__ = (
        CheckConstraint(
            "status IN ('open', 'closed')",
            name="ck_sessions_status_valid",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    case_id: Mapped[str] = mapped_column(
        String(100),
        ForeignKey("cases.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    )
    round_id: Mapped[uuid.UUID | None] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("multicase_rounds.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    difficulty: Mapped[str] = mapped_column(String(30), nullable=False)
    hints_limit: Mapped[int] = mapped_column(Integer, nullable=False)
    hints_used: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default=text("0")
    )
    status: Mapped[str] = mapped_column(String(20), nullable=False)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )
    finished_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    duration_seconds: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)

    round: Mapped["MulticaseRound | None"] = relationship(back_populates="sessions")
    actions: Mapped[list["SessionAction"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )
    report: Mapped["SessionReport | None"] = relationship(
        back_populates="session", cascade="all, delete-orphan", uselist=False
    )


class SessionAction(Base):
    """Bitácora inmutable e idempotente de acciones ejecutadas durante una sesión."""

    __tablename__ = "session_actions"
    __table_args__ = (
        CheckConstraint(
            "action_type IN ('reveal_evidence', 'reveal_risk', 'reveal_statement', 'request_hint')",
            name="ck_session_actions_type_valid",
        ),
        UniqueConstraint(
            "session_id",
            "action_type",
            "target_id",
            name="uq_session_actions_idempotency",
        ),
        UniqueConstraint(
            "session_id",
            "action_type",
            "idempotency_key",
            name="uq_session_actions_request_key",
        ),
        UniqueConstraint(
            "session_id",
            "sequence_order",
            name="uq_session_actions_session_seq",
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("sessions.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    action_type: Mapped[str] = mapped_column(String(30), nullable=False)
    target_id: Mapped[str] = mapped_column(String(100), nullable=False)
    idempotency_key: Mapped[str | None] = mapped_column(String(120), nullable=True)
    response_payload: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    sequence_order: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    session: Mapped["Session"] = relationship(back_populates="actions")


class SessionReport(Base):
    """Informe final persistido al cerrar la sesión (1:1 con Session)."""

    __tablename__ = "session_reports"

    id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True), primary_key=True, default=uuid.uuid4
    )
    session_id: Mapped[uuid.UUID] = mapped_column(
        PGUUID(as_uuid=True),
        ForeignKey("sessions.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    user_diagnosis: Mapped[str] = mapped_column(String(100), nullable=False)
    engine_diagnosis: Mapped[str] = mapped_column(String(100), nullable=False)
    reference_diagnosis: Mapped[str | None] = mapped_column(String(100), nullable=True)
    outcome: Mapped[str | None] = mapped_column(String(40), nullable=True)
    clinical_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    probability_breakdown: Mapped[dict[str, Any] | list[Any]] = mapped_column(
        JSONB, nullable=False
    )
    activated_rules: Mapped[list[Any]] = mapped_column(JSONB, nullable=False)
    recommended_treatments: Mapped[list[Any]] = mapped_column(JSONB, nullable=False)
    discarded_medications: Mapped[list[Any]] = mapped_column(JSONB, nullable=False)
    closure_snapshot: Mapped[dict[str, Any]] = mapped_column(
        JSONB, nullable=False, server_default=text("'{}'::jsonb")
    )
    referral_required: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    session: Mapped["Session"] = relationship(back_populates="report")
