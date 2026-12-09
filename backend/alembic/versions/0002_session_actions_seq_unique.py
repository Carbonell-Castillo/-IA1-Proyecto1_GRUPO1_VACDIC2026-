"""Agrega restricción única (session_id, sequence_order) en session_actions.

Revision ID: 0002_session_actions_seq_unique
Revises: 0001_initial_schema
Create Date: 2026-12-08 22:45:00
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002_session_actions_seq_unique"
down_revision: str | Sequence[str] | None = "0001_initial_schema"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    """Garantiza orden único por sesión en session_actions ante escrituras concurrentes."""
    op.create_unique_constraint(
        "uq_session_actions_session_seq",
        "session_actions",
        ["session_id", "sequence_order"],
    )


def downgrade() -> None:
    """Revierte la restricción única de secuencia en session_actions."""
    op.drop_constraint(
        "uq_session_actions_session_seq",
        "session_actions",
        type_="unique",
    )
