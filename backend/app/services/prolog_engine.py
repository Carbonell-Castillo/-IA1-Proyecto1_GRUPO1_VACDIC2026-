"""Adaptador thread-safe para SWI-Prolog mediante PySwip."""

from collections.abc import Iterator, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from decimal import Decimal
import math
from pathlib import Path
import re
import threading
from typing import Any

from pyswip import Prolog
from sqlalchemy.orm import Session

from app.services.prolog_facts import (
    DYNAMIC_PREDICATES,
    collect_dynamic_clauses_from_db,
    prolog_quote,
)

SAFE_ATOM_PATTERN = re.compile(r"^[a-z][a-z0-9_]*$")
ALLOWED_EVIDENCE_VALUES = frozenset(
    {"positivo", "negativo", "inconcluso", "desconocido", "no_aplica"}
)
ALLOWED_ANTECEDENT_VALUES = frozenset(
    {"positivo", "negativo", "desconocido", "no_aplica"}
)
ALLOWED_STATEMENT_SOURCES = frozenset({"paciente", "familiar"})
ALLOWED_STATEMENT_VALUES = frozenset(
    {"positivo", "negativo", "desconocido", "no_aplica"}
)
ALLOWED_PREGNANCY_STATES = frozenset(
    {"positivo", "negativo", "no_aplica", "desconocido"}
)
STATEMENT_MOMENT_DAY_PATTERN = re.compile(r"\bd[ií]a[\s_-]*([0-9]+)\b", re.IGNORECASE)
DEFAULT_CONTRACT_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "contrato.pl"
)
DEFAULT_COMPATIBILITY_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "compatibilidad.pl"
)
DEFAULT_CONTRADICTIONS_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "contradicciones.pl"
)
DEFAULT_EXPLANATION_HINTS_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "explicacion_pistas.pl"
)
DEFAULT_PHARMACY_CATALOG_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "catalogo_farmacia.pl"
)
DEFAULT_PHARMACY_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "farmacia.pl"
)
DEFAULT_ALARMS_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "alarmas.pl"
)
DEFAULT_DIAGNOSIS_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "diagnostico.pl"
)
DEFAULT_GRAPH_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "grafo.pl"
)
DEFAULT_DOSE_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "dosis.pl"
)


def validate_safe_atom(value: str, field_name: str) -> str:
    """Valida que un identificador cumpla el patrón seguro ^[a-z][a-z0-9_]*$."""
    if not isinstance(value, str) or not SAFE_ATOM_PATTERN.fullmatch(value):
        raise ValueError(
            f"Identificador inválido en '{field_name}': debe cumplir ^[a-z][a-z0-9_]*$"
        )
    return value


def normalize_session_atom(session_id: str) -> str:
    """Convierte un ID o UUID de sesión en un átomo Prolog seguro."""
    if not isinstance(session_id, str) or not session_id.strip():
        raise ValueError("Identificador inválido en 'session_id': cadena vacía")
    cleaned = session_id.strip().lower().replace("-", "_")
    if not cleaned[0].isalpha():
        cleaned = f"ses_{cleaned}"
    return validate_safe_atom(cleaned, "session_id")


def _statement_day(value: int | str | None) -> int | None:
    """Extrae un día explícito; null o texto ambiguo no se convierte en fecha."""
    if type(value) is int:
        return value if value >= 1 else None
    if not isinstance(value, str):
        return None

    text = value.strip()
    if re.fullmatch(r"[0-9]+", text):
        day = int(text)
        return day if day >= 1 else None

    days = {int(match.group(1)) for match in STATEMENT_MOMENT_DAY_PATTERN.finditer(text)}
    if len(days) != 1:
        return None
    day = next(iter(days))
    return day if day >= 1 else None


def _format_candidate_explanation(
    estado: str,
    criterios_cumplidos: list[str],
    evidencias_soporte: list[str],
    reglas_activadas: list[str],
    motivo: str,
    revealed_id_set: set[str],
) -> str:
    """Construye una explicación segura sin nombrar ningún hallazgo aún no revelado."""
    reglas_txt = ", ".join(reglas_activadas) if reglas_activadas else "sin regla activada"
    if estado == "descartada":
        return (
            f"Descartada en SWI-Prolog por criterio de exclusión ({motivo}) "
            f"mediante la regla {reglas_txt}."
        )
    if estado == "compatible":
        cumplidos_txt = ", ".join(criterios_cumplidos) if criterios_cumplidos else "criterios mínimos"
        soporte_txt = ", ".join(evidencias_soporte) if evidencias_soporte else cumplidos_txt
        return (
            f"Compatible en SWI-Prolog: criterios cumplidos ({cumplidos_txt}) "
            f"respaldados por ({soporte_txt}) bajo regla(s) {reglas_txt}."
        )

    cumplidos_revelados = [c for c in criterios_cumplidos if c in revealed_id_set]
    if cumplidos_revelados:
        return (
            "Evidencia insuficiente en SWI-Prolog: hallazgos revelados compatibles hasta ahora "
            f"({', '.join(cumplidos_revelados)}); aún se requieren hallazgos clínicos adicionales del expediente."
        )
    return (
        "Evidencia insuficiente en SWI-Prolog: aún faltan hallazgos clínicos "
        "por recabar en el expediente para evaluar esta hipótesis."
    )


@dataclass(frozen=True)
class RevealedEvidence:
    """Par evidencia-valor validado para enviarse al motor Prolog."""

    id: str
    valor: str
    dia_inicio: int | None = None


@dataclass(frozen=True)
class RevealedAntecedent:
    """Par antecedente-valor validado para enviarse al motor Prolog."""

    id: str
    valor: str


@dataclass(frozen=True)
class RevealedStatement:
    """Declaración revelada validada para enviarse al motor Prolog."""

    id: str
    fuente: str
    momento_temporal: int | str | None
    ref_concepto: str
    valor_declarado: str


def _evidence_terms(
    evidencias_reveladas: Sequence[
        tuple[str, str] | tuple[str, str, int | None] | RevealedEvidence
    ],
) -> list[str]:
    """Convierte evidencias reveladas en términos ev/2 o ev/3 validados."""
    ev_terms: list[str] = []
    for idx, item in enumerate(evidencias_reveladas):
        if isinstance(item, RevealedEvidence):
            ev_id, valor, dia = item.id, item.valor, item.dia_inicio
        elif isinstance(item, tuple) and len(item) == 2:
            ev_id, valor = item
            dia = None
        elif isinstance(item, tuple) and len(item) == 3:
            ev_id, valor, dia = item
        else:
            raise ValueError(f"Elemento de evidencia inválido en índice {idx}")
        safe_ev = validate_safe_atom(ev_id, f"evidencias_reveladas[{idx}].id")
        safe_valor = validate_safe_atom(valor, f"evidencias_reveladas[{idx}].valor")
        if safe_valor not in ALLOWED_EVIDENCE_VALUES:
            raise ValueError(
                f"Valor de evidencia no permitido en índice {idx}: {safe_valor}"
            )
        if dia is None:
            ev_terms.append(f"ev({safe_ev}, {safe_valor})")
        elif type(dia) is int and dia >= 0:
            ev_terms.append(f"ev({safe_ev}, {safe_valor}, {dia})")
        else:
            raise ValueError(f"Día de evidencia inválido en índice {idx}")
    return ev_terms


