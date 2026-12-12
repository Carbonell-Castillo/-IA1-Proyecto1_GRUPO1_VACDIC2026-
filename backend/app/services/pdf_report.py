"""Generador de informes clínicos y farmacéuticos en PDF (ReportLab) desde registros persistidos."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from functools import lru_cache
import io
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    HRFlowable,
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
    "media": "Media",
    "baja": "Baja",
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

COLOR_PRIMARY = colors.HexColor("#0E2630")
COLOR_ACCENT = colors.HexColor("#104B5A")
COLOR_TEAL = colors.HexColor("#0F766E")
COLOR_ALERT = colors.HexColor("#BE123C")
COLOR_AMBER = colors.HexColor("#B45309")
COLOR_MUTED = colors.HexColor("#556C77")
COLOR_TEXT = colors.HexColor("#1F2937")
COLOR_BORDER = colors.HexColor("#DCE5E9")
COLOR_BG_SOFT = colors.HexColor("#F7FAFB")
COLOR_BG_TEAL = colors.HexColor("#F0FDFA")
COLOR_BG_ROSE = colors.HexColor("#FFF5F6")
COLOR_BG_AMBER = colors.HexColor("#FFFBEB")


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
    """Texto de la dosis por peso y edad de dosis.pl (O07); None si no se calculó."""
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
        "kicker": ParagraphStyle(
            "PdfKicker",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=8,
            leading=11,
            textColor=COLOR_ACCENT,
            spaceAfter=2,
        ),
        "title": ParagraphStyle(
            "PdfTitle",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=15,
            leading=20,
            textColor=COLOR_PRIMARY,
            spaceAfter=4,
        ),
        "subtitle": ParagraphStyle(
            "PdfSubtitle",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=9,
            leading=13,
            textColor=COLOR_MUTED,
            spaceAfter=6,
        ),
        "section": ParagraphStyle(
            "PdfSection",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=11,
            leading=15,
            textColor=COLOR_PRIMARY,
            spaceBefore=10,
            spaceAfter=5,
        ),
        "subsection": ParagraphStyle(
            "PdfSubsection",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=9.5,
            leading=13,
            textColor=COLOR_ACCENT,
            spaceBefore=6,
            spaceAfter=3,
        ),
        "body": ParagraphStyle(
            "PdfBody",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=9,
            leading=13,
            textColor=COLOR_TEXT,
            spaceAfter=4,
        ),
        "small": ParagraphStyle(
            "PdfSmall",
            parent=base["Normal"],
            fontName=regular_font,
            fontSize=8,
            leading=11.5,
            textColor=COLOR_MUTED,
            spaceAfter=3,
        ),
        "label": ParagraphStyle(
            "PdfLabel",
            parent=base["Normal"],
            fontName=bold_font,
            fontSize=8,
            leading=11,
            textColor=COLOR_MUTED,
        ),
        "mono": ParagraphStyle(
            "PdfMono",
            parent=base["Normal"],
            fontName=mono_font,
            fontSize=8,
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


def _callout_box(
    title: str,
    lines: list[str],
    styles: dict[str, ParagraphStyle],
    *,
    width: float,
    bg_color: colors.Color = COLOR_BG_SOFT,
    border_color: colors.Color = COLOR_BORDER,
    accent_color: colors.Color = COLOR_ACCENT,
) -> Table:
    content: list[Any] = [Paragraph(f"<b>{_escape_paragraph(title)}</b>", styles["subsection"])]
    for line in lines:
        content.append(Paragraph(_escape_paragraph(line), styles["body"]))

    table = Table([[content]], colWidths=[width], splitByRow=1)
    table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), bg_color),
                ("BOX", (0, 0), (-1, -1), 0.7, border_color),
                ("LINEBEFORE", (0, 0), (0, -1), 3.0, accent_color),
                ("LEFTPADDING", (0, 0), (-1, -1), 10),
                ("RIGHTPADDING", (0, 0), (-1, -1), 10),
                ("TOPPADDING", (0, 0), (-1, -1), 7),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    return table


def build_session_report_pdf(report: SessionReportResponse) -> bytes:
    """Genera un documento PDF legible y fiel al informe persistido de la sesión."""
    regular_font, bold_font, mono_font = _register_pdf_fonts()
    styles = _build_styles(regular_font, bold_font, mono_font)

    buffer = io.BytesIO()
    usable_width = letter[0] - 84  # 612 - 2*42 = 528 pt

    doc = SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=42,
        rightMargin=42,
        topMargin=50,
        bottomMargin=46,
        title=f"Informe clínico - {report.case_title}",
        author="Logic Detective: Diagnóstico y Farmacia",
        subject=f"Informe de sesión {report.session_id}",
    )

    def _draw_chrome(canvas: Any, _doc: SimpleDocTemplate) -> None:
        canvas.saveState()
        page_w, page_h = letter
        canvas.setStrokeColor(COLOR_BORDER)
        canvas.setLineWidth(0.6)
        canvas.line(42, page_h - 36, page_w - 42, page_h - 36)
        canvas.setFont(bold_font, 8)
        canvas.setFillColor(COLOR_PRIMARY)
        canvas.drawString(42, page_h - 30, "Logic Detective · Diagnóstico y Farmacia")
        canvas.setFont(regular_font, 8)
        canvas.setFillColor(COLOR_MUTED)
        canvas.drawRightString(page_w - 42, page_h - 30, f"Expediente: {report.case_id}")

        canvas.line(42, 34, page_w - 42, 34)
        canvas.drawString(
            42,
            22,
            "Sistema experto académico basado en informe persistido · No sustituye criterio médico real.",
        )
        canvas.drawRightString(page_w - 42, 22, f"Página {canvas.getPageNumber()}")
        canvas.restoreState()

    story: list[Any] = []

    # 1. Encabezado del expediente
    outcome_label = OUTCOME_LABELS.get(report.outcome, report.outcome)
    difficulty_label = DIFFICULTY_LABELS.get(report.difficulty, report.difficulty)
    story.append(Paragraph("INFORME FINAL DE RESOLUCIÓN CLÍNICA", styles["kicker"]))
    story.append(Paragraph(_escape_paragraph(report.case_title), styles["title"]))
    if report.motivo_consulta:
        story.append(Paragraph(_escape_paragraph(report.motivo_consulta), styles["subtitle"]))

    meta_rows = [
        [
            Paragraph(
                f"<b>Resultado:</b> {_escape_paragraph(outcome_label)}<br/>"
                f"<b>Dificultad:</b> {_escape_paragraph(difficulty_label)}<br/>"
                f"<b>Caso:</b> {_escape_paragraph(report.case_id)}",
                styles["body"],
            ),
            Paragraph(
                f"<b>Inicio (GT):</b> {_escape_paragraph(_format_gt_datetime(report.started_at))}<br/>"
                f"<b>Cierre (GT):</b> {_escape_paragraph(_format_gt_datetime(report.finished_at))}<br/>"
                f"<b>Duración congelada:</b> {_escape_paragraph(_format_duration(report.duration_seconds))}",
                styles["body"],
            ),
        ],
        [
            Paragraph(
                f"<b>Sesión:</b> {_escape_paragraph(report.session_id)}<br/>"
                f"<b>Informe:</b> {_escape_paragraph(report.report_id)}",
                styles["small"],
            ),
            Paragraph(
                f"<b>Acciones:</b> {report.actions_count} · "
                f"<b>Pistas usadas:</b> {report.hints_used}/{report.hints_limit}"
                + (
                    f"<br/><b>Puntaje:</b> {report.puntuacion.puntaje:.2f} pts "
                    f"(Preguntas: {report.puntuacion.preguntas}, Pruebas: {report.puntuacion.pruebas})"
                    if report.puntuacion is not None
                    else ""
                ),
                styles["small"],
            ),
        ],
    ]
    meta_table = Table(meta_rows, colWidths=[usable_width * 0.5, usable_width * 0.5], splitByRow=1)
    meta_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), COLOR_BG_SOFT),
                ("BOX", (0, 0), (-1, -1), 0.7, COLOR_BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                ("PADDING", (0, 0), (-1, -1), 8),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(meta_table)
    story.append(Spacer(1, 8))

    # 2. Alerta / referencia prioritaria si aplica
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
            _callout_box(
                "Referencia médica prioritaria",
                alarm_lines,
                styles,
                width=usable_width,
                bg_color=COLOR_BG_ROSE,
                border_color=COLOR_ALERT,
                accent_color=COLOR_ALERT,
            )
        )
        story.append(Spacer(1, 8))

    # 3. Diagnóstico comparado
    story.append(Paragraph("1. Diagnóstico comparado", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))

    diag_prolog = report.diagnostico_prolog
    prolog_global_text = (
        f"Diagnóstico probable: {report.engine_diagnosis_name} ({report.engine_diagnosis})"
    )
    if diag_prolog is not None:
        prob_txt = PROBABILITY_LABELS.get(
            diag_prolog.nivel_probabilidad, diag_prolog.nivel_probabilidad
        )
        prolog_global_text += (
            f" · Estado: {diag_prolog.estado_diagnostico} · Probabilidad: {prob_txt}"
        )

    notes_text = report.clinical_notes.strip() if report.clinical_notes else ""
    diag_rows = [
        [
            Paragraph("<b>Diagnóstico emitido por investigador</b>", styles["label"]),
            Paragraph(
                f"<b>{_escape_paragraph(report.user_diagnosis_name)}</b> "
                f"({_escape_paragraph(report.user_diagnosis)})<br/>"
                + (
                    f"<b>Nota clínica:</b> {_escape_paragraph(notes_text)}"
                    if notes_text
                    else "Sin nota clínica registrada al cierre."
                ),
                styles["body"],
            ),
        ],
        [
            Paragraph("<b>Evaluación del motor SWI-Prolog</b>", styles["label"]),
            Paragraph(_escape_paragraph(prolog_global_text), styles["body"]),
        ],
        [
            Paragraph("<b>Referencia del expediente</b>", styles["label"]),
            Paragraph(
                _escape_paragraph(
                    f"{report.reference_diagnosis_name} ({report.reference_diagnosis})"
                    if report.reference_diagnosis
                    else "Sin diagnóstico de referencia registrado."
                ),
                styles["body"],
            ),
        ],
    ]
    diag_table = Table(diag_rows, colWidths=[165, usable_width - 165], splitByRow=1)
    diag_table.setStyle(
        TableStyle(
            [
                ("BOX", (0, 0), (-1, -1), 0.7, COLOR_BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                ("BACKGROUND", (0, 0), (0, -1), COLOR_BG_SOFT),
                ("PADDING", (0, 0), (-1, -1), 7),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(diag_table)
    story.append(Spacer(1, 8))

    # 4. Contradicciones detectadas
    story.append(Paragraph("2. Contradicciones detectadas en declaraciones", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))
    if not report.contradicciones:
        story.append(
            Paragraph(
                "No se detectaron contradicciones entre las declaraciones y los hallazgos clínicos registrados al cierre.",
                styles["body"],
            )
        )
    else:
        for item in report.contradicciones:
            story.append(
                _callout_box(
                    f"{item.id_1} vs {item.id_2} ({item.regla_id})",
                    [f"Tipo: {item.tipo} — {item.motivo}"],
                    styles,
                    width=usable_width,
                    bg_color=COLOR_BG_AMBER,
                    border_color=COLOR_AMBER,
                    accent_color=COLOR_AMBER,
                )
            )
            story.append(Spacer(1, 4))

    # 5. Tratamiento académico y seguridad farmacéutica
    story.append(Paragraph("3. Recomendación farmacéutica y seguridad (SWI-Prolog)", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))

    farmacia = report.farmacia
    if farmacia is None:
        story.append(
            Paragraph(
                "No se registró desglose farmacéutico detallado en este informe persistido.",
                styles["body"],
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
        story.append(
            Paragraph(
                f"<b>Estado farmacéutico:</b> {_escape_paragraph(pharm_status)} · "
                f"<b>Diagnóstico evaluado:</b> {_escape_paragraph(farmacia.diagnostico_evaluado_nombre)} "
                f"({_escape_paragraph(origin_label)})",
                styles["body"],
            )
        )
        story.append(Paragraph(_escape_paragraph(pharm_summary), styles["body"]))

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
                    _callout_box(
                        f"{med.nombre} ({med.medicamento_id})",
                        lines,
                        styles,
                        width=usable_width,
                        bg_color=COLOR_BG_TEAL,
                        border_color=COLOR_BORDER,
                        accent_color=COLOR_TEAL,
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
                    _callout_box(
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
                        border_color=COLOR_BORDER,
                        accent_color=COLOR_ACCENT,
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
                colWidths=[190, 90, 128, 120],
                repeatRows=1,
                splitByRow=1,
            )
            discard_table.setStyle(
                TableStyle(
                    [
                        ("BACKGROUND", (0, 0), (-1, 0), COLOR_PRIMARY),
                        ("BACKGROUND", (0, 1), (-1, -1), COLOR_BG_ROSE),
                        ("BOX", (0, 0), (-1, -1), 0.7, COLOR_BORDER),
                        ("INNERGRID", (0, 0), (-1, -1), 0.5, COLOR_BORDER),
                        ("PADDING", (0, 0), (-1, -1), 6),
                        ("VALIGN", (0, 0), (-1, -1), "TOP"),
                    ]
                )
            )
            story.append(discard_table)
            story.append(Spacer(1, 6))

    # 6. Explicación y desglose de hipótesis
    story.append(Paragraph("4. Explicación y desglose de hipótesis (SWI-Prolog)", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))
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
            prob_txt = PROBABILITY_LABELS.get(
                cand.nivel_probabilidad, cand.nivel_probabilidad
            )
            explanation_txt = (
                cand.explicacion
                or "Sin explicación detallada registrada para los hallazgos consultados."
            )
            lines = [
                f"Estado: {cand_status} · Probabilidad: {prob_txt} · Puntaje académico: {cand.puntaje_academico}",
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
            story.append(
                _callout_box(
                    f"{cand.nombre} ({cand.id})",
                    lines,
                    styles,
                    width=usable_width,
                    bg_color=COLOR_BG_SOFT,
                    border_color=COLOR_BORDER,
                    accent_color=accent,
                )
            )
            story.append(Spacer(1, 5))

    # 7. Reglas activadas globales
    story.append(Paragraph("5. Reglas lógicas activadas al cierre", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))
    if not report.activated_rules:
        story.append(
            Paragraph("No se activaron reglas específicas en esta sesión.", styles["body"])
        )
    else:
        story.append(
            Paragraph(_escape_paragraph(", ".join(report.activated_rules)), styles["mono"])
        )
        story.append(Spacer(1, 4))

    # 8. Bitácora cronológica congelada
    story.append(Paragraph("6. Bitácora cronológica congelada", styles["section"]))
    story.append(HRFlowable(width=usable_width, thickness=0.6, color=COLOR_BORDER, spaceAfter=6))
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
                    ("BOX", (0, 0), (-1, -1), 0.7, COLOR_BORDER),
                    ("INNERGRID", (0, 0), (-1, -1), 0.4, COLOR_BORDER),
                    ("PADDING", (0, 0), (-1, -1), 5),
                    ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ]
            )
        )
        story.append(log_table)

    doc.build(story, onFirstPage=_draw_chrome, onLaterPages=_draw_chrome)
    return buffer.getvalue()
