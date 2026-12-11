"""Router dedicado para exportación a PDF del informe clínico persistido."""

import re
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Response, status as http_status
from sqlalchemy import select
from sqlalchemy.orm import Session as OrmSession, selectinload

from app.db import get_db
from app.models import Session as SessionModel
from app.routers.sessions import _build_report_response
from app.services.pdf_report import build_session_report_pdf

router = APIRouter(prefix="/sessions", tags=["sessions-pdf"])


def _safe_filename_slug(raw_case_id: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]+", "_", raw_case_id).strip("_")
    return cleaned or "caso"


@router.get("/{session_id}/report/pdf")
def download_session_report_pdf(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> Response:
    """Genera y descarga el informe final en PDF a partir únicamente de PostgreSQL."""
    db.expire_all()
    session_obj = db.scalar(
        select(SessionModel)
        .options(selectinload(SessionModel.report))
        .execution_options(populate_existing=True)
        .where(SessionModel.id == session_id)
    )
    if session_obj is None:
        raise HTTPException(
            status_code=http_status.HTTP_404_NOT_FOUND,
            detail="Sesión no encontrada.",
        )

    if session_obj.status != "closed" or session_obj.report is None:
        raise HTTPException(
            status_code=http_status.HTTP_409_CONFLICT,
            detail="La sesión aún está abierta; finaliza el caso antes de exportar el informe en PDF.",
        )

    report_data = _build_report_response(session_obj, session_obj.report)
    pdf_bytes = build_session_report_pdf(report_data)

    case_slug = _safe_filename_slug(report_data.case_id)
    short_sid = str(report_data.session_id).split("-")[0]
    filename = f"informe-{case_slug}-{short_sid}.pdf"

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
