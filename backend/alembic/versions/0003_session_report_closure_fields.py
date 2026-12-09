"""Agrega campos de cierre inmutable y snapshot en session_reports.

Revision ID: 0003_session_report_closure_fields
Revises: 0002_session_actions_seq_unique
Create Date: 2026-12-08 23:10:00
"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0003_session_report_closure_fields"
down_revision: str | Sequence[str] | None = "0002_session_actions_seq_unique"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Añade columnas de notas, referencia, resultado y snapshot al informe final."""
    op.add_column(
        "session_reports",
        sa.Column("reference_diagnosis", sa.String(length=100), nullable=True),
    )
    op.add_column(
        "session_reports",
        sa.Column("outcome", sa.String(length=40), nullable=True),
    )
    op.add_column(
        "session_reports",
        sa.Column("clinical_notes", sa.Text(), nullable=True),
    )
    op.add_column(
        "session_reports",
        sa.Column(
            "closure_snapshot",
            postgresql.JSONB(astext_type=sa.Text()),
            server_default=sa.text("'{}'::jsonb"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Revierte las columnas adicionales de cierre en session_reports."""
    op.drop_column("session_reports", "closure_snapshot")
    op.drop_column("session_reports", "clinical_notes")
    op.drop_column("session_reports", "outcome")
    op.drop_column("session_reports", "reference_diagnosis")
