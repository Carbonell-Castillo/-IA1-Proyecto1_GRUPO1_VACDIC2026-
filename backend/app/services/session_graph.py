"""Construcción e inmutabilidad histórica del grafo clínico enfermedad-síntoma-medicamento."""

from typing import Any, Literal

from fastapi import HTTPException, status as http_status
from sqlalchemy.orm import Session as OrmSession

from app.models import Case, Session as SessionModel, SessionReport
from app.schemas.graph import GraphEdge, GraphMeta, GraphNode, SessionGraphResponse
from app.services.medication_catalog import load_medication_metadata_map
from app.services.prolog_engine import (
    ALLOWED_PREGNANCY_STATES,
    RevealedAntecedent,
    RevealedEvidence,
    prolog_engine,
)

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


def humanize_slug(raw_id: str, prefixes: tuple[str, ...]) -> str:
    """Genera una etiqueta neutra desde un identificador snake_case."""
    cleaned = raw_id.strip()
    for prefix in prefixes:
        if cleaned.startswith(prefix):
            cleaned = cleaned[len(prefix) :]
            break
    words = [part for part in cleaned.split("_") if part]
    if not words:
        return raw_id
    text = " ".join(words)
    return text[0].upper() + text[1:]


def _short_evidence_label(descripcion: str | None, fallback_id: str) -> str:
    cleaned = " ".join((descripcion or "").split()).strip()
    if not cleaned:
        return humanize_slug(fallback_id, ("ev_",))
    first_clause = cleaned.split(".")[0].strip() or cleaned
    if len(first_clause) <= 52:
        return first_clause
    return f"{first_clause[:49].rstrip()}..."


def _finalize_empty_reason(
    nodes: list[GraphNode],
    edges: list[GraphEdge],
    revealed_count: int,
) -> str | None:
    if nodes or edges:
        return None
    if revealed_count == 0:
        return (
            "Aún no hay hallazgos clínicos revelados en esta sesión; consulta síntomas, "
            "signos o pruebas para construir las relaciones en SWI-Prolog."
        )
    return (
        "Los hallazgos revelados hasta el momento aún no activan relaciones directas "
        "con las hipótesis o tratamientos evaluados."
    )


def build_prolog_session_graph(
    db: OrmSession,
    session_obj: SessionModel,
    case_obj: Case,
    *,
    revealed_ev_ids: set[str],
    revealed_for_prolog_evs: list[RevealedEvidence],
    revealed_for_prolog_ants: list[RevealedAntecedent],
    alergias_pos: list[str],
    cronicas_pos: list[str],
    meds_pos: list[str],
    status_override: Literal["open", "closed"] | None = None,
    alarmas_override: list[dict[str, str]] | None = None,
    diagnostico_objetivo_override: str | None = None,
    incluir_farmacia_override: bool | None = None,
    discard_info_override: dict[str, dict[str, str]] | None = None,
) -> SessionGraphResponse:
    """Consulta SWI-Prolog y construye la respuesta tipada del grafo para la sesión."""
    effective_status: Literal["open", "closed"] = status_override or (
        "closed" if session_obj.status == "closed" else "open"
    )
    sorted_candidates = sorted(case_obj.candidates, key=lambda cand: cand.id)
    candidate_ids = [cand.id for cand in sorted_candidates]
    candidate_by_id = {cand.id: cand for cand in sorted_candidates}
    evidence_by_id = {ev.id: ev for ev in case_obj.evidences}

    patient = case_obj.patient
    if patient is None:
        edad_anios = None
        peso_kg = None
        embarazo_val = "desconocido"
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

    if alarmas_override is not None:
        alarmas_activas = alarmas_override
    else:
        alarmas_eval = prolog_engine.evaluar_alarmas(
            case_id=case_obj.id,
            session_id=str(session_obj.id),
            evidencias_reveladas=revealed_for_prolog_evs,
        )
        alarmas_activas = alarmas_eval.get("alarmas") or []

    diagnostico_objetivo = diagnostico_objetivo_override
    incluir_farmacia = bool(incluir_farmacia_override)

    if incluir_farmacia_override is None:
        if effective_status == "closed":
            incluir_farmacia = True
            if diagnostico_objetivo is None and session_obj.report is not None:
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
    discard_info_by_med = discard_info_override or {}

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
            label = cand_row.nombre if cand_row is not None else humanize_slug(raw_id, ())
            metadata["estado_candidata"] = subtype
        else:
            meta_row = med_meta.get(raw_id, {})
            label = str(meta_row.get("nombre") or humanize_slug(raw_id, ("med_",)))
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

    return SessionGraphResponse(
        nodes=nodes,
        edges=edges,
        meta=GraphMeta(
            session_id=session_obj.id,
            case_id=case_obj.id,
            case_title=case_obj.titulo,
            status=effective_status,
            revealed_count=len(revealed_for_prolog_evs),
            includes_pharmacy=incluir_farmacia and node_counts["medicamento"] > 0,
            node_counts=node_counts,
            edge_count=len(edges),
            empty_reason=_finalize_empty_reason(
                nodes, edges, len(revealed_for_prolog_evs)
            ),
        ),
    )