def _build_ev2_and_ant2_terms(
    evidencias_reveladas: Sequence[
        tuple[str, str] | tuple[str, str, int | None] | RevealedEvidence
    ],
    antecedentes_revelados: Sequence[tuple[str, str] | RevealedAntecedent],
) -> tuple[list[str], list[str], set[str]]:
    """Valida y formatea evidencias ev/2 y antecedentes ant/2 junto con los IDs revelados."""
    ev_terms: list[str] = []
    revealed_id_set: set[str] = set()
    for idx, item in enumerate(evidencias_reveladas):
        if isinstance(item, RevealedEvidence):
            ev_id, valor = item.id, item.valor
        elif isinstance(item, tuple) and len(item) in (2, 3):
            ev_id, valor = item[0], item[1]
        else:
            raise ValueError(f"Elemento de evidencia inválido en índice {idx}")
        safe_ev = validate_safe_atom(ev_id, f"evidencias_reveladas[{idx}].id")
        safe_val = validate_safe_atom(valor, f"evidencias_reveladas[{idx}].valor")
        if safe_val not in ALLOWED_EVIDENCE_VALUES:
            raise ValueError(
                f"Valor de evidencia no permitido en índice {idx}: {safe_val}"
            )
        ev_terms.append(f"ev({safe_ev}, {safe_val})")
        revealed_id_set.add(safe_ev)

    ant_terms: list[str] = []
    for idx, item in enumerate(antecedentes_revelados):
        if isinstance(item, RevealedAntecedent):
            ant_id, valor = item.id, item.valor
        elif isinstance(item, tuple) and len(item) == 2:
            ant_id, valor = item
        else:
            raise ValueError(f"Elemento de antecedente inválido en índice {idx}")
        safe_ant = validate_safe_atom(ant_id, f"antecedentes_revelados[{idx}].id")
        safe_val = validate_safe_atom(valor, f"antecedentes_revelados[{idx}].valor")
        if safe_val not in ALLOWED_ANTECEDENT_VALUES:
            raise ValueError(
                f"Valor de antecedente no permitido en índice {idx}: {safe_val}"
            )
        ant_terms.append(f"ant({safe_ant}, {safe_val})")
        revealed_id_set.add(safe_ant)

    return ev_terms, ant_terms, revealed_id_set


