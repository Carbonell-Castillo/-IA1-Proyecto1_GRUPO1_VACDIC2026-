"""Generador de informes clínicos y farmacéuticos en PDF (ReportLab) desde registros persistidos."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import lru_cache
import io
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from reportlab.graphics.shapes import Drawing, Rect
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
    KeepTogether,
    Paragraph,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)

from app.schemas.sessions import SessionReportResponse

OUTCOME_LABELS: dict[str, str] = {
    "acierto": "Acierto diagnóstico",
    "parcial": "Parcial · Evidencia incompleta",
    "desacierto": "Desacierto diagnóstico",
    "evidencia_insuficiente": "Evidencia insuficiente",
}

DIFFICULTY_LABELS: dict[str, str] = {
    "facil": "Fácil",
    "normal": "Normal",
    "dificil": "Difícil",
}

CANDIDATE_STATUS_LABELS: dict[str, str] = {
    "compatible": "Compatible",
    "compatible_parcial": "Compatible parcial",
    "descartada": "Descartada",
    "evidencia_insuficiente": "Evidencia insuficiente",
}

PROBABILITY_LABELS: dict[str, str] = {
    "alta": "Alta",
    "alto": "Alta",
    "media": "Media",
    "medio": "Media",
    "baja": "Baja",
    "bajo": "Baja",
    "descartada": "Descartada",
    "indeterminado": "Indeterminado",
}

PHARMACY_STATUS_LABELS: dict[str, str] = {
    "referencia_prioritaria": "Referencia médica prioritaria",
    "alternativa_recomendada": "Alternativa segura recomendada",
    "recomendado": "Tratamiento seguro recomendado",
    "datos_insuficientes": "Datos del paciente insuficientes",
    "evidencia_insuficiente": "Evidencia clínica insuficiente",
    "sin_opcion_segura": "Sin opción segura en catálogo",
}

PHARMACY_SUMMARY_LABELS: dict[str, str] = {
    "referir_a_medico_de_inmediato_por_alarma": (
        "Existen signos de alarma activos; la prioridad clínica es referir a atención médica inmediata sin prescribir manejo ambulatorio."
    ),
    "referir_a_medico_sin_opcion_segura_en_catalogo": (
        "Ningún medicamento evaluado superó todos los filtros de seguridad para este paciente; se recomienda referencia médica."
    ),
    "completar_edad_o_embarazo_antes_de_recomendar": (
        "Se requiere confirmar edad exacta o estado de embarazo antes de emitir una recomendación farmacológica segura."
    ),
    "no_recomendar_por_evidencia_insuficiente": (
        "La evidencia revelada en esta sesión no sustenta un diagnóstico para seleccionar tratamiento. No se emite una recomendación farmacológica; continúe la evaluación o solicite valoración médica."
    ),
    "alternativa_con_otro_principio_activo_segura": (
        "Se descartaron opciones por riesgo clínico y el motor lógico propone alternativas seguras con otro principio activo."
    ),
    "opciones_terapeuticas_seguras_disponibles": (
        "Todas las opciones recomendadas superaron los filtros de alergias, contraindicaciones, edad, embarazo e interacciones."
    ),
    "revision_clinica_requerida": (
        "Se requiere revisión clínica individualizada antes de definir el esquema terapéutico."
    ),
}

DISCARD_CATEGORY_LABELS: dict[str, str] = {
    "alergia": "Alergia",
    "contraindicacion": "Contraindicación",
    "edad": "Edad",
    "embarazo": "Embarazo",
    "interaccion": "Interacción",
    "alarma": "Signo de alarma",
}

# Paleta alineada a Logic Detective (Teal + Obsidian + Soft Mist)
COLOR_PRIMARY = colors.HexColor("#071A21")
COLOR_ACCENT = colors.HexColor("#0891B2")
COLOR_TEAL = colors.HexColor("#0BB59B")
COLOR_TEAL_DARK = colors.HexColor("#0B6B5F")
COLOR_ALERT = colors.HexColor("#BE123C")
COLOR_AMBER = colors.HexColor("#B45309")
COLOR_MUTED = colors.HexColor("#48636E")
COLOR_TEXT = colors.HexColor("#18323B")
COLOR_BORDER = colors.HexColor("#DCE8EB")
COLOR_TRACK = colors.HexColor("#E6EFF1")
COLOR_BG_SOFT = colors.HexColor("#F4FAF9")
COLOR_BG_TEAL = colors.HexColor("#EFFBF9")
COLOR_BG_ROSE = colors.HexColor("#FFF4F5")
COLOR_BG_AMBER = colors.HexColor("#FFFBEB")
COLOR_HERO_SUB = colors.HexColor("#E6FAF6")
COLOR_DARK_MUTED = colors.HexColor("#B8D0D6")
COLOR_DECOR_RING = colors.HexColor("#DDF6F2")
COLOR_DECOR_DOT = colors.HexColor("#BDD4D9")


def _guatemala_tz():
    try:
        return ZoneInfo("America/Guatemala")
    except ZoneInfoNotFoundError:
        return timezone(timedelta(hours=-6))


@lru_cache(maxsize=1)
def _register_pdf_fonts() -> tuple[str, str, str]:
    """Registra fuentes DejaVu Unicode para acentos del español con fallback seguro."""
    candidates = [
        (
            "DejaVuSans",
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
        ),
        (
            "DejaVuSans-Bold",
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"),
        ),
        (
            "DejaVuSansMono",
            Path("/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"),
        ),
    ]
    if all(path.is_file() for _, path in candidates):
        for font_name, font_path in candidates:
            if font_name not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(font_name, str(font_path)))
        return ("DejaVuSans", "DejaVuSans-Bold", "DejaVuSansMono")
    return ("Helvetica", "Helvetica-Bold", "Courier")


def _escape_paragraph(raw: object) -> str:
    text = "" if raw is None else str(raw)
    escaped = escape(text)
    return escaped.replace("\r\n", "<br/>").replace("\r", "<br/>").replace("\n", "<br/>")


def _format_gt_datetime(dt: datetime | None, *, time_only: bool = False) -> str:
    if dt is None:
        return "—"
    aware = dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)
    local_dt = aware.astimezone(_guatemala_tz())
    return local_dt.strftime("%H:%M:%S" if time_only else "%d/%m/%Y %H:%M:%S (GT)")


def _format_duration(seconds: int | None) -> str:
    if seconds is None:
        return "—"
    safe = max(0, int(seconds))
    hours = safe // 3600
    mins = (safe % 3600) // 60
    secs = safe % 60
    if hours > 0:
        return f"{hours:02d}:{mins:02d}:{secs:02d}"
    return f"{mins:02d}:{secs:02d}"


DOSE_STATUS_LABELS = {
    "dato_faltante": "falta un dato del paciente",
    "fuera_de_alcance": "fuera del rango documentado",
    "contraindicado": "contraindicado para este paciente",
}


def _format_number(value: Any) -> str:
    if isinstance(value, float) and value.is_integer():
        return str(int(value))
    return str(value)


def _format_calculated_dose(dosis: Any) -> str | None:
    """Texto de la dosis por peso y edad de dosis.pl; None si no se calculó."""
    if dosis is None:
        return None
    if dosis.estado == "calculada" and dosis.valor is not None:
        text = f"{_format_number(dosis.valor)} {dosis.unidad or ''}".strip()
        if dosis.frecuencia_horas is not None:
            text += f" cada {_format_number(dosis.frecuencia_horas)} h"
        if dosis.max_diario:
            text += f" (máx. {dosis.max_diario} en 24 h)"
        return f"{text} · regla {dosis.regla_id}"
    label = DOSE_STATUS_LABELS.get(dosis.estado, dosis.estado)
    return f"No calculada: {label} ({dosis.motivo.replace('_', ' ')}) · regla {dosis.regla_id}"


def _format_dose_summary(dosis: dict[str, Any] | None) -> str:
    if not dosis:
        return "Consultar referencia posológica estándar."
    parts: list[str] = []
    if dosis.get("valor") is not None and dosis.get("unidad"):
        parts.append(f"{dosis['valor']} {dosis['unidad']}")
    if dosis.get("frecuencia_horas") is not None:
        parts.append(f"cada {dosis['frecuencia_horas']} h")
    if dosis.get("max_diario") is not None and dosis.get("max_diario_unidad"):
        parts.append(f"máx. {dosis['max_diario']} {dosis['max_diario_unidad']} en 24 h")
    nota = str(dosis.get("nota_posologia") or "").strip()
    if parts and nota:
        return f"{' · '.join(parts)} — {nota}"
    if nota:
        return nota
    if parts:
        return " · ".join(parts)
    return "Consultar referencia posológica estándar."


def _build_styles(regular_font: str, bold_font: str, mono_font: str) -> dict[str, ParagraphStyle]:
    base = getSampleStyleSheet()
    return {
        "brand_kicker": ParagraphStyle(
            "PdfBrandKicker",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.5,
            leading=13,
            textColor=COLOR_PRIMARY,
            spaceAfter=2,
        ),
        "title": ParagraphStyle(
            "PdfTitle",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=17.5,
            leading=22,
            textColor=COLOR_PRIMARY,
            spaceAfter=3,
        ),
        "title_meta": ParagraphStyle(
            "PdfTitleMeta",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8.5,
            leading=12,
            textColor=COLOR_MUTED,
            alignment=2,  # RIGHT
        ),
        "subtitle": ParagraphStyle(
            "PdfSubtitle",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=9,
            leading=13.5,
            textColor=COLOR_MUTED,
            spaceAfter=8,
        ),
        "hero_label_light": ParagraphStyle(
            "PdfHeroLabelLight",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9,
            leading=12,
            textColor=colors.white,
            spaceAfter=4,
        ),
        "hero_big": ParagraphStyle(
            "PdfHeroBig",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=24,
            leading=28,
            textColor=colors.white,
            spaceAfter=6,
        ),
        "hero_sub_light": ParagraphStyle(
            "PdfHeroSubLight",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8.2,
            leading=11.5,
            textColor=COLOR_HERO_SUB,
        ),
        "hero_label_teal": ParagraphStyle(
            "PdfHeroLabelTeal",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9,
            leading=12,
            textColor=colors.HexColor("#14D3B4"),
            spaceAfter=5,
        ),
        "hero_item_white": ParagraphStyle(
            "PdfHeroItemWhite",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.5,
            leading=13,
            textColor=colors.white,
            spaceAfter=3,
        ),
        "hero_sub_dark": ParagraphStyle(
            "PdfHeroSubDark",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8,
            leading=11.5,
            textColor=COLOR_DARK_MUTED,
        ),
        "metric_group": ParagraphStyle(
            "PdfMetricGroup",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9,
            leading=12,
            textColor=COLOR_PRIMARY,
            spaceAfter=4,
        ),
        "metric_name": ParagraphStyle(
            "PdfMetricName",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8.2,
            leading=11,
            textColor=COLOR_TEXT,
        ),
        "metric_val": ParagraphStyle(
            "PdfMetricVal",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=8.2,
            leading=11,
            textColor=COLOR_PRIMARY,
            alignment=2,
        ),
        "section": ParagraphStyle(
            "PdfSection",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=11.5,
            leading=15,
            textColor=COLOR_PRIMARY,
            spaceBefore=8,
            spaceAfter=2,
        ),
        "subsection": ParagraphStyle(
            "PdfSubsection",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.2,
            leading=12.5,
            textColor=COLOR_TEAL_DARK,
            spaceBefore=6,
            spaceAfter=3,
        ),
        "card_title": ParagraphStyle(
            "PdfCardTitle",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.5,
            leading=13,
            textColor=COLOR_PRIMARY,
            spaceAfter=2,
        ),
        "body": ParagraphStyle(
            "PdfBody",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8.7,
            leading=12.5,
            textColor=COLOR_TEXT,
            spaceAfter=3,
        ),
        "small": ParagraphStyle(
            "PdfSmall",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=7.8,
            leading=11,
            textColor=COLOR_MUTED,
            spaceAfter=2,
        ),
        "label": ParagraphStyle(
            "PdfLabel",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=7.8,
            leading=10.5,
            textColor=COLOR_TEAL_DARK,
        ),
        "mono": ParagraphStyle(
            "PdfMono",
            parent=base["Normal"],
            fontName=mono_font,
            fontSize=7.8,
            leading=11,
            textColor=COLOR_PRIMARY,
        ),
        "table_header": ParagraphStyle(
            "PdfTableHeader",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=8,
            leading=11,
            textColor=colors.white,
        ),
    }


def _progress_bar(width: float, pct: float, fill_color: colors.Color) -> Drawing:
    clamped = max(0.0, min(100.0, float(pct)))
    height = 3.5
    drawing = Drawing(width, height + 2)
    drawing.add(Rect(0, 1, width, height, fillColor=COLOR_TRACK, strokeWidth=0))
    fill_w = width * (clamped / 100.0)
    if fill_w > 0:
        drawing.add(Rect(0, 1, max(3.0, fill_w), height, fillColor=fill_color, strokeWidth=0))
    return drawing


def _section_header(title: str, styles: dict[str, ParagraphStyle]) -> list[Any]:
    return [
        Paragraph(_escape_paragraph(title), styles["section"]),
        HRFlowable(width=28, thickness=2.0, color=COLOR_TEAL, hAlign="LEFT", spaceBefore=0, spaceAfter=6),
    ]


def _callout_card(
    title: str,
    lines: list[str],
    styles: dict[str, ParagraphStyle],
    *,
    width: float,
    bg_color: colors.Color = COLOR_BG_SOFT,
    accent_color: colors.Color = COLOR_TEAL,
    right_badge: str | None = None,
    allow_split: bool = True,
) -> Table:
    if right_badge:
        header_row: Any = Table(
            [
                [
                    Paragraph(f"<b>{_escape_paragraph(title)}</b>", styles["card_title"]),
                    Paragraph(f"<b>{_escape_paragraph(right_badge)}</b>", styles["metric_val"]),
                ]
            ],
            colWidths=[(width - 24) * 0.72, (width - 24) * 0.28],
        )
        header_row.setStyle(
            TableStyle(
                [
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 0),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        rows: list[list[Any]] = [[header_row]]
    else:
        rows = [[Paragraph(f"<b>{_escape_paragraph(title)}</b>", styles["card_title"])]]

    for line in lines:
        if line.strip():
            rows.append([Paragraph(_escape_paragraph(line), styles["body"])])

    table = Table(rows, colWidths=[width], splitByRow=1 if allow_split else 0)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), bg_color),
                ("LINEBEFORE", (0, 0), (0, -1), 3.2, accent_color),
                ("LEFTPADDING", (0, 0), (-1, -1), 12),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, 0), 8),
                ("TOPPADDING", (0, 1), (-1, -1), 1.5),
                ("BOTTOMPADDING", (0, 0), (-1, -2), 1.5),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    return table


def _metric_column_table(
    heading: str,
    metrics: list[tuple[str, str, float, colors.Color]],
    col_width: float,
    styles: dict[str, ParagraphStyle],
) -> Table:
    inner_w = col_width - 10
    rows: list[list[Any]] = [[Paragraph(_escape_paragraph(heading), styles["metric_group"])]]
    for label, val_str, pct, bar_color in metrics:
        pair = Table(
            [
                [
                    Paragraph(_escape_paragraph(label), styles["metric_name"]),
                    Paragraph(_escape_paragraph(val_str), styles["metric_val"]),
                ]
            ],
            colWidths=[inner_w * 0.68, inner_w * 0.32],
        )
        pair.setStyle(
            TableStyle(
                [
                    ("LEFTPADDING", (0, 0), (-1, -1), 0),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                    ("TOPPADDING", (0, 0), (-1, -1), 2),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 1),
                ]
            )
        )
        rows.append([pair])
        rows.append([_progress_bar(inner_w, pct, bar_color)])

    t = Table(rows, colWidths=[inner_w])
    t.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 1),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
            ]
        )
    )
    return t


def build_session_report_pdf(report: SessionReportResponse) -> bytes:
    """Genera un documento PDF legible, con diseño editorial y fiel al informe persistido."""
    regular_font, bold_font, mono_font = _register_pdf_fonts()
    styles = _build_styles(regular_font, bold_font, mono_font)

    buffer = io.BytesIO()
    usable_width = letter[0] - 84  # 612 - 2*42 = 528 pt

    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=42,
        rightMargin=42,
        topMargin=46,
        bottomMargin=44,
        title=f"Informe clínico - {report.case_title}",
        author="Logic Detective: Diagnóstico y Farmacia",
        subject=f"Informe de sesión {report.session_id}",
    )

    def _draw_chrome(canvas: Any, _doc: SimpleDocTemplate) -> None:
        canvas.saveState()
        page_w, page_h = letter
        page_num = canvas.getPageNumber()

        if page_num == 1:
            # Detalle geométrico sutil en la esquina superior derecha (estilo editorial)
            canvas.setStrokeColor(COLOR_DECOR_RING)
            canvas.setLineWidth(4.0)
            canvas.circle(page_w - 28, page_h - 10, 48, stroke=1, fill=0)

            canvas.setStrokeColor(COLOR_DECOR_DOT)
            canvas.setLineWidth(0.75)
            for col in range(6):
                for row in range(3):
                    cx = page_w - 110 + col * 11
                    cy = page_h - 14 - row * 11
                    canvas.circle(cx, cy, 2.2, stroke=1, fill=0)
        else:
            canvas.setStrokeColor(COLOR_BORDER)
            canvas.setLineWidth(0.6)
            canvas.line(42, page_h - 34, page_w - 42, page_h - 34)
            canvas.setFont(bold_font, 8)
            canvas.setFillColor(COLOR_PRIMARY)
            canvas.drawString(42, page_h - 27, "Logic Detective · Diagnóstico y Farmacia")
            canvas.setFont(regular_font, 8)
            canvas.setFillColor(COLOR_MUTED)
            canvas.drawRightString(page_w - 42, page_h - 27, f"Expediente: {report.case_id}")

        # Pie editorial con barra teal + número de página
        canvas.setStrokeColor(COLOR_TEAL)
        canvas.setLineWidth(2.0)
        canvas.line(42, 24, 56, 24)
        canvas.setFont(bold_font, 8.5)
        canvas.setFillColor(COLOR_PRIMARY)
        canvas.drawString(62, 21, f"Página {page_num}")

        canvas.setFont(regular_font, 7.5)
        canvas.setFillColor(COLOR_MUTED)
        canvas.drawRightString(
            page_w - 42,
            21,
            "Logic Detective · Informe persistido · Simulación académica, no sustituye criterio médico real.",
        )
        canvas.restoreState()

    story: list[Any] = []

    # 1. Encabezado editorial (estilo Captura 2)
    outcome_label = OUTCOME_LABELS.get(report.outcome, report.outcome)
    difficulty_label = DIFFICULTY_LABELS.get(report.difficulty, report.difficulty)

    story.append(Paragraph("Logic Detective · Informe de Resolución Clínica", styles["brand_kicker"]))
    story.append(HRFlowable(width=42, thickness=2.2, color=COLOR_TEAL, hAlign="LEFT", spaceBefore=1, spaceAfter=8))

    title_row = Table(
        [
            [
                Paragraph(_escape_paragraph(report.case_title), styles["title"]),
                Paragraph(
                    f"({_escape_paragraph(report.case_id)} · {_escape_paragraph(difficulty_label)})",
                    styles["title_meta"],
                ),
            ]
        ],
        colWidths=[usable_width * 0.72, usable_width * 0.28],
    )
    title_row.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2),
                ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
            ]
        )
    )
    story.append(title_row)

    if report.motivo_consulta:
        story.append(Paragraph(_escape_paragraph(report.motivo_consulta), styles["subtitle"]))
    else:
        story.append(Spacer(1, 4))

    # 2. Bloque ejecutivo bicolor dividido (Teal + Obsidian)
    diag_prolog = report.diagnostico_prolog
    prob_txt = (
        PROBABILITY_LABELS.get(diag_prolog.nivel_probabilidad, diag_prolog.nivel_probabilidad)
        if diag_prolog is not None
        else "Indeterminado"
    )
    prolog_state_txt = diag_prolog.estado_diagnostico if diag_prolog is not None else "cerrada"

    duration_txt = _format_duration(report.duration_seconds)
    if report.puntuacion is not None:
        hero_big_text = f"{report.puntuacion.puntaje:.2f} pts"
        hero_metrics_line = (
            f"Duración congelada: {duration_txt} · Acciones: {report.actions_count} · "
            f"Pistas usadas: {report.hints_used}/{report.hints_limit} "
            f"(Preguntas: {report.puntuacion.preguntas}, Pruebas: {report.puntuacion.pruebas})"
        )
    else:
        hero_big_text = duration_txt
        hero_metrics_line = (
            f"Duración congelada · Acciones: {report.actions_count} · "
            f"Pistas usadas: {report.hints_used}/{report.hints_limit}"
        )

    left_hero = [
        Paragraph(_escape_paragraph(outcome_label), styles["hero_label_light"]),
        Paragraph(_escape_paragraph(hero_big_text), styles["hero_big"]),
        Paragraph(_escape_paragraph(hero_metrics_line), styles["hero_sub_light"]),
        Spacer(1, 6),
        Paragraph(
            f"<b>Inicio (GT):</b> {_escape_paragraph(_format_gt_datetime(report.started_at))}<br/>"
            f"<b>Cierre (GT):</b> {_escape_paragraph(_format_gt_datetime(report.finished_at))}<br/>"
            f"<b>Sesión:</b> {_escape_paragraph(report.session_id)}<br/>"
            f"<b>Informe:</b> {_escape_paragraph(report.report_id)}",
            styles["hero_sub_light"],
        ),
    ]

    ref_name = report.reference_diagnosis_name or "Sin diagnóstico de referencia"
    right_hero = [
        Paragraph("Síntesis del expediente y motor", styles["hero_label_teal"]),
        Paragraph(
            f"Investigador: {_escape_paragraph(report.user_diagnosis_name)}",
            styles["hero_item_white"],
        ),
        Paragraph(
            f"SWI-Prolog: {_escape_paragraph(report.engine_diagnosis_name)}",
            styles["hero_item_white"],
        ),
        Paragraph(
            f"Referencia: {_escape_paragraph(ref_name)}",
            styles["hero_item_white"],
        ),
        Spacer(1, 6),
        Paragraph(
            f"Estado lógico: {_escape_paragraph(prolog_state_txt)} · "
            f"Probabilidad: {_escape_paragraph(prob_txt)} · "
            f"Reglas activadas: {len(report.activated_rules)}",
            styles["hero_sub_dark"],
        ),
    ]

    hero_table = Table(
        [[left_hero, right_hero]],
        colWidths=[usable_width * 0.48, usable_width * 0.52],
    )
    hero_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), COLOR_TEAL),
                ("BACKGROUND", (1, 0), (1, 0), COLOR_PRIMARY),
                ("LEFTPADDING", (0, 0), (-1, -1), 15),
                ("RIGHTPADDING", (0, 0), (-1, -1), 15),
                ("TOPPADDING", (0, 0), (-1, -1), 14),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 14),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(hero_table)
    story.append(Spacer(1, 10))

    # 3. Tira de 3 columnas con barras horizontales (estilo Captura 2)
    total_cands = len(report.evaluacion_prolog)
    resolved_cands = sum(1 for c in report.evaluacion_prolog if c.estado != "evidencia_insuficiente")
    resolved_pct = (resolved_cands / total_cands * 100.0) if total_cands > 0 else 0.0
    top_score_pct = (
        max((float(c.puntaje_academico or 0) for c in report.evaluacion_prolog), default=0.0)
        if total_cands > 0
        else 0.0
    )
    hints_left_pct = (
        max(0.0, (report.hints_limit - report.hints_used) / report.hints_limit * 100.0)
        if report.hints_limit > 0
        else 100.0
    )
    actions_pct = min(100.0, float(report.actions_count) * 8.0)

    farmacia = report.farmacia
    if farmacia is not None:
        safe_count = len(farmacia.recomendados)
        discard_count = len(farmacia.descartados)
        total_eval = safe_count + discard_count
        if total_eval > 0:
            safe_pct = safe_count / total_eval * 100.0
        elif farmacia.estado_farmacia in ("referencia_prioritaria", "evidencia_insuficiente", "datos_insuficientes"):
            safe_pct = 0.0
        else:
            safe_pct = 100.0
        safe_label = f"{safe_count}/{total_eval}" if total_eval > 0 else "0"
    else:
        safe_pct = 0.0
        safe_label = "N/A"

    alerts_total = len(report.alarmas) + len(report.contradicciones)
    alerts_pct = min(100.0, float(alerts_total) * 25.0)

    col_w = usable_width / 3.0
    metrics_strip = Table(
        [
            [
                _metric_column_table(
                    "Hipótesis clínicas",
                    [
                        ("Afinidad máxima", f"{int(round(top_score_pct))}%", top_score_pct, COLOR_TEAL),
                        ("Definidas", f"{resolved_cands}/{total_cands}", resolved_pct, COLOR_PRIMARY),
                    ],
                    col_w,
                    styles,
                ),
                _metric_column_table(
                    "Investigación y pistas",
                    [
                        ("Pistas preservadas", f"{int(round(hints_left_pct))}%", hints_left_pct, COLOR_TEAL),
                        ("Hallazgos en bitácora", f"{report.actions_count}", actions_pct, COLOR_PRIMARY),
                    ],
                    col_w,
                    styles,
                ),
                _metric_column_table(
                    "Seguridad y alertas",
                    [
                        ("Opciones seguras", safe_label, safe_pct, COLOR_TEAL),
                        (
                            "Alertas / Contrad.",
                            f"{alerts_total}",
                            alerts_pct,
                            COLOR_ALERT if alerts_total > 0 else COLOR_PRIMARY,
                        ),
                    ],
                    col_w,
                    styles,
                ),
            ]
        ],
        colWidths=[col_w, col_w, col_w],
    )
    metrics_strip.setStyle(
        TableStyle(
            [
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 2),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(metrics_strip)
    story.append(Spacer(1, 8))

    # Alerta prioritaria si aplica
    if report.referral_required:
        alarm_lines = [
            "Se detectaron signos de alarma durante la investigación; la conducta clínica prioritaria es la referencia médica inmediata."
        ]
        for al in report.alarmas:
            alarm_lines.append(f"Alarma activada: evidencia {al.evidencia_id} (regla {al.regla_id})")
        for comp in report.complicaciones:
            alarm_lines.append(
                f"Complicación vigilada: {comp.complicacion_id} en {comp.candidata_id} (regla {comp.regla_id})"
            )
        story.append(
            _callout_card(
                "Referencia médica prioritaria",
                alarm_lines,
                styles,
                width=usable_width,
                bg_color=COLOR_BG_ROSE,
                accent_color=COLOR_ALERT,
            )
        )
        story.append(Spacer(1, 8))

    # Diagnóstico comparado en 3 tarjetas horizontales + nota clínica independiente (seguro para textos largos)
    story.extend(_section_header("Diagnóstico comparado", styles))

    prolog_global_text = (
        f"Diagnóstico probable: {report.engine_diagnosis_name} ({report.engine_diagnosis})"
    )
    if diag_prolog is not None:
        prolog_global_text += (
            f" · Estado: {diag_prolog.estado_diagnostico} · Probabilidad: {prob_txt}"
        )

    card_w = (usable_width - 12) / 3.0
    diag_cards = Table(
        [
            [
                [
                    Paragraph("Diagnóstico emitido por investigador", styles["label"]),
                    Spacer(1, 3),
                    Paragraph(f"<b>{_escape_paragraph(report.user_diagnosis_name)}</b>", styles["card_title"]),
                    Paragraph(_escape_paragraph(report.user_diagnosis), styles["mono"]),
                ],
                "",
                [
                    Paragraph("Evaluación del motor SWI-Prolog", styles["label"]),
                    Spacer(1, 3),
                    Paragraph(f"<b>{_escape_paragraph(report.engine_diagnosis_name)}</b>", styles["card_title"]),
                    Paragraph(_escape_paragraph(prolog_global_text), styles["small"]),
                ],
                "",
                [
                    Paragraph("Referencia del expediente", styles["label"]),
                    Spacer(1, 3),
                    Paragraph(
                        f"<b>{_escape_paragraph(report.reference_diagnosis_name or 'No determinada')}</b>",
                        styles["card_title"],
                    ),
                    Paragraph(
                        _escape_paragraph(
                            f"{report.reference_diagnosis_name} ({report.reference_diagnosis})"
                            if report.reference_diagnosis
                            else "Sin diagnóstico de referencia registrado."
                        ),
                        styles["small"],
                    ),
                ],
            ]
        ],
        colWidths=[card_w, 6, card_w, 6, card_w],
        splitByRow=1,
    )
    diag_cards.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (0, 0), COLOR_BG_TEAL),
                ("BACKGROUND", (2, 0), (2, 0), COLOR_BG_SOFT),
                ("BACKGROUND", (4, 0), (4, 0), COLOR_BG_SOFT),
                ("LINEABOVE", (0, 0), (0, 0), 2.5, COLOR_TEAL),
                ("LINEABOVE", (2, 0), (2, 0), 2.5, COLOR_PRIMARY),
                ("LINEABOVE", (4, 0), (4, 0), 2.5, COLOR_ACCENT),
                ("LEFTPADDING", (0, 0), (0, 0), 10),
                ("RIGHTPADDING", (0, 0), (0, 0), 10),
                ("LEFTPADDING", (2, 0), (2, 0), 10),
                ("RIGHTPADDING", (2, 0), (2, 0), 10),
                ("LEFTPADDING", (4, 0), (4, 0), 10),
                ("RIGHTPADDING", (4, 0), (4, 0), 10),
                ("LEFTPADDING", (1, 0), (1, 0), 0),
                ("RIGHTPADDING", (1, 0), (1, 0), 0),
                ("LEFTPADDING", (3, 0), (3, 0), 0),
                ("RIGHTPADDING", (3, 0), (3, 0), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 9),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 9),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(diag_cards)
    story.append(Spacer(1, 6))

    notes_text = report.clinical_notes.strip() if report.clinical_notes else ""
    note_lines = (
        [line.strip() for line in notes_text.splitlines() if line.strip()]
        if notes_text
        else ["Sin nota clínica registrada al cierre."]
    )
    story.append(
        _callout_card(
            "Nota clínica registrada al cierre",
            note_lines,
            styles,
            width=usable_width,
            bg_color=COLOR_BG_SOFT,
            accent_color=COLOR_PRIMARY,
        )
    )
    story.append(Spacer(1, 8))

    # Contradicciones detectadas
    story.extend(_section_header("Contradicciones detectadas en declaraciones", styles))
    if not report.contradicciones:
        story.append(
            _callout_card(
                "Consistencia clínica",
                [
                    "No se detectaron contradicciones entre las declaraciones y los hallazgos clínicos registrados al cierre."
                ],
                styles,
                width=usable_width,
                bg_color=COLOR_BG_SOFT,
                accent_color=COLOR_TEAL,
            )
        )
    else:
        for item in report.contradicciones:
            story.append(
                _callout_card(
                    f"{item.id_1} vs {item.id_2}",
                    [f"Tipo: {item.tipo} — {item.motivo}"],
                    styles,
                    width=usable_width,
                    bg_color=COLOR_BG_AMBER,
                    accent_color=COLOR_AMBER,
                    right_badge=item.regla_id,
                )
            )
            story.append(Spacer(1, 4))

    # Recomendación farmacéutica y seguridad
    story.extend(_section_header("Recomendación farmacéutica y seguridad (SWI-Prolog)", styles))
    if farmacia is None:
        story.append(
            _callout_card(
                "Sin desglose farmacéutico",
                ["No se registró desglose farmacéutico detallado en este informe persistido."],
                styles,
                width=usable_width,
                bg_color=COLOR_BG_SOFT,
                accent_color=COLOR_MUTED,
            )
        )
    else:
        pharm_status = PHARMACY_STATUS_LABELS.get(
            farmacia.estado_farmacia, farmacia.estado_farmacia
        )
        pharm_summary = PHARMACY_SUMMARY_LABELS.get(
            farmacia.resumen_codigo, farmacia.resumen_codigo
        )
        origin_label = {
            "motor_prolog": "Evaluación SWI-Prolog",
            "propuesta_usuario": "Propuesta del investigador",
            "evidencia_insuficiente": "Sin diagnóstico sustentado por la sesión",
        }[farmacia.origen_diagnostico]

        pharm_accent = (
            COLOR_ALERT
            if farmacia.estado_farmacia in ("referencia_prioritaria", "sin_opcion_segura")
            else COLOR_TEAL
            if farmacia.estado_farmacia in ("recomendado", "alternativa_recomendada")
            else COLOR_AMBER
        )
        pharm_bg = (
            COLOR_BG_ROSE
            if farmacia.estado_farmacia in ("referencia_prioritaria", "sin_opcion_segura")
            else COLOR_BG_TEAL
            if farmacia.estado_farmacia in ("recomendado", "alternativa_recomendada")
            else COLOR_BG_SOFT
        )
        story.append(
            _callout_card(
                f"Estado farmacéutico: {pharm_status}",
                [
                    f"Diagnóstico evaluado: {farmacia.diagnostico_evaluado_nombre} ({origin_label})",
                    pharm_summary,
                ],
                styles,
                width=usable_width,
                bg_color=pharm_bg,
                accent_color=pharm_accent,
                right_badge=farmacia.diagnostico_evaluado,
            )
        )
        story.append(Spacer(1, 5))

        story.append(Paragraph("Opciones seguras recomendadas", styles["subsection"]))
        if not farmacia.recomendados:
            if farmacia.estado_farmacia == "referencia_prioritaria":
                empty_rec = "No se recomiendan fármacos ambulatorios por presencia de signos de alarma."
            elif farmacia.estado_farmacia == "evidencia_insuficiente":
                empty_rec = "No se emitieron recomendaciones: los hallazgos revelados no sustentan una selección de tratamiento."
            elif farmacia.estado_farmacia == "datos_insuficientes":
                empty_rec = "No se emitieron recomendaciones farmacológicas hasta completar edad o embarazo del paciente."
            else:
                empty_rec = "No quedaron opciones farmacológicas seguras tras aplicar los filtros del paciente."
            story.append(Paragraph(_escape_paragraph(empty_rec), styles["body"]))
        else:
            for med in farmacia.recomendados:
                fuente_txt = ""
                if isinstance(med.fuente_dailymed, dict) and med.fuente_dailymed.get("setid"):
                    fuente_txt = f"Referencia DailyMed (setid: {med.fuente_dailymed['setid']})"
                lines = [
                    f"Principio activo: {med.principio_activo} · Vía: {med.via}"
                    + (f" · {med.presentacion}" if med.presentacion else ""),
                    f"Posología de referencia: {_format_dose_summary(med.dosis_referencia)}",
                ]
                calculada = _format_calculated_dose(med.dosis_calculada)
                if calculada:
                    lines.append(f"Dosis por peso y edad: {calculada}")
                lines.append(
                    f"Regla aplicada: {med.regla_id}" + (f" · {fuente_txt}" if fuente_txt else "")
                )
                story.append(
                    _callout_card(
                        f"{med.nombre} ({med.medicamento_id})",
                        lines,
                        styles,
                        width=usable_width,
                        bg_color=COLOR_BG_TEAL,
                        accent_color=COLOR_TEAL,
                        right_badge=med.regla_id,
                    )
                )
                story.append(Spacer(1, 4))

        story.append(Paragraph("Alternativas seguras propuestas", styles["subsection"]))
        if not farmacia.alternativas:
            story.append(
                Paragraph(
                    "No se propusieron alternativas farmacológicas adicionales para esta conducta.",
                    styles["body"],
                )
            )
        else:
            for alt in farmacia.alternativas:
                story.append(
                    _callout_card(
                        f"{alt.nombre} ({alt.medicamento_id})",
                        [
                            f"Principio activo alternativo: {alt.principio_activo} · Reemplaza a: {alt.reemplaza_a_nombre} ({alt.reemplaza_a_medicamento_id})",
                            f"Posología de referencia: {_format_dose_summary(alt.dosis_referencia)}",
                            *(
                                [f"Dosis por peso y edad: {_format_calculated_dose(alt.dosis_calculada)}"]
                                if alt.dosis_calculada
                                else []
                            ),
                            f"Regla aplicada: {alt.regla_id}",
                        ],
                        styles,
                        width=usable_width,
                        bg_color=COLOR_BG_SOFT,
                        accent_color=COLOR_ACCENT,
                        right_badge=alt.regla_id,
                    )
                )
                story.append(Spacer(1, 4))

        story.append(Paragraph("Medicamentos descartados por seguridad", styles["subsection"]))
        if not farmacia.descartados:
            story.append(
                Paragraph(
                    "No se registraron descartes terapéuticos por seguridad para este perfil de paciente.",
                    styles["body"],
                )
            )
        else:
            discard_rows: list[list[Any]] = [
                [
                    Paragraph("Medicamento", styles["table_header"]),
                    Paragraph("Filtro", styles["table_header"]),
                    Paragraph("Dato clínico del paciente", styles["table_header"]),
                    Paragraph("Regla", styles["table_header"]),
                ]
            ]
            for item in farmacia.descartados:
                cat_label = DISCARD_CATEGORY_LABELS.get(item.categoria, item.categoria)
                discard_rows.append(
                    [
                        Paragraph(
                            f"<b>{_escape_paragraph(item.nombre)}</b><br/>"
                            f"{_escape_paragraph(item.medicamento_id)}",
                            styles["body"],
                        ),
                        Paragraph(_escape_paragraph(cat_label), styles["body"]),
                        Paragraph(_escape_paragraph(item.dato_paciente), styles["body"]),
                        Paragraph(_escape_paragraph(item.regla_id), styles["mono"]),
                    ]
                )
            discard_table = Table(
                discard_rows,
                colWidths=[176, 88, 126, 138],
                repeatRows=1,
                splitByRow=1,
            )
            discard_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), COLOR_PRIMARY),
                        ("BACKGROUND", (0, 1), (-1, -1), COLOR_BG_ROSE),
                        ("LINEBELOW", (0, 1), (-1, -2), 0.5, COLOR_BORDER),
                        ("LINEBEFORE", (0, 1), (0, -1), 2.5, COLOR_ALERT),
                        ("PADDING", (0, 0), (-1, -1), 7),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ]
                )
            )
            story.append(discard_table)
            story.append(Spacer(1, 6))

    # Explicación y desglose de hipótesis
    story.extend(_section_header("Explicación y desglose de hipótesis (SWI-Prolog)", styles))
    if not report.evaluacion_prolog:
        story.append(
            Paragraph(
                "No se registró evaluación detallada de hipótesis para esta sesión.",
                styles["body"],
            )
        )
    else:
        for cand in report.evaluacion_prolog:
            cand_status = CANDIDATE_STATUS_LABELS.get(cand.estado, cand.estado)
            prob_cand_txt = PROBABILITY_LABELS.get(
                cand.nivel_probabilidad, cand.nivel_probabilidad
            )
            explanation_txt = (
                cand.explicacion
                or "Sin explicación detallada registrada para los hallazgos consultados."
            )
            lines = [
                f"Estado: {cand_status} · Probabilidad: {prob_cand_txt} · Afinidad académica: {cand.puntaje_academico}%",
                f"Explicación: {explanation_txt}",
            ]
            if cand.criterios_cumplidos:
                lines.append(
                    f"Criterios cumplidos: {', '.join(cand.criterios_cumplidos)}"
                )
            if cand.evidencias_clave:
                lines.append(f"Evidencias clave: {', '.join(cand.evidencias_clave)}")
            if cand.motivos_descarte:
                lines.append(
                    f"Motivos de descarte: {', '.join(cand.motivos_descarte)}"
                )
            if cand.reglas_activadas:
                lines.append(f"Reglas activadas: {', '.join(cand.reglas_activadas)}")
            else:
                lines.append("Reglas activadas: sin reglas específicas activadas.")

            accent = (
                COLOR_TEAL
                if cand.estado == "compatible"
                else COLOR_ALERT
                if cand.estado == "descartada"
                else COLOR_ACCENT
            )
            bg = (
                COLOR_BG_TEAL
                if cand.estado == "compatible"
                else COLOR_BG_ROSE
                if cand.estado == "descartada"
                else COLOR_BG_SOFT
            )
            story.append(
                _callout_card(
                    f"{cand.nombre} ({cand.id})",
                    lines,
                    styles,
                    width=usable_width,
                    bg_color=bg,
                    accent_color=accent,
                    right_badge=f"{cand.puntaje_academico}% · {cand_status}",
                )
            )
            story.append(Spacer(1, 5))

    # Reglas activadas globales
    rules_block: list[Any] = list(_section_header("Reglas lógicas activadas al cierre", styles))
    if not report.activated_rules:
        rules_block.append(
            Paragraph("No se activaron reglas específicas en esta sesión.", styles["body"])
        )
    else:
        rules_block.append(
            _callout_card(
                f"Trazabilidad de reglas ({len(report.activated_rules)})",
                [", ".join(report.activated_rules)],
                styles,
                width=usable_width,
                bg_color=COLOR_BG_SOFT,
                accent_color=COLOR_PRIMARY,
                allow_split=len(report.activated_rules) > 15,
            )
        )
    if len(report.activated_rules) <= 15:
        story.append(KeepTogether(rules_block))
    else:
        story.extend(rules_block)
    story.append(Spacer(1, 6))

    # Bitácora cronológica congelada
    story.extend(_section_header("Bitácora cronológica congelada", styles))
    if not report.bitacora:
        story.append(
            Paragraph(
                "La sesión se cerró sin hallazgos consultados en bitácora.",
                styles["body"],
            )
        )
    else:
        log_rows: list[list[Any]] = [
            [
                Paragraph("#", styles["table_header"]),
                Paragraph("Hora (GT)", styles["table_header"]),
                Paragraph("Categoría", styles["table_header"]),
                Paragraph("Objetivo", styles["table_header"]),
                Paragraph("Resumen registrado", styles["table_header"]),
            ]
        ]
        for entry in report.bitacora:
            log_rows.append(
                [
                    Paragraph(str(entry.sequence_order), styles["mono"]),
                    Paragraph(
                        _escape_paragraph(_format_gt_datetime(entry.created_at, time_only=True)),
                        styles["mono"],
                    ),
                    Paragraph(_escape_paragraph(entry.categoria), styles["body"]),
                    Paragraph(_escape_paragraph(entry.target_id), styles["mono"]),
                    Paragraph(_escape_paragraph(entry.resumen), styles["body"]),
                ]
            )
        log_table = Table(
            log_rows,
            colWidths=[28, 62, 72, 146, 220],
            repeatRows=1,
            splitByRow=1,
        )
        log_table.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), COLOR_PRIMARY),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, COLOR_BG_SOFT]),
                    ("LINEBELOW", (0, 1), (-1, -1), 0.4, COLOR_BORDER),
                    ("PADDING", (0, 0), (-1, -1), 6),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(log_table)

    doc.build(story, onFirstPage=_draw_chrome, onLaterPages=_draw_chrome)
    return buffer.getvalue()
