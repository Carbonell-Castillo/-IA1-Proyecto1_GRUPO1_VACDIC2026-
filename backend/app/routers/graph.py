"""Router dedicado para exponer el grafo clínico derivado de SWI-Prolog por sesión."""

from typing import Any
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status as http_status
from sqlalchemy.orm import Session as OrmSession

from app.db import get_db
from app.routers.sessions import (
    _extract_positive_patient_atoms,
    _extract_revealed_context,
    _humanize_slug,
    _load_session_with_case,
)
from app.schemas.graph import GraphEdge, GraphMeta, GraphNode, SessionGraphResponse
from app.services.medication_catalog import load_medication_metadata_map
from app.services.prolog_engine import ALLOWED_PREGNANCY_STATES, prolog_engine

router = APIRouter(prefix="/sessions", tags=["sessions-graph"])

RELATION_LABELS: dict[str, str] = {
    "apoya_diagnostico": "Apoya diagnóstico",
    "descarta_diagnostico": "Descarta diagnóstico",
    "alarma_clinica": "Alarma clínica",
    "tratamiento_recomendado": "Recomendado",
    "tratamiento_descartado": "Descartado por seguridad",
    "alternativa_terapeutica": "Alternativa segura",
    "indicado_para": "Indicado para",
}

NODE_SUBTYPE_LABELS: dict[str, str] = {
    "revelado": "Hallazgo revelado",
    "alarma": "Signo de alarma",
    "probable": "Diagnóstico probable",
    "compatible": "Hipótesis compatible",
    "descartada": "Hipótesis descartada",
    "evidencia_insuficiente": "Evidencia insuficiente",
    "recomendado": "Opción segura recomendada",
    "alternativa": "Alternativa terapéutica segura",
    "descartado": "Descartado por seguridad",
}


def _short_evidence_label(descripcion: str | None, fallback_id: str) -> str:
    cleaned = " ".join((descripcion or "").split()).strip()
    if not cleaned:
        return _humanize_slug(fallback_id, ("ev_",))
    first_clause = cleaned.split(".")[0].strip() or cleaned
    if len(first_clause) <= 52:
        return first_clause
    return f"{first_clause[:49].rstrip()}..."