class PrologEngine:
    """Envoltorio singleton con exclusión mutua para consultas SWI-Prolog."""

    def __init__(
        self,
        contract_path: Path | None = None,
        compatibility_path: Path | None = None,
        contradictions_path: Path | None = None,
        explanation_hints_path: Path | None = None,
        pharmacy_catalog_path: Path | None = None,
        pharmacy_path: Path | None = None,
        alarms_path: Path | None = None,
        diagnosis_path: Path | None = None,
        graph_path: Path | None = None,
        dose_path: Path | None = None,
    ) -> None:
        self._lock = threading.Lock()
        self._sync_lock = threading.RLock()
        self._contract_path = (contract_path or DEFAULT_CONTRACT_PATH).resolve()
        self._compatibility_path = (
            compatibility_path or DEFAULT_COMPATIBILITY_PATH
        ).resolve()
        self._contradictions_path = (
            contradictions_path or DEFAULT_CONTRADICTIONS_PATH
        ).resolve()
        self._explanation_hints_path = (
            explanation_hints_path or DEFAULT_EXPLANATION_HINTS_PATH
        ).resolve()
        self._pharmacy_catalog_path = (
            pharmacy_catalog_path or DEFAULT_PHARMACY_CATALOG_PATH
        ).resolve()
        self._pharmacy_path = (pharmacy_path or DEFAULT_PHARMACY_PATH).resolve()
        self._alarms_path = (alarms_path or DEFAULT_ALARMS_PATH).resolve()
        self._diagnosis_path = (diagnosis_path or DEFAULT_DIAGNOSIS_PATH).resolve()
        self._graph_path = (graph_path or DEFAULT_GRAPH_PATH).resolve()
        self._dose_path = (dose_path or DEFAULT_DOSE_PATH).resolve()
        self._prolog = Prolog()
        self._loaded = False
        self._dynamic_declared = False
        self._last_good_clauses: list[str] = []

    def _ensure_loaded_locked(self) -> None:
        """Carga una sola vez los módulos del contrato bajo self._lock."""
        if self._loaded:
            return
        if not self._contract_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._contract_path}"
            )
        if not self._compatibility_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._compatibility_path}"
            )
        if not self._contradictions_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._contradictions_path}"
            )
        if not self._explanation_hints_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._explanation_hints_path}"
            )
        if not self._pharmacy_catalog_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._pharmacy_catalog_path}"
            )
        if not self._pharmacy_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._pharmacy_path}"
            )
        if not self._alarms_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._alarms_path}"
            )
        if not self._diagnosis_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._diagnosis_path}"
            )
        if not self._graph_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._graph_path}"
            )
        if not self._dose_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._dose_path}"
            )
        self._prolog.consult(self._contract_path.as_posix())
        self._prolog.consult(self._compatibility_path.as_posix())
        self._prolog.consult(self._contradictions_path.as_posix())
        self._prolog.consult(self._explanation_hints_path.as_posix())
        self._prolog.consult(self._pharmacy_catalog_path.as_posix())
        self._prolog.consult(self._pharmacy_path.as_posix())
        self._prolog.consult(self._alarms_path.as_posix())
        self._prolog.consult(self._diagnosis_path.as_posix())
        self._prolog.consult(self._graph_path.as_posix())
        self._prolog.consult(self._dose_path.as_posix())
        self._loaded = True

    def _ensure_dynamic_declared_locked(self) -> None:
        """Declara predicados dinámicos db_* en user (debe llamarse bajo self._lock)."""
        if self._dynamic_declared:
            return
        for pred, arity in DYNAMIC_PREDICATES:
            list(self._prolog.query(f"dynamic({pred}/{arity})"))
        self._dynamic_declared = True

    def _prevalidate_clauses_locked(self, clauses: Sequence[str]) -> None:
        """Valida sintaxis Prolog de todas las cláusulas antes de mutar hechos."""
        for clause in clauses:
            quoted_clause = prolog_quote(clause)
            list(
                self._prolog.query(
                    f"read_term_from_atom({quoted_clause}, _Term, [])"
                )
            )

    def _retract_dynamic_facts_locked(self) -> None:
        """Elimina todos los hechos de los predicados dinámicos db_*."""
        for pred, arity in DYNAMIC_PREDICATES:
            list(
                self._prolog.query(
                    f"functor(Term, {pred}, {arity}), retractall(Term)"
                )
            )

    def _assert_clauses_locked(self, clauses: Sequence[str]) -> None:
        """Inserta una secuencia de cláusulas ya normalizadas en SWI-Prolog."""
        for clause in clauses:
            list(self._prolog.query(f"assertz(({clause}))"))

    def ping(self) -> str:
        """Ejecuta ping_motor(-Estado) y devuelve el átomo de respuesta."""
        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query("ping_motor(Estado)"))
        if not results:
            raise RuntimeError("ping_motor/1 no devolvió resultados")
        return str(results[0]["Estado"])

    @contextmanager
    def sync_guard(self) -> Iterator[None]:
        """Serializa secciones críticas de escritura DB + publicación en SWI-Prolog."""
        with self._sync_lock:
            yield

    def validate_dynamic_clauses(self, fact_clauses: Sequence[str]) -> int:
        """Valida sintácticamente cláusulas db_* sin alterar los hechos activos en Prolog."""
        cleaned_clauses = [
            raw.strip().rstrip(".")
            for raw in fact_clauses
            if raw and raw.strip().rstrip(".")
        ]
        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            self._prevalidate_clauses_locked(cleaned_clauses)
        return len(cleaned_clauses)

    def validate_facts_from_db(self, db: Session, only_active: bool = True) -> int:
        """Valida hechos generados desde la sesión DB actual sin publicarlos todavía."""
        clauses = collect_dynamic_clauses_from_db(db, only_active=only_active)
        return self.validate_dynamic_clauses(clauses)

    def load_dynamic_facts(self, fact_clauses: Sequence[str]) -> int:
        """Recarga atómicamente los hechos dinámicos db_* con rollback ante fallos."""
        cleaned_clauses = [
            raw.strip().rstrip(".")
            for raw in fact_clauses
            if raw and raw.strip().rstrip(".")
        ]

        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            self._prevalidate_clauses_locked(cleaned_clauses)

            previous_clauses = list(self._last_good_clauses)
            try:
                self._retract_dynamic_facts_locked()
                self._assert_clauses_locked(cleaned_clauses)
            except Exception:
                self._retract_dynamic_facts_locked()
                self._assert_clauses_locked(previous_clauses)
                raise

            self._last_good_clauses = cleaned_clauses
            return len(cleaned_clauses)

    def sync_facts_from_db(self, db: Session, only_active: bool = True) -> int:
        """Genera y recarga en SWI-Prolog los hechos vigentes desde PostgreSQL."""
        with self._sync_lock:
            clauses = collect_dynamic_clauses_from_db(db, only_active=only_active)
            return self.load_dynamic_facts(clauses)

    def list_loaded_cases(self) -> list[dict[str, str]]:
        """Consulta los casos dinámicos cargados actualmente en SWI-Prolog."""
        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            rows = list(
                self._prolog.query(
                    "db_caso(CasoId, Titulo, Motivo, Dificultad)"
                )
            )
        return [
            {
                "caso_id": str(row["CasoId"]),
                "titulo": str(row["Titulo"]),
                "motivo": str(row["Motivo"]),
                "dificultad": str(row["Dificultad"]),
            }
            for row in sorted(rows, key=lambda r: str(r["CasoId"]))
        ]

    def get_loaded_case_summary(self, case_id: str) -> dict[str, Any] | None:
        """Obtiene desde SWI-Prolog el resumen de hechos cargados para un caso."""
        safe_case = validate_safe_atom(case_id, "case_id")
        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            cases = list(
                self._prolog.query(
                    f"db_caso({safe_case}, Titulo, Motivo, Dificultad)"
                )
            )
            if not cases:
                return None
            patients = list(
                self._prolog.query(
                    f"db_paciente({safe_case}, PacId, Edad, Peso, Sexo, Embarazo, _)"
                )
            )
            candidates = list(
                self._prolog.query(
                    f"db_candidata({safe_case}, CandId, Complicaciones)"
                )
            )
            evidences = list(
                self._prolog.query(
                    f"db_evidencia({safe_case}, EvId, Tipo, Resultado, _, _, _, Orden, Alarma)"
                )
            )
            risk_factors = list(
                self._prolog.query(
                    f"db_antecedente({safe_case}, AntId, Categoria, Valor, _)"
                )
            )
            statements = list(
                self._prolog.query(
                    f"db_declaracion({safe_case}, DecId, Fuente, _, RefConcepto, Valor, _)"
                )
            )

        case_row = cases[0]
        return {
            "caso_id": safe_case,
            "titulo": str(case_row["Titulo"]),
            "motivo": str(case_row["Motivo"]),
            "dificultad": str(case_row["Dificultad"]),
            "paciente_count": len(patients),
            "candidatas": [str(row["CandId"]) for row in candidates],
            "evidencias": [
                {
                    "id": str(row["EvId"]),
                    "tipo": str(row["Tipo"]),
                    "resultado": str(row["Resultado"]),
                    "orden_temporal": int(row["Orden"]),
                    "es_alarma": str(row["Alarma"]) == "true",
                }
                for row in evidences
            ],
            "antecedentes_count": len(risk_factors),
            "declaraciones_count": len(statements),
        }

    def list_loaded_knowledge_base(self) -> list[dict[str, Any]]:
        """Proyecta los hechos db_* activos que están cargados en SWI-Prolog.

        La proyección devuelve identificadores y categorías. Omite valores clínicos,
        texto de declaraciones, resultados de pruebas y datos demográficos.
        """
        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            cases = list(
                self._prolog.query(
                    "db_caso(CasoId, Titulo, _Motivo, Dificultad)"
                )
            )
            result: list[dict[str, Any]] = []
            for case_row in sorted(cases, key=lambda row: str(row["CasoId"])):
                case_id = validate_safe_atom(str(case_row["CasoId"]), "case_id")
                patients = list(
                    self._prolog.query(
                        f"db_paciente({case_id}, PacId, _, _, _, _, _)"
                    )
                )
                candidates = list(
                    self._prolog.query(
                        f"db_candidata({case_id}, CandId, _)"
                    )
                )
                evidences = list(
                    self._prolog.query(
                        f"db_evidencia({case_id}, EvId, Tipo, _, _, _, _, Orden, _)"
                    )
                )
                risk_factors = list(
                    self._prolog.query(
                        f"db_antecedente({case_id}, AntId, Categoria, _, _)"
                    )
                )
                statements = list(
                    self._prolog.query(
                        f"db_declaracion({case_id}, DecId, Fuente, _, Concepto, _, _)"
                    )
                )
                result.append(
                    {
                        "caso_id": case_id,
                        "titulo": str(case_row["Titulo"]),
                        "dificultad": str(case_row["Dificultad"]),
                        "pacientes": {
                            "estado": "integrada",
                            "hechos": [
                                {"id": str(row["PacId"])} for row in patients
                            ],
                        },
                        "candidatas": {
                            "estado": "integrada",
                            "hechos": [
                                {"id": str(row["CandId"])} for row in candidates
                            ],
                        },
                        "evidencias": {
                            "estado": "integrada",
                            "hechos": [
                                {
                                    "id": str(row["EvId"]),
                                    "categoria": str(row["Tipo"]),
                                    "orden_temporal": int(row["Orden"]),
                                }
                                for row in evidences
                            ],
                        },
                        "antecedentes": {
                            "estado": "integrada",
                            "hechos": [
                                {
                                    "id": str(row["AntId"]),
                                    "categoria": str(row["Categoria"]),
                                }
                                for row in risk_factors
                            ],
                        },
                        "declaraciones": {
                            "estado": "integrada",
                            "hechos": [
                                {
                                    "id": str(row["DecId"]),
                                    "fuente": str(row["Fuente"]),
                                    "concepto": str(row["Concepto"]),
                                }
                                for row in statements
                            ],
                        },
                    }
                )
        return result

    def list_loaded_medications(self) -> list[dict[str, Any]]:
        """Consulta los medicamentos dinámicos db_medicamento* activos en SWI-Prolog."""
        with self._lock:
            self._ensure_loaded_locked()
            self._ensure_dynamic_declared_locked()
            rows = list(
                self._prolog.query(
                    "db_medicamento(MedId, Nombre, PrincipioActivo, Clase, Presentacion, Via, Activo)"
                )
            )
            limits = list(
                self._prolog.query(
                    "db_medicamento_limites(MedId, EdadMin, EdadMax, SeguroEmb)"
                )
            )

        limits_by_med = {
            str(row["MedId"]): {
                "edad_min_anios": (
                    None
                    if str(row["EdadMin"]) == "no_aplica"
                    else float(row["EdadMin"])
                ),
                "edad_max_anios": (
                    None
                    if str(row["EdadMax"]) == "no_aplica"
                    else float(row["EdadMax"])
                ),
                "seguro_embarazo": str(row["SeguroEmb"]),
            }
            for row in limits
        }

        return [
            {
                "id": str(row["MedId"]),
                "nombre_comercial_o_generico": str(row["Nombre"]),
                "principio_activo": str(row["PrincipioActivo"]),
                "clase_farmacologica": str(row["Clase"]),
                "presentacion": str(row["Presentacion"]),
                "via": str(row["Via"]),
                "activo": str(row["Activo"]) == "true",
                **limits_by_med.get(str(row["MedId"]), {}),
            }
            for row in sorted(rows, key=lambda item: str(item["MedId"]))
        ]

    def list_active_catalog_medicines(self) -> list[dict[str, Any]]:
        """Consulta medicamento_catalogo/7 activo directamente en SWI-Prolog."""
        with self._lock:
            self._ensure_loaded_locked()
            rows = list(
                self._prolog.query(
                    "catalogo_farmacia:medicamento_catalogo("
                    "MedId, Nombre, PrincipioActivo, Clase, Presentacion, Via, true)"
                )
            )

        return [
            {
                "id": str(row["MedId"]),
                "nombre": str(row["Nombre"]),
                "principio_activo": str(row["PrincipioActivo"]),
                "clase_farmacologica": str(row["Clase"]),
                "presentacion": str(row["Presentacion"]),
                "via": str(row["Via"]),
                "activo": True,
            }
            for row in sorted(rows, key=lambda item: str(item["MedId"]))
        ]

    def evaluar_candidata(
        self,
        caso_id: str,
        sesion_id: str,
        candidata_id: str,
        evidencias_reveladas: Sequence[tuple[str, str] | RevealedEvidence],
    ) -> dict[str, str]:
        """Evalúa una candidata usando únicamente las evidencias reveladas de la sesión."""
        safe_caso = validate_safe_atom(caso_id, "caso_id")
        safe_sesion = validate_safe_atom(sesion_id, "sesion_id")
        safe_candidata = validate_safe_atom(candidata_id, "candidata_id")

        prolog_terms: list[str] = []
        for idx, item in enumerate(evidencias_reveladas):
            if isinstance(item, RevealedEvidence):
                ev_id, valor = item.id, item.valor
            elif isinstance(item, tuple) and len(item) == 2:
                ev_id, valor = item
            else:
                raise ValueError(
                    f"Elemento de evidencia inválido en índice {idx}"
                )

            safe_ev = validate_safe_atom(ev_id, f"evidencias_reveladas[{idx}].id")
            safe_val = validate_safe_atom(
                valor, f"evidencias_reveladas[{idx}].valor"
            )
            if safe_val not in ALLOWED_EVIDENCE_VALUES:
                raise ValueError(
                    f"Valor de evidencia no permitido en índice {idx}: {safe_val}"
                )
            prolog_terms.append(f"ev({safe_ev}, {safe_val})")

        evidences_list = f"[{', '.join(prolog_terms)}]"
        query = (
            f"evaluar_candidata({safe_caso}, {safe_sesion}, {safe_candidata}, "
            f"{evidences_list}, Estado, ReglaId, Motivo)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("evaluar_candidata/7 no devolvió resultados")

        row = results[0]
        return {
            "estado": str(row["Estado"]),
            "regla_id": str(row["ReglaId"]),
            "motivo": str(row["Motivo"]),
        }

    def evaluar_sesion_candidatas(
        self,
        case_id: str,
        session_id: str,
        candidate_ids: Sequence[str],
        evidencias_reveladas: Sequence[tuple[str, str] | RevealedEvidence],
        antecedentes_revelados: Sequence[tuple[str, str] | RevealedAntecedent],
    ) -> list[dict[str, Any]]:
        """Evalúa todas las candidatas de una sesión en SWI-Prolog solo con hallazgos revelados."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)
        safe_candidates = [
            validate_safe_atom(cand_id, f"candidate_ids[{idx}]")
            for idx, cand_id in enumerate(candidate_ids)
        ]

        ev_terms, ant_terms, _revealed_id_set_unused = _build_ev2_and_ant2_terms(
            evidencias_reveladas,
            antecedentes_revelados,
        )

        evidences_list = f"[{', '.join(ev_terms)}]"
        antecedents_list = f"[{', '.join(ant_terms)}]"

        raw_evaluations: list[
            tuple[
                str,
                dict[str, Any] | None,
                dict[str, Any] | None,
                dict[str, Any] | None,
                dict[str, Any] | None,
            ]
        ] = []

        with self._lock:
            self._ensure_loaded_locked()
            for safe_cand in safe_candidates:
                comp_query = (
                    f"compatibilidad:evaluar_compatibilidad_detalle("
                    f"{safe_caso}, {safe_sesion}, {safe_cand}, "
                    f"{evidences_list}, {antecedents_list}, "
                    f"Estado, CriteriosCumplidos, CriteriosFaltantes, EvidenciasSoporte, ReglasActivadas)"
                )
                comp_rows = list(self._prolog.query(comp_query))
                comp_row = comp_rows[0] if comp_rows else None

                prog_row: dict[str, Any] | None = None
                demo_row: dict[str, Any] | None = None
                if safe_caso == "caso_fiebre_01":
                    prog_query = (
                        f"caso_fiebre:evaluar_progresivo_fiebre("
                        f"{safe_sesion}, {safe_cand}, {evidences_list}, {antecedents_list}, "
                        f"EstadoProg, ReglasProg, MotivoProg)"
                    )
                    prog_rows = list(self._prolog.query(prog_query))
                    prog_row = prog_rows[0] if prog_rows else None
                elif safe_caso == "caso_respiratorio_01":
                    prog_query = (
                        f"caso_respiratorio:evaluar_progresivo_respiratorio("
                        f"{safe_sesion}, {safe_cand}, {evidences_list}, {antecedents_list}, "
                        f"EstadoProg, ReglasProg, MotivoProg)"
                    )
                    prog_rows = list(self._prolog.query(prog_query))
                    prog_row = prog_rows[0] if prog_rows else None
                elif safe_caso == "caso_digestivo_01":
                    prog_query = (
                        f"caso_digestivo:evaluar_progresivo_digestivo("
                        f"{safe_sesion}, {safe_cand}, {evidences_list}, {antecedents_list}, "
                        f"EstadoProg, ReglasProg, MotivoProg)"
                    )
                    prog_rows = list(self._prolog.query(prog_query))
                    prog_row = prog_rows[0] if prog_rows else None
                elif safe_caso == "caso_demo":
                    demo_query = (
                        f"evaluar_candidata({safe_caso}, {safe_sesion}, {safe_cand}, "
                        f"{evidences_list}, EstadoDemo, ReglaDemo, MotivoDemo)"
                    )
                    demo_rows = list(self._prolog.query(demo_query))
                    demo_row = demo_rows[0] if demo_rows else None

                explanation_query = (
                    f"explicacion_pistas:explicar_conclusion("
                    f"{safe_caso}, {safe_sesion}, {safe_cand}, "
                    f"{evidences_list}, {antecedents_list}, "
                    "ResumenMotivo, ReglasExplicacion, EvidenciasClave)"
                )
                explanation_rows = list(self._prolog.query(explanation_query))
                explanation_row = explanation_rows[0] if explanation_rows else None

                raw_evaluations.append(
                    (safe_cand, comp_row, prog_row, demo_row, explanation_row)
                )

        evaluated: list[dict[str, Any]] = []
        revealed_id_set = {
            item.id if isinstance(item, RevealedEvidence) else item[0]
            for item in evidencias_reveladas
        } | {
            item.id if isinstance(item, RevealedAntecedent) else item[0]
            for item in antecedentes_revelados
        }

        for safe_cand, comp_row, prog_row, demo_row, explanation_row in raw_evaluations:
            raw_cumplidos = (
                [str(x) for x in (comp_row["CriteriosCumplidos"] or [])]
                if comp_row
                else []
            )
            raw_faltantes = (
                [str(x) for x in (comp_row["CriteriosFaltantes"] or [])]
                if comp_row
                else []
            )
            raw_soporte = (
                [str(x) for x in (comp_row["EvidenciasSoporte"] or [])]
                if comp_row
                else []
            )
            reglas_comp = (
                [str(x) for x in (comp_row["ReglasActivadas"] or [])]
                if comp_row
                else []
            )
            estado_comp = str(comp_row["Estado"]) if comp_row else "evidencia_insuficiente"

            criterios_cumplidos = [
                x
                for x in raw_cumplidos
                if x in revealed_id_set
                or (
                    x == "evolucion_temporal"
                    and any(item in revealed_id_set for item in raw_cumplidos)
                )
            ]
            criterios_faltantes = [x for x in raw_faltantes if x in revealed_id_set]
            evidencias_soporte = [x for x in raw_soporte if x in revealed_id_set]
            tiene_criterios_ocultos_pendientes = False

            if prog_row and str(prog_row["EstadoProg"]) == "descartada":
                estado = "descartada"
                reglas_activadas = [str(x) for x in (prog_row["ReglasProg"] or [])]
                motivo = str(prog_row["MotivoProg"])
            elif demo_row and str(demo_row["EstadoDemo"]) == "descartada":
                estado = "descartada"
                reglas_activadas = [str(demo_row["ReglaDemo"])]
                motivo = str(demo_row["MotivoDemo"])
            else:
                estado = estado_comp
                reglas_activadas = reglas_comp
                if estado != "compatible":
                    tiene_criterios_ocultos_pendientes = any(
                        x not in revealed_id_set for x in raw_faltantes
                    ) or estado == "evidencia_insuficiente"
                if prog_row:
                    motivo = str(prog_row["MotivoProg"])
                elif demo_row:
                    motivo = str(demo_row["MotivoDemo"])
                elif estado == "compatible":
                    motivo = "cumple_criterios_minimos"
                elif not ev_terms and not ant_terms:
                    motivo = "faltan_evidencias_reveladas"
                else:
                    motivo = "criterios_minimos_incompletos"

            reglas_explicacion = (
                [str(x) for x in (explanation_row["ReglasExplicacion"] or [])]
                if explanation_row
                else reglas_activadas
            )
            evidencias_clave = (
                [str(x) for x in (explanation_row["EvidenciasClave"] or [])]
                if explanation_row
                else evidencias_soporte
            )
            explicacion = (
                str(explanation_row["ResumenMotivo"])
                if explanation_row
                else _format_candidate_explanation(
                    estado=estado,
                    criterios_cumplidos=criterios_cumplidos,
                    evidencias_soporte=evidencias_soporte,
                    reglas_activadas=reglas_activadas,
                    motivo=motivo,
                    revealed_id_set=revealed_id_set,
                )
            )

            evaluated.append(
                {
                    "candidata_id": safe_cand,
                    "estado": estado,
                    "criterios_cumplidos": criterios_cumplidos,
                    "criterios_faltantes": criterios_faltantes,
                    "tiene_criterios_ocultos_pendientes": tiene_criterios_ocultos_pendientes,
                    "evidencias_soporte": evidencias_soporte,
                    "reglas_activadas": reglas_explicacion,
                    "evidencias_clave": evidencias_clave,
                    "motivo": motivo,
                    "explicacion": explicacion,
                }
            )

        return evaluated

    def sugerir_pista(
        self,
        case_id: str,
        session_id: str,
        difficulty: str,
        evidencias_reveladas: Sequence[RevealedEvidence | tuple[str, str]],
        antecedentes_revelados: Sequence[RevealedAntecedent | tuple[str, str]],
        declaraciones_reveladas: Sequence[
            RevealedStatement | tuple[str, str, int | str | None, str, str]
        ],
        numero_pista: int = 2,
    ) -> dict[str, str]:
        """Pide la pista de la etapa indicada usando el contexto de la sesión."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)
        safe_difficulty = validate_safe_atom(difficulty, "difficulty")
        if isinstance(numero_pista, bool) or not isinstance(numero_pista, int) or numero_pista < 1:
            raise ValueError("numero_pista debe ser un entero positivo")

        ev_terms: list[str] = []
        for idx, item in enumerate(evidencias_reveladas):
            if isinstance(item, RevealedEvidence):
                ev_id, valor = item.id, item.valor
            elif isinstance(item, tuple) and len(item) == 2:
                ev_id, valor = item
            else:
                raise ValueError(f"Evidencia revelada inválida en índice {idx}")
            safe_ev = validate_safe_atom(ev_id, f"evidencias_reveladas[{idx}].id")
            safe_val = validate_safe_atom(valor, f"evidencias_reveladas[{idx}].valor")
            if safe_val not in ALLOWED_EVIDENCE_VALUES:
                raise ValueError(f"Valor de evidencia no permitido: {safe_val}")
            ev_terms.append(f"ev({safe_ev}, {safe_val})")

        ant_terms: list[str] = []
        for idx, item in enumerate(antecedentes_revelados):
            if isinstance(item, RevealedAntecedent):
                ant_id, valor = item.id, item.valor
            elif isinstance(item, tuple) and len(item) == 2:
                ant_id, valor = item
            else:
                raise ValueError(f"Antecedente revelado inválido en índice {idx}")
            safe_ant = validate_safe_atom(ant_id, f"antecedentes_revelados[{idx}].id")
            safe_val = validate_safe_atom(valor, f"antecedentes_revelados[{idx}].valor")
            if safe_val not in ALLOWED_ANTECEDENT_VALUES:
                raise ValueError(f"Valor de antecedente no permitido: {safe_val}")
            ant_terms.append(f"ant({safe_ant}, {safe_val})")

        dec_terms: list[str] = []
        for idx, item in enumerate(declaraciones_reveladas):
            if isinstance(item, RevealedStatement):
                dec_id = item.id
                fuente = item.fuente
                momento = item.momento_temporal
                concepto = item.ref_concepto
                valor = item.valor_declarado
            elif isinstance(item, tuple) and len(item) == 5:
                dec_id, fuente, momento, concepto, valor = item
            else:
                raise ValueError(f"Declaración revelada inválida en índice {idx}")
            safe_dec = validate_safe_atom(dec_id, f"declaraciones_reveladas[{idx}].id")
            safe_fuente = validate_safe_atom(
                fuente, f"declaraciones_reveladas[{idx}].fuente"
            )
            if safe_fuente not in ALLOWED_STATEMENT_SOURCES:
                raise ValueError(f"Fuente de declaración no permitida: {safe_fuente}")
            safe_concepto = validate_safe_atom(
                concepto, f"declaraciones_reveladas[{idx}].ref_concepto"
            )
            safe_val = validate_safe_atom(
                valor, f"declaraciones_reveladas[{idx}].valor_declarado"
            )
            if safe_val not in ALLOWED_STATEMENT_VALUES:
                raise ValueError(f"Valor declarado no permitido: {safe_val}")
            momento_numero = _statement_day(momento)
            momento_term = (
                str(momento_numero)
                if momento_numero is not None
                else "momento_desconocido"
            )
            dec_terms.append(
                f"dec({safe_dec}, {safe_fuente}, {momento_term}, "
                f"{safe_concepto}, {safe_val})"
            )

        query = (
            f"explicacion_pistas:sugerir_pista({safe_caso}, {safe_sesion}, "
            f"{safe_difficulty}, {numero_pista}, [{', '.join(ev_terms)}], "
            f"[{', '.join(ant_terms)}], [{', '.join(dec_terms)}], "
            "TipoPista, ObjetivoSugerido, ReglaId, MensajeAtom)"
        )
        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))
        if not results:
            raise RuntimeError("sugerir_pista/11 no devolvió resultados")
        row = results[0]
        return {
            "tipo_pista": str(row["TipoPista"]),
            "objetivo_sugerido": str(row["ObjetivoSugerido"]),
            "regla_id": str(row["ReglaId"]),
            "mensaje": str(row["MensajeAtom"]),
        }

    def detectar_contradicciones(
        self,
        case_id: str,
        session_id: str,
        declaraciones_reveladas: Sequence[
            tuple[str, str, int | str | None, str, str] | RevealedStatement
        ],
        evidencias_reveladas: Sequence[
            tuple[str, str]
            | tuple[str, str, int | None]
            | RevealedEvidence
        ],
    ) -> list[dict[str, str]]:
        """Detecta contradicciones con datos revelados de una sola sesión."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)

        dec_terms: list[str] = []
        for idx, item in enumerate(declaraciones_reveladas):
            if isinstance(item, RevealedStatement):
                dec_id = item.id
                fuente = item.fuente
                momento = item.momento_temporal
                concepto = item.ref_concepto
                valor = item.valor_declarado
            elif isinstance(item, tuple) and len(item) == 5:
                dec_id, fuente, momento, concepto, valor = item
            else:
                raise ValueError(f"Elemento de declaración inválido en índice {idx}")

            safe_dec = validate_safe_atom(
                dec_id, f"declaraciones_reveladas[{idx}].id"
            )
            safe_fuente = validate_safe_atom(
                fuente, f"declaraciones_reveladas[{idx}].fuente"
            )
            if safe_fuente not in ALLOWED_STATEMENT_SOURCES:
                raise ValueError(
                    f"Fuente de declaración no permitida en índice {idx}: {safe_fuente}"
                )
            momento_numero = _statement_day(momento)

            safe_concepto = validate_safe_atom(
                concepto, f"declaraciones_reveladas[{idx}].ref_concepto"
            )
            safe_valor = validate_safe_atom(
                valor, f"declaraciones_reveladas[{idx}].valor_declarado"
            )
            if safe_valor not in ALLOWED_STATEMENT_VALUES:
                raise ValueError(
                    f"Valor de declaración no permitido en índice {idx}: {safe_valor}"
                )
            dec_terms.append(
                f"dec({safe_dec}, {safe_fuente}, "
                f"{momento_numero if momento_numero is not None else 'momento_desconocido'}, "
                f"{safe_concepto}, {safe_valor})"
            )

        ev_terms = _evidence_terms(evidencias_reveladas)

        declaraciones_list = f"[{', '.join(dec_terms)}]"
        evidencias_list = f"[{', '.join(ev_terms)}]"
        query = (
            f"contradicciones:detectar_contradicciones({safe_caso}, {safe_sesion}, "
            f"{declaraciones_list}, {evidencias_list}, Contradicciones), "
            "findall([Tipo, Id1, Id2, Motivo, ReglaId], "
            "member(contradiccion(Tipo, Id1, Id2, Motivo, ReglaId), Contradicciones), "
            "Filas)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("detectar_contradicciones/5 no devolvió resultados")

        rows = results[0]["Filas"] or []
        contradictions: list[dict[str, str]] = []
        for idx, row in enumerate(rows):
            if not isinstance(row, (list, tuple)) or len(row) != 5:
                raise RuntimeError(
                    f"Salida inválida de detectar_contradicciones/5 en índice {idx}"
                )
            tipo, id_1, id_2, motivo, regla_id = (str(value) for value in row)
            contradictions.append(
                {
                    "tipo": tipo,
                    "id_1": id_1,
                    "id_2": id_2,
                    "motivo": motivo,
                    "regla_id": regla_id,
                }
            )
        return contradictions

    def evaluar_alarmas(
        self,
        case_id: str,
        session_id: str,
        evidencias_reveladas: Sequence[
            tuple[str, str]
            | tuple[str, str, int | None]
            | RevealedEvidence
        ],
    ) -> dict[str, Any]:
        """Evalúa alarmas, referencia y complicaciones con evidencias reveladas."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)
        evidencias_list = f"[{', '.join(_evidence_terms(evidencias_reveladas))}]"
        query = (
            f"alarmas:evaluar_alarmas({safe_caso}, {safe_sesion}, {evidencias_list}, "
            "Referencia, Alarmas, Complicaciones), "
            "findall([EvId, ReglaId], member(alarma(EvId, ReglaId), Alarmas), FilasA), "
            "findall([CompId, CandId, ReglaC], "
            "member(complicacion(CompId, CandId, ReglaC), Complicaciones), FilasC)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("evaluar_alarmas/6 no devolvió resultados")

        row = results[0]
        return {
            "requiere_referencia": str(row["Referencia"]) == "si",
            "alarmas": [
                {"evidencia_id": str(ev_id), "regla_id": str(regla_id)}
                for ev_id, regla_id in (row["FilasA"] or [])
            ],
            "complicaciones": [
                {
                    "complicacion_id": str(comp_id),
                    "candidata_id": str(cand_id),
                    "regla_id": str(regla_id),
                }
                for comp_id, cand_id, regla_id in (row["FilasC"] or [])
            ],
        }

    def evaluar_diagnostico(
        self,
        case_id: str,
        session_id: str,
        evidencias_reveladas: Sequence[
            tuple[str, str] | tuple[str, str, int | None] | RevealedEvidence
        ],
        antecedentes_revelados: Sequence[tuple[str, str] | RevealedAntecedent],
    ) -> dict[str, Any]:
        """Evalúa diagnóstico probable, estado global y ranking académico en SWI-Prolog."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)
        ev_terms, ant_terms, revealed_id_set = _build_ev2_and_ant2_terms(
            evidencias_reveladas,
            antecedentes_revelados,
        )
        evidences_list = f"[{', '.join(ev_terms)}]"
        antecedents_list = f"[{', '.join(ant_terms)}]"

        query = (
            f"diagnostico:evaluar_diagnostico({safe_caso}, {safe_sesion}, "
            f"{evidences_list}, {antecedents_list}, "
            "DiagProb, EstDiag, NivProb, Ranking, ReglasAct), "
            "findall([CandId, EstC, NivC, PuntajeC, EvFavC, MotDescC, RegCandC], "
            "member(candidata_ranking(CandId, EstC, NivC, PuntajeC, EvFavC, MotDescC, RegCandC), Ranking), "
            "FilasRanking)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("evaluar_diagnostico/9 no devolvió resultados")

        row = results[0]
        ranking: list[dict[str, Any]] = []
        for idx, entry in enumerate(row["FilasRanking"] or []):
            if not isinstance(entry, (list, tuple)) or len(entry) != 7:
                raise RuntimeError(
                    f"Salida inválida de evaluar_diagnostico/9 en índice {idx}"
                )
            cand_id, est_c, niv_c, puntaje_c, ev_fav_c, mot_desc_c, reg_cand_c = entry
            ev_favor_reveladas = [
                str(x) for x in (ev_fav_c or []) if str(x) in revealed_id_set
            ]
            ranking.append(
                {
                    "candidata_id": str(cand_id),
                    "estado": str(est_c),
                    "nivel_probabilidad": str(niv_c),
                    "puntaje_academico": int(puntaje_c),
                    "evidencias_a_favor": ev_favor_reveladas,
                    "motivos_descarte": [str(x) for x in (mot_desc_c or [])],
                    "reglas_candidata": [str(x) for x in (reg_cand_c or [])],
                }
            )

        return {
            "diagnostico_probable": str(row["DiagProb"]),
            "estado_diagnostico": str(row["EstDiag"]),
            "nivel_probabilidad": str(row["NivProb"]),
            "reglas_activadas": [str(x) for x in (row["ReglasAct"] or [])],
            "ranking_candidatas": ranking,
        }

    @staticmethod
    def _build_paciente_and_alarm_terms(
        *,
        edad_anios: Decimal | float | int | None,
        peso_kg: Decimal | float | int | None,
        embarazo: str,
        alergias_positivas: Sequence[str],
        cronicas_positivas: Sequence[str],
        medicamentos_actuales: Sequence[str],
        alarmas_activas: Sequence[dict[str, str] | tuple[str, str]],
    ) -> tuple[str, str]:
        """Serializa el contexto del paciente y alarmas activas a términos Prolog seguros."""
        if embarazo not in ALLOWED_PREGNANCY_STATES:
            raise ValueError(f"Valor inválido en 'embarazo': {embarazo!r}")

        def _format_num(
            raw: Decimal | float | int | None,
            field_name: str,
            *,
            strictly_positive: bool = False,
        ) -> str:
            if raw is None:
                return "desconocido"
            if isinstance(raw, bool) or not isinstance(raw, (int, float, Decimal)):
                raise ValueError(f"Valor numérico inválido en '{field_name}'")
            num = float(raw)
            if not math.isfinite(num):
                raise ValueError(f"Valor no finito en '{field_name}'")
            if (strictly_positive and num <= 0) or (not strictly_positive and num < 0):
                raise ValueError(f"Valor fuera de rango en '{field_name}'")
            if num.is_integer():
                return str(int(num))
            return f"{num:.6f}".rstrip("0").rstrip(".")

        def _safe_unique_atoms(values: Sequence[str], field_name: str) -> list[str]:
            seen: set[str] = set()
            clean: list[str] = []
            for raw_item in values:
                atom = validate_safe_atom(raw_item, field_name)
                if atom not in seen:
                    seen.add(atom)
                    clean.append(atom)
            return clean

        edad_term = _format_num(edad_anios, "edad_anios", strictly_positive=False)
        peso_term = _format_num(peso_kg, "peso_kg", strictly_positive=True)
        alergias_list = f"[{', '.join(_safe_unique_atoms(alergias_positivas, 'alergias_positivas'))}]"
        cronicas_list = f"[{', '.join(_safe_unique_atoms(cronicas_positivas, 'cronicas_positivas'))}]"
        meds_list = f"[{', '.join(_safe_unique_atoms(medicamentos_actuales, 'medicamentos_actuales'))}]"

        alarm_terms: list[str] = []
        seen_alarms: set[tuple[str, str]] = set()
        for alarm in alarmas_activas:
            if isinstance(alarm, tuple) and len(alarm) == 2:
                ev_raw, regla_raw = alarm
            elif isinstance(alarm, dict):
                ev_raw = alarm.get("evidencia_id", "")
                regla_raw = alarm.get("regla_id", "")
            else:
                raise ValueError("Formato inválido en 'alarmas_activas'")
            ev_atom = validate_safe_atom(str(ev_raw), "alarmas_activas.evidencia_id")
            regla_atom = validate_safe_atom(str(regla_raw), "alarmas_activas.regla_id")
            pair = (ev_atom, regla_atom)
            if pair not in seen_alarms:
                seen_alarms.add(pair)
                alarm_terms.append(f"alarma({ev_atom}, {regla_atom})")
        alarmas_list = f"[{', '.join(alarm_terms)}]"

        paciente_term = (
            f"paciente({edad_term}, {peso_term}, {embarazo}, "
            f"{alergias_list}, {cronicas_list}, {meds_list})"
        )
        return paciente_term, alarmas_list

    def recomendar_tratamiento(
        self,
        case_id: str,
        session_id: str,
        diagnostico_id: str,
        edad_anios: Decimal | float | int | None,
        peso_kg: Decimal | float | int | None,
        embarazo: str,
        alergias_positivas: Sequence[str],
        cronicas_positivas: Sequence[str],
        medicamentos_actuales: Sequence[str],
        alarmas_activas: Sequence[dict[str, str] | tuple[str, str]],
    ) -> dict[str, Any]:
        """Evalúa recomendaciones seguras, descartes y alternativas en SWI-Prolog."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        safe_sesion = normalize_session_atom(session_id)
        safe_diag = validate_safe_atom(diagnostico_id, "diagnostico_id")
        paciente_term, alarmas_list = self._build_paciente_and_alarm_terms(
            edad_anios=edad_anios,
            peso_kg=peso_kg,
            embarazo=embarazo,
            alergias_positivas=alergias_positivas,
            cronicas_positivas=cronicas_positivas,
            medicamentos_actuales=medicamentos_actuales,
            alarmas_activas=alarmas_activas,
        )
        query = (
            f"farmacia:recomendar_tratamiento({safe_caso}, {safe_sesion}, {safe_diag}, "
            f"{paciente_term}, {alarmas_list}, "
            "EstadoFarmacia, Recomendados, Descartados, Alternativas), "
            "farmacia:resumen_recomendacion_informe(EstadoFarmacia, Recomendados, Descartados, Alternativas, ResumenCodigo), "
            "findall([MedId, Principio, Via, ReglaId], "
            "member(recomendado(MedId, Principio, Via, ReglaId), Recomendados), FilasRec), "
            "findall([MedId, Cat, Dato, ReglaId], "
            "member(descartado(MedId, Cat, Dato, ReglaId), Descartados), FilasDesc), "
            "findall([MedAlt, PrincipioAlt, MedDesc, ReglaId], "
            "member(alternativa(MedAlt, PrincipioAlt, MedDesc, ReglaId), Alternativas), FilasAlt)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("recomendar_tratamiento/9 no devolvió resultados")

        row = results[0]
        recomendados: list[dict[str, str]] = []
        for med_id, principio, via, regla_id in (row["FilasRec"] or []):
            recomendados.append(
                {
                    "medicamento_id": str(med_id),
                    "principio_activo": str(principio),
                    "via": str(via),
                    "regla_id": str(regla_id),
                }
            )

        descartados: list[dict[str, str]] = []
        for med_id, categoria, dato_paciente, regla_id in (row["FilasDesc"] or []):
            descartados.append(
                {
                    "medicamento_id": str(med_id),
                    "categoria": str(categoria),
                    "dato_paciente": str(dato_paciente),
                    "regla_id": str(regla_id),
                }
            )

        alternativas: list[dict[str, str]] = []
        for med_alt, principio_alt, med_desc, regla_id in (row["FilasAlt"] or []):
            alternativas.append(
                {
                    "medicamento_id": str(med_alt),
                    "principio_activo": str(principio_alt),
                    "reemplaza_a_medicamento_id": str(med_desc),
                    "regla_id": str(regla_id),
                }
            )

        reglas_activadas: list[str] = []
        seen_rules: set[str] = set()
        for entry in recomendados + alternativas + descartados:
            regla = entry["regla_id"]
            if regla not in seen_rules:
                seen_rules.add(regla)
                reglas_activadas.append(regla)

        return {
            "diagnostico_evaluado": safe_diag,
            "estado_farmacia": str(row["EstadoFarmacia"]),
            "resumen_codigo": str(row["ResumenCodigo"]),
            "recomendados": recomendados,
            "descartados": descartados,
            "alternativas": alternativas,
            "reglas_activadas": reglas_activadas,
        }

    def calcular_dosis(
        self,
        medicamento_ids: Sequence[str],
        edad_anios: Decimal | float | int | None,
        peso_kg: Decimal | float | int | None,
        embarazo: str,
        alergias_positivas: Sequence[str],
        cronicas_positivas: Sequence[str],
        medicamentos_actuales: Sequence[str],
    ) -> dict[str, dict[str, Any]]:
        """Dosis académica por peso y edad (O07, #45) de cada medicamento con calcular_dosis_detalle/11."""
        paciente_term, _ = self._build_paciente_and_alarm_terms(
            edad_anios=edad_anios,
            peso_kg=peso_kg,
            embarazo=embarazo,
            alergias_positivas=alergias_positivas,
            cronicas_positivas=cronicas_positivas,
            medicamentos_actuales=medicamentos_actuales,
            alarmas_activas=[],
        )

        def _plain(value: Any) -> Any:
            if isinstance(value, bytes):
                value = value.decode("utf-8", "replace")
            if isinstance(value, (int, float)) and not isinstance(value, bool):
                return value
            text = str(value)
            return None if text == "no_aplica" else text

        resultado: dict[str, dict[str, Any]] = {}
        with self._lock:
            self._ensure_loaded_locked()
            for med_id in dict.fromkeys(medicamento_ids):
                safe_med = validate_safe_atom(med_id, "medicamento_id")
                query = (
                    f"dosis:calcular_dosis_detalle({safe_med}, {paciente_term}, "
                    "Estado, Valor, Unidad, Frecuencia, ReglaId, Motivo, "
                    "Poblacion, MaxDiario, FuenteUrl)"
                )
                rows = list(self._prolog.query(query))
                if not rows:
                    continue
                row = rows[0]
                resultado[safe_med] = {
                    "estado": str(row["Estado"]),
                    "valor": _plain(row["Valor"]),
                    "unidad": _plain(row["Unidad"]),
                    "frecuencia_horas": _plain(row["Frecuencia"]),
                    "poblacion": _plain(row["Poblacion"]),
                    "max_diario": _plain(row["MaxDiario"]),
                    "regla_id": str(row["ReglaId"]),
                    "motivo": str(row["Motivo"]),
                    "fuente_url": _plain(row["FuenteUrl"]),
                }
        return resultado

    def obtener_grafo_sesion(
        self,
        *,
        case_id: str,
        evidencias_reveladas: Sequence[RevealedEvidence],
        antecedentes_revelados: Sequence[RevealedAntecedent] = (),
        candidatas: Sequence[str] = (),
        edad_anios: Decimal | float | int | None = None,
        peso_kg: Decimal | float | int | None = None,
        embarazo: str = "desconocido",
        alergias_positivas: Sequence[str] = (),
        cronicas_positivas: Sequence[str] = (),
        medicamentos_actuales: Sequence[str] = (),
        alarmas_activas: Sequence[dict[str, str] | tuple[str, str]] = (),
        diagnostico_objetivo: str | None = None,
        incluir_farmacia: bool = False,
    ) -> dict[str, list[dict[str, str]]]:
        """Consulta el grafo enfermedad-sintoma-medicamento en SWI-Prolog bajo lock."""
        safe_caso = validate_safe_atom(case_id, "case_id")
        ev_terms, ant_terms, _ = _build_ev2_and_ant2_terms(
            evidencias_reveladas, antecedentes_revelados
        )
        safe_cands: list[str] = []
        seen_cands: set[str] = set()
        for raw_cand in candidatas:
            cand_atom = validate_safe_atom(raw_cand, "candidatas")
            if cand_atom not in seen_cands:
                seen_cands.add(cand_atom)
                safe_cands.append(cand_atom)

        paciente_term, alarmas_list = self._build_paciente_and_alarm_terms(
            edad_anios=edad_anios,
            peso_kg=peso_kg,
            embarazo=embarazo,
            alergias_positivas=alergias_positivas,
            cronicas_positivas=cronicas_positivas,
            medicamentos_actuales=medicamentos_actuales,
            alarmas_activas=alarmas_activas,
        )
        diag_obj_atom = (
            validate_safe_atom(diagnostico_objetivo, "diagnostico_objetivo")
            if diagnostico_objetivo
            else "ninguno"
        )
        incluir_atom = "true" if incluir_farmacia else "false"
        evs_list = f"[{', '.join(ev_terms)}]"
        ants_list = f"[{', '.join(ant_terms)}]"
        cands_list = f"[{', '.join(safe_cands)}]"

        query = (
            f"grafo:construir_grafo_sesion_completo({safe_caso}, {evs_list}, {ants_list}, "
            f"{cands_list}, {paciente_term}, {alarmas_list}, {diag_obj_atom}, {incluir_atom}, Nodos, Enlaces), "
            "findall([Id, Tipo, Subtipo], member(nodo(Id, Tipo, Subtipo), Nodos), FilasNodos), "
            "findall([Origen, Destino, Rel, Regla], member(enlace(Origen, Destino, Rel, Regla), Enlaces), FilasEnlaces)"
        )

        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query(query))

        if not results:
            raise RuntimeError("grafo:construir_grafo_sesion_completo/10 no devolvió resultados")

        row = results[0]
        nodes = [
            {
                "raw_id": str(raw_id),
                "type": str(node_type),
                "subtype": str(subtype),
            }
            for raw_id, node_type, subtype in (row["FilasNodos"] or [])
        ]
        edges = [
            {
                "source_raw_id": str(src),
                "target_raw_id": str(dst),
                "relation_type": str(rel_type),
                "rule_id": str(rule_id),
            }
            for src, dst, rel_type, rule_id in (row["FilasEnlaces"] or [])
        ]
        return {"nodes": nodes, "edges": edges}


prolog_engine = PrologEngine()
