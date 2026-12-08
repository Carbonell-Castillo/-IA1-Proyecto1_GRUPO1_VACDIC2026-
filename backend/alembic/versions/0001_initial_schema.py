"""Esquema inicial de Logic Detective (11 tablas).

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-07 22:05:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial_schema"
down_revision: str | Sequence[str] | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Crea las 11 tablas iniciales, llaves, checks e índices."""
    op.create_table(
        "cases",
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("titulo", sa.String(length=255), nullable=False),
        sa.Column("motivo_consulta", sa.Text(), nullable=False),
        sa.Column("dificultad_sugerida", sa.String(length=50), nullable=False),
        sa.Column(
            "activo", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "patients",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("edad_anios", sa.Numeric(precision=5, scale=2), nullable=False),
        sa.Column("peso_kg", sa.Numeric(precision=6, scale=2), nullable=False),
        sa.Column("sexo", sa.String(length=30), nullable=False),
        sa.Column("embarazo", sa.String(length=20), nullable=False),
        sa.Column(
            "alergias",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "enfermedades_cronicas",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "medicamentos_actuales",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "edad_anios >= 0", name="ck_patients_edad_anios_non_negative"
        ),
        sa.CheckConstraint("peso_kg > 0", name="ck_patients_peso_kg_positive"),
        sa.CheckConstraint(
            "embarazo IN ('positivo', 'negativo', 'desconocido', 'no_aplica')",
            name="ck_patients_embarazo_valid",
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("case_id"),
    )

    op.create_table(
        "candidates",
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("nombre", sa.String(length=255), nullable=False),
        sa.Column(
            "complicaciones_asociadas",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("case_id", "id"),
    )

    op.create_table(
        "evidences",
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("tipo", sa.String(length=20), nullable=False),
        sa.Column("descripcion", sa.Text(), nullable=False),
        sa.Column("resultado", sa.String(length=20), nullable=False),
        sa.Column("valor_medido", sa.String(length=100), nullable=True),
        sa.Column("unidad", sa.String(length=50), nullable=True),
        sa.Column("dia_inicio", sa.Integer(), nullable=True),
        sa.Column("orden_temporal", sa.Integer(), nullable=False),
        sa.Column(
            "visible_inicio",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column(
            "es_alarma", sa.Boolean(), server_default=sa.text("false"), nullable=False
        ),
        sa.CheckConstraint(
            "tipo IN ('sintoma', 'signo', 'prueba')", name="ck_evidences_tipo_valid"
        ),
        sa.CheckConstraint(
            "resultado IN ('positivo', 'negativo', 'inconcluso')",
            name="ck_evidences_resultado_valid",
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("case_id", "id"),
    )

    op.create_table(
        "risk_factors",
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("categoria", sa.String(length=100), nullable=False),
        sa.Column("descripcion", sa.Text(), nullable=False),
        sa.Column("valor", sa.String(length=20), nullable=False),
        sa.Column(
            "visible_inicio",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "valor IN ('positivo', 'negativo', 'desconocido')",
            name="ck_risk_factors_valor_valid",
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("case_id", "id"),
    )

    op.create_table(
        "statements",
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("fuente", sa.String(length=20), nullable=False),
        sa.Column("texto", sa.Text(), nullable=False),
        sa.Column("momento_temporal", sa.String(length=100), nullable=True),
        sa.Column("ref_concepto", sa.String(length=100), nullable=False),
        sa.Column("valor_declarado", sa.String(length=50), nullable=False),
        sa.Column(
            "visible_inicio",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "fuente IN ('paciente', 'familiar')", name="ck_statements_fuente_valid"
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("case_id", "id"),
    )

    op.create_table(
        "medications",
        sa.Column("id", sa.String(length=100), nullable=False),
        sa.Column("nombre_comercial_o_generico", sa.String(length=255), nullable=False),
        sa.Column("principio_activo", sa.String(length=150), nullable=False),
        sa.Column("presentacion", sa.String(length=150), nullable=False),
        sa.Column("via", sa.String(length=100), nullable=False),
        sa.Column(
            "indicaciones",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "contraindicaciones",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column(
            "interacciones",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'[]'::jsonb"),
            nullable=False,
        ),
        sa.Column("edad_min_anios", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("edad_max_anios", sa.Numeric(precision=5, scale=2), nullable=True),
        sa.Column("seguro_embarazo", sa.String(length=20), nullable=False),
        sa.Column(
            "dosis_referencia", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column(
            "fuente_dailymed", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column(
            "activo", sa.Boolean(), server_default=sa.text("true"), nullable=False
        ),
        sa.CheckConstraint(
            "seguro_embarazo IN ('si', 'no', 'precaucion', 'desconocido')",
            name="ck_medications_seguro_embarazo_valid",
        ),
        sa.CheckConstraint(
            "edad_min_anios IS NULL OR edad_max_anios IS NULL OR edad_min_anios <= edad_max_anios",
            name="ck_medications_edad_range_valid",
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_medications_principio_activo",
        "medications",
        ["principio_activo"],
        unique=False,
    )

    op.create_table(
        "multicase_rounds",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "status IN ('open', 'closed')", name="ck_multicase_rounds_status_valid"
        ),
        sa.PrimaryKeyConstraint("id"),
    )

    op.create_table(
        "sessions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("case_id", sa.String(length=100), nullable=False),
        sa.Column("round_id", postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column("difficulty", sa.String(length=30), nullable=False),
        sa.Column("hints_limit", sa.Integer(), nullable=False),
        sa.Column(
            "hints_used", sa.Integer(), server_default=sa.text("0"), nullable=False
        ),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=True),
        sa.Column("score", sa.Numeric(precision=6, scale=2), nullable=True),
        sa.CheckConstraint(
            "status IN ('open', 'closed')", name="ck_sessions_status_valid"
        ),
        sa.ForeignKeyConstraint(["case_id"], ["cases.id"], ondelete="RESTRICT"),
        sa.ForeignKeyConstraint(
            ["round_id"], ["multicase_rounds.id"], ondelete="SET NULL"
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_sessions_case_id", "sessions", ["case_id"], unique=False)
    op.create_index("ix_sessions_round_id", "sessions", ["round_id"], unique=False)

    op.create_table(
        "session_actions",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("session_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("action_type", sa.String(length=30), nullable=False),
        sa.Column("target_id", sa.String(length=100), nullable=False),
        sa.Column("sequence_order", sa.Integer(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint(
            "action_type IN ('reveal_evidence', 'reveal_risk', 'reveal_statement', 'request_hint')",
            name="ck_session_actions_type_valid",
        ),
        sa.ForeignKeyConstraint(["session_id"], ["sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "session_id",
            "action_type",
            "target_id",
            name="uq_session_actions_idempotency",
        ),
    )
    op.create_index(
        "ix_session_actions_session_id",
        "session_actions",
        ["session_id"],
        unique=False,
    )

    op.create_table(
        "session_reports",
        sa.Column("id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("session_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_diagnosis", sa.String(length=100), nullable=False),
        sa.Column("engine_diagnosis", sa.String(length=100), nullable=False),
        sa.Column(
            "probability_breakdown",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column(
            "activated_rules", postgresql.JSONB(astext_type=sa.Text()), nullable=False
        ),
        sa.Column(
            "recommended_treatments",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column(
            "discarded_medications",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=False,
        ),
        sa.Column(
            "referral_required",
            sa.Boolean(),
            server_default=sa.text("false"),
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["session_id"], ["sessions.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_id"),
    )


def downgrade() -> None:
    """Revierte las 11 tablas en orden inverso de dependencias."""
    op.drop_table("session_reports")
    op.drop_index("ix_session_actions_session_id", table_name="session_actions")
    op.drop_table("session_actions")
    op.drop_index("ix_sessions_round_id", table_name="sessions")
    op.drop_index("ix_sessions_case_id", table_name="sessions")
    op.drop_table("sessions")
    op.drop_table("multicase_rounds")
    op.drop_index("ix_medications_principio_activo", table_name="medications")
    op.drop_table("medications")
    op.drop_table("statements")
    op.drop_table("risk_factors")
    op.drop_table("evidences")
    op.drop_table("candidates")
    op.drop_table("patients")
    op.drop_table("cases")