@router.get("/{session_id}/graph", response_model=SessionGraphResponse)
def get_session_graph(
    session_id: UUID,
    db: OrmSession = Depends(get_db),
) -> SessionGraphResponse:
    """Construye el grafo enfermedad-síntoma-medicamento desde SWI-Prolog para la sesión."""
    db.expire_all()
    session_obj, case_obj = _load_session_with_case(db, session_id)

    ordered_actions = sorted(
        session_obj.actions,
        key=lambda act: (act.sequence_order, act.created_at),
    )
    (
        revealed_ev_ids,
        _revealed_ant_ids,
        _revealed_dec_ids,
        revealed_for_prolog_evs,
        revealed_for_prolog_ants,
        _revealed_for_prolog_decs,
    ) = _extract_revealed_context(case_obj, ordered_actions)

    sorted_candidates = sorted(case_obj.candidates, key=lambda cand: cand.id)
    candidate_ids = [cand.id for cand in sorted_candidates]
    candidate_by_id = {cand.id: cand for cand in sorted_candidates}
    evidence_by_id = {ev.id: ev for ev in case_obj.evidences}

    patient = case_obj.patient
    if patient is None:
        edad_anios = None
        peso_kg = None
        embarazo_val = "desconocido"
        alergias_pos: list[str] = []
        cronicas_pos: list[str] = []
        meds_pos: list[str] = []
    else:
        edad_anios = (
            patient.edad_anios
            if patient.edad_anios is not None and float(patient.edad_anios) >= 0
            else None
        )
        peso_kg = (
            patient.peso_kg
            if patient.peso_kg is not None and float(patient.peso_kg) > 0
            else None
        )
        embarazo_val = (
            patient.embarazo
            if patient.embarazo in ALLOWED_PREGNANCY_STATES
            else "desconocido"
        )
        alergias_pos = _extract_positive_patient_atoms(patient.alergias)
        cronicas_pos = _extract_positive_patient_atoms(patient.enfermedades_cronicas)
        meds_pos = _extract_positive_patient_atoms(patient.medicamentos_actuales)

    alarmas_eval = prolog_engine.evaluar_alarmas(
        case_id=case_obj.id,
        session_id=str(session_obj.id),
        evidencias_reveladas=revealed_for_prolog_evs,
    )
    alarmas_activas = alarmas_eval.get("alarmas") or []

    diagnostico_objetivo: str | None = None
    incluir_farmacia = False

    if session_obj.status == "closed":
        incluir_farmacia = True
        snapshot = (session_obj.report.closure_snapshot or {}) if session_obj.report else {}
        farmacia_snapshot = snapshot.get("farmacia") if isinstance(snapshot, dict) else None
        if isinstance(farmacia_snapshot, dict) and isinstance(
            farmacia_snapshot.get("diagnostico_evaluado"), str
        ):
            diagnostico_objetivo = farmacia_snapshot["diagnostico_evaluado"]
        elif session_obj.report is not None:
            diagnostico_objetivo = session_obj.report.engine_diagnosis
    elif revealed_for_prolog_evs:
        diag_live = prolog_engine.evaluar_diagnostico(
            case_id=case_obj.id,
            session_id=str(session_obj.id),
            evidencias_reveladas=revealed_for_prolog_evs,
            antecedentes_revelados=revealed_for_prolog_ants,
        )
        if (
            diag_live.get("estado_diagnostico") == "confirmado_probable"
            and diag_live.get("diagnostico_probable") not in (None, "ninguno")
        ):
            incluir_farmacia = True
            diagnostico_objetivo = str(diag_live["diagnostico_probable"])

    prolog_graph = prolog_engine.obtener_grafo_sesion(
        case_id=case_obj.id,
        evidencias_reveladas=revealed_for_prolog_evs,
        antecedentes_revelados=revealed_for_prolog_ants,
        candidatas=candidate_ids,
        edad_anios=edad_anios,
        peso_kg=peso_kg,
        embarazo=embarazo_val,
        alergias_positivas=alergias_pos,
        cronicas_positivas=cronicas_pos,
        medicamentos_actuales=meds_pos,
        alarmas_activas=alarmas_activas,
        diagnostico_objetivo=diagnostico_objetivo,
        incluir_farmacia=incluir_farmacia,
    )

    med_meta = load_medication_metadata_map(db) if incluir_farmacia else {}

    discard_info_by_med: dict[str, dict[str, str]] = {}
    if session_obj.status == "closed" and session_obj.report is not None:
        snapshot = session_obj.report.closure_snapshot or {}
        farm_snap = snapshot.get("farmacia") if isinstance(snapshot, dict) else None
        if isinstance(farm_snap, dict):
            for desc_item in farm_snap.get("descartados") or []:
                if isinstance(desc_item, dict) and desc_item.get("medicamento_id"):
                    discard_info_by_med[str(desc_item["medicamento_id"])] = {
                        "categoria": str(desc_item.get("categoria") or ""),
                        "dato_paciente": str(desc_item.get("dato_paciente") or ""),
                    }

    nodes: list[GraphNode] = []
    node_id_by_raw: dict[str, str] = {}
    node_counts: dict[str, int] = {"enfermedad": 0, "sintoma": 0, "medicamento": 0}

    for raw_node in prolog_graph["nodes"]:
        raw_id = raw_node["raw_id"]
        node_type = raw_node["type"]
        subtype = raw_node["subtype"]

        if node_type == "sintoma" and raw_id not in revealed_ev_ids:
            continue

        stable_id = f"{node_type}:{raw_id}"
        metadata: dict[str, Any] = {
            "estado_legible": NODE_SUBTYPE_LABELS.get(subtype, subtype),
        }

        if node_type == "sintoma":
            ev_row = evidence_by_id.get(raw_id)
            label = _short_evidence_label(ev_row.descripcion if ev_row else None, raw_id)
            if ev_row is not None:
                metadata.update(
                    {
                        "categoria_evidencia": ev_row.tipo,
                        "descripcion": ev_row.descripcion,
                        "resultado": ev_row.resultado,
                        "es_alarma": ev_row.es_alarma,
                        "dia_inicio": ev_row.dia_inicio,
                    }
                )
        elif node_type == "enfermedad":
            cand_row = candidate_by_id.get(raw_id)
            label = cand_row.nombre if cand_row is not None else _humanize_slug(raw_id, ())
            metadata["estado_candidata"] = subtype
        else:
            meta_row = med_meta.get(raw_id, {})
            label = str(meta_row.get("nombre") or _humanize_slug(raw_id, ("med_",)))
            metadata.update(
                {
                    "rol_farmacia": subtype,
                    "principio_activo": meta_row.get("principio_activo"),
                    "via": meta_row.get("via"),
                    "presentacion": meta_row.get("presentacion"),
                }
            )
            if raw_id in discard_info_by_med:
                metadata["descarte_categoria"] = discard_info_by_med[raw_id]["categoria"]
                metadata["descarte_dato"] = discard_info_by_med[raw_id]["dato_paciente"]

        nodes.append(
            GraphNode(
                id=stable_id,
                raw_id=raw_id,
                type=node_type,  # type: ignore[arg-type]
                subtype=subtype,
                label=label,
                metadata=metadata,
            )
        )
        node_id_by_raw[raw_id] = stable_id
        if node_type in node_counts:
            node_counts[node_type] += 1

    node_id_set = {node.id for node in nodes}
    edges: list[GraphEdge] = []
    seen_edge_keys: set[tuple[str, str, str, str]] = set()

    for idx, raw_edge in enumerate(prolog_graph["edges"], start=1):
        src_id = node_id_by_raw.get(raw_edge["source_raw_id"])
        dst_id = node_id_by_raw.get(raw_edge["target_raw_id"])
        if src_id is None or dst_id is None:
            continue
        if src_id not in node_id_set or dst_id not in node_id_set:
            raise HTTPException(
                status_code=http_status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Inconsistencia referencial detectada al construir el grafo clínico.",
            )
        rel_type = raw_edge["relation_type"]
        rule_id = raw_edge["rule_id"]
        dedup_key = (src_id, dst_id, rel_type, rule_id)
        if dedup_key in seen_edge_keys:
            continue
        seen_edge_keys.add(dedup_key)
        edges.append(
            GraphEdge(
                id=f"edge:{idx}:{raw_edge['source_raw_id']}:{rel_type}:{raw_edge['target_raw_id']}:{rule_id}",
                source=src_id,
                target=dst_id,
                relation_type=rel_type,
                relation_label=RELATION_LABELS.get(rel_type, rel_type),
                rule_id=rule_id,
            )
        )

    empty_reason: str | None = None
    if not nodes and not edges:
        if not revealed_for_prolog_evs:
            empty_reason = (
                "Aún no hay hallazgos clínicos revelados en esta sesión; consulta síntomas, "
                "signos o pruebas para construir las relaciones en SWI-Prolog."
            )
        else:
            empty_reason = (
                "Los hallazgos revelados hasta el momento aún no activan relaciones directas "
                "con las hipótesis o tratamientos evaluados."
            )

    return SessionGraphResponse(
        nodes=nodes,
        edges=edges,
        meta=GraphMeta(
            session_id=session_obj.id,
            case_id=case_obj.id,
            case_title=case_obj.titulo,
            status=session_obj.status,  # type: ignore[arg-type]
            revealed_count=len(revealed_for_prolog_evs),
            includes_pharmacy=incluir_farmacia and node_counts["medicamento"] > 0,
            node_counts=node_counts,
            edge_count=len(edges),
            empty_reason=empty_reason,
        ),
    )