def build_graph_from_saved_report(
    session_obj: SessionModel,
    report_obj: SessionReport,
) -> SessionGraphResponse:
    """Devuelve el grafo inmutable guardado al cierre (sin recalcular contra el catálogo vigente)."""
    snapshot: dict[str, Any] = report_obj.closure_snapshot or {}
    saved_graph = snapshot.get("grafo_clinico")
    if (
        isinstance(saved_graph, dict)
        and isinstance(saved_graph.get("nodes"), list)
        and isinstance(saved_graph.get("edges"), list)
        and isinstance(saved_graph.get("meta"), dict)
    ):
        return SessionGraphResponse.model_validate(saved_graph)

    return _reconstruct_legacy_graph_from_snapshot(session_obj, report_obj, snapshot)


def _reconstruct_legacy_graph_from_snapshot(
    session_obj: SessionModel,
    report_obj: SessionReport,
    snapshot: dict[str, Any],
) -> SessionGraphResponse:
    """Reconstruye el grafo exclusivamente desde el snapshot persistido para informes legados."""
    bitacora = snapshot.get("bitacora") if isinstance(snapshot.get("bitacora"), list) else []
    evaluaciones = (
        snapshot.get("evaluacion_prolog")
        if isinstance(snapshot.get("evaluacion_prolog"), list)
        else []
    )
    alarmas = snapshot.get("alarmas") if isinstance(snapshot.get("alarmas"), list) else []
    diag_prolog = (
        snapshot.get("diagnostico_prolog")
        if isinstance(snapshot.get("diagnostico_prolog"), dict)
        else {}
    )
    farmacia = snapshot.get("farmacia") if isinstance(snapshot.get("farmacia"), dict) else {}

    alarm_by_ev: dict[str, str] = {}
    for item in alarmas:
        if isinstance(item, dict) and item.get("evidencia_id"):
            alarm_by_ev[str(item["evidencia_id"])] = str(item.get("regla_id") or "alarma_clinica")

    nodes_by_id: dict[str, GraphNode] = {}
    revealed_evs_count = 0

    for entry in bitacora:
        if not isinstance(entry, dict):
            continue
        if entry.get("action_type") != "revelar_evidencia":
            continue
        raw_id = str(entry.get("target_id") or "").strip()
        if not raw_id:
            continue
        revealed_evs_count += 1
        stable_id = f"sintoma:{raw_id}"
        subtype = "alarma" if raw_id in alarm_by_ev else "revelado"
        nodes_by_id[stable_id] = GraphNode(
            id=stable_id,
            raw_id=raw_id,
            type="sintoma",
            subtype=subtype,
            label=_short_evidence_label(str(entry.get("resumen") or ""), raw_id),
            metadata={
                "estado_legible": NODE_SUBTYPE_LABELS.get(subtype, subtype),
                "categoria_evidencia": entry.get("categoria"),
                "es_alarma": raw_id in alarm_by_ev,
            },
        )

    probable_id = str(diag_prolog.get("diagnostico_probable") or report_obj.engine_diagnosis or "")
    for cand in evaluaciones:
        if not isinstance(cand, dict) or not cand.get("id"):
            continue
        cand_id = str(cand["id"])
        estado = str(cand.get("estado") or "evidencia_insuficiente")
        subtype = "probable" if cand_id == probable_id and estado == "compatible" else estado
        stable_id = f"enfermedad:{cand_id}"
        nodes_by_id[stable_id] = GraphNode(
            id=stable_id,
            raw_id=cand_id,
            type="enfermedad",
            subtype=subtype,
            label=str(cand.get("nombre") or humanize_slug(cand_id, ())),
            metadata={
                "estado_legible": NODE_SUBTYPE_LABELS.get(subtype, subtype),
                "estado_candidata": subtype,
            },
        )

    raw_edges: list[tuple[str, str, str, str]] = []
    for cand in evaluaciones:
        if not isinstance(cand, dict) or not cand.get("id"):
            continue
        cand_id = str(cand["id"])
        dst_id = f"enfermedad:{cand_id}"
        estado = str(cand.get("estado") or "")
        reglas = [str(r) for r in (cand.get("reglas_activadas") or []) if r]
        default_rule = reglas[0] if reglas else f"estado_{estado or 'evaluada'}"
        rel_type = "descarta_diagnostico" if estado == "descartada" else "apoya_diagnostico"
        for ev_id in cand.get("evidencias_soporte") or []:
            src_id = f"sintoma:{ev_id}"
            if src_id in nodes_by_id and dst_id in nodes_by_id:
                raw_edges.append((src_id, dst_id, rel_type, default_rule))

    for ev_id, rule_id in alarm_by_ev.items():
        src_id = f"sintoma:{ev_id}"
        target_disease_id = f"enfermedad:{probable_id}" if probable_id else ""
        if src_id in nodes_by_id and target_disease_id in nodes_by_id:
            raw_edges.append((src_id, target_disease_id, "alarma_clinica", rule_id))

    diag_eval = str(farmacia.get("diagnostico_evaluado") or report_obj.engine_diagnosis or "")
    diag_eval_node = f"enfermedad:{diag_eval}"

    recomendados = farmacia.get("recomendados") or report_obj.recommended_treatments or []
    descartados = farmacia.get("descartados") or report_obj.discarded_medications or []
    alternativas = farmacia.get("alternativas") or []

    def _register_med(med_id: str, subtype: str, item: dict[str, Any]) -> str:
        stable_id = f"medicamento:{med_id}"
        if stable_id not in nodes_by_id:
            nodes_by_id[stable_id] = GraphNode(
                id=stable_id,
                raw_id=med_id,
                type="medicamento",
                subtype=subtype,
                label=str(item.get("nombre") or humanize_slug(med_id, ("med_",))),
                metadata={
                    "estado_legible": NODE_SUBTYPE_LABELS.get(subtype, subtype),
                    "rol_farmacia": subtype,
                    "principio_activo": item.get("principio_activo"),
                    "via": item.get("via"),
                    "presentacion": item.get("presentacion"),
                },
            )
        return stable_id

    for item in recomendados:
        if not isinstance(item, dict) or not item.get("medicamento_id"):
            continue
        med_id = str(item["medicamento_id"])
        med_node = _register_med(med_id, "recomendado", item)
        if diag_eval_node in nodes_by_id:
            raw_edges.append(
                (diag_eval_node, med_node, "tratamiento_recomendado", str(item.get("regla_id") or "r_farm_rec_segura"))
            )

    for item in descartados:
        if not isinstance(item, dict) or not item.get("medicamento_id"):
            continue
        med_id = str(item["medicamento_id"])
        if med_id == "referencia_medica":
            continue
        med_node = _register_med(med_id, "descartado", item)
        nodes_by_id[med_node].metadata["descarte_categoria"] = item.get("categoria")
        nodes_by_id[med_node].metadata["descarte_dato"] = item.get("dato_paciente")
        if diag_eval_node in nodes_by_id:
            raw_edges.append(
                (diag_eval_node, med_node, "tratamiento_descartado", str(item.get("regla_id") or "r_farm_desc"))
            )

    for item in alternativas:
        if not isinstance(item, dict) or not item.get("medicamento_id"):
            continue
        med_id = str(item["medicamento_id"])
        med_node = _register_med(med_id, "alternativa", item)
        rule_id = str(item.get("regla_id") or "r_farm_alt")
        if diag_eval_node in nodes_by_id:
            raw_edges.append((diag_eval_node, med_node, "alternativa_terapeutica", rule_id))
        reemplaza_a = item.get("reemplaza_a")
        if isinstance(reemplaza_a, str) and f"medicamento:{reemplaza_a}" in nodes_by_id:
            raw_edges.append((med_node, f"medicamento:{reemplaza_a}", "alternativa_terapeutica", rule_id))

    referenced_ids = {src for src, _, _, _ in raw_edges} | {dst for _, dst, _, _ in raw_edges}
    nodes = [node for node_id, node in nodes_by_id.items() if node_id in referenced_ids]
    node_id_set = {node.id for node in nodes}

    edges: list[GraphEdge] = []
    seen_edges: set[tuple[str, str, str, str]] = set()
    for idx, (src, dst, rel_type, rule_id) in enumerate(raw_edges, start=1):
        if src not in node_id_set or dst not in node_id_set:
            continue
        key = (src, dst, rel_type, rule_id)
        if key in seen_edges:
            continue
        seen_edges.add(key)
        src_raw = nodes_by_id[src].raw_id
        dst_raw = nodes_by_id[dst].raw_id
        edges.append(
            GraphEdge(
                id=f"edge:{idx}:{src_raw}:{rel_type}:{dst_raw}:{rule_id}",
                source=src,
                target=dst,
                relation_type=rel_type,
                relation_label=RELATION_LABELS.get(rel_type, rel_type),
                rule_id=rule_id,
            )
        )

    node_counts = {"enfermedad": 0, "sintoma": 0, "medicamento": 0}
    for node in nodes:
        if node.type in node_counts:
            node_counts[node.type] += 1

    return SessionGraphResponse(
        nodes=nodes,
        edges=edges,
        meta=GraphMeta(
            session_id=session_obj.id,
            case_id=session_obj.case_id,
            case_title=str(snapshot.get("case_title") or session_obj.case_id),
            status="closed",
            revealed_count=revealed_evs_count,
            includes_pharmacy=node_counts["medicamento"] > 0,
            node_counts=node_counts,
            edge_count=len(edges),
            empty_reason=_finalize_empty_reason(nodes, edges, revealed_evs_count),
        ),
    )
