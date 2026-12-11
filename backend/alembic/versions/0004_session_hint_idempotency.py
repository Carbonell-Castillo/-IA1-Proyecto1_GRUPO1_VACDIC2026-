"""Persiste clave de reintento y respuesta para las pistas de sesión."""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0004_session_hint_idempotency"
down_revision: str | Sequence[str] | None = "0003_session_report_closure"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.add_column(
        "session_actions",
        sa.Column("idempotency_key", sa.String(length=120), nullable=True),
    )
    op.add_column(
        "session_actions",
        sa.Column(
            "response_payload",
            postgresql.JSONB(astext_type=sa.Text()),
            nullable=True,
        ),
    )
    op.create_unique_constraint(
        "uq_session_actions_request_key",
        "session_actions",
        ["session_id", "action_type", "idempotency_key"],
    )


def downgrade() -> None:
    op.drop_constraint(
        "uq_session_actions_request_key", "session_actions", type_="unique"
    )
    op.drop_column("session_actions", "response_payload")
    op.drop_column("session_actions", "idempotency_key")
