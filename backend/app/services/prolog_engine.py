"""Adaptador thread-safe para SWI-Prolog mediante PySwip."""

from collections.abc import Sequence
from dataclasses import dataclass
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
DEFAULT_CONTRACT_PATH = (
    Path(__file__).resolve().parents[2] / "prolog" / "contrato.pl"
)


def validate_safe_atom(value: str, field_name: str) -> str:
    """Valida que un identificador cumpla el patrón seguro ^[a-z][a-z0-9_]*$."""
    if not isinstance(value, str) or not SAFE_ATOM_PATTERN.fullmatch(value):
        raise ValueError(
            f"Identificador inválido en '{field_name}': debe cumplir ^[a-z][a-z0-9_]*$"
        )
    return value


@dataclass(frozen=True)
class RevealedEvidence:
    """Par evidencia-valor validado para enviarse al motor Prolog."""

    id: str
    valor: str


class PrologEngine:
    """Envoltorio singleton con exclusión mutua para consultas SWI-Prolog."""

    def __init__(self, contract_path: Path | None = None) -> None:
        self._lock = threading.Lock()
        self._contract_path = (contract_path or DEFAULT_CONTRACT_PATH).resolve()
        self._prolog = Prolog()
        self._loaded = False
        self._dynamic_declared = False
        self._last_good_clauses: list[str] = []

    def _ensure_loaded_locked(self) -> None:
        """Carga contrato.pl una sola vez (debe llamarse bajo self._lock)."""
        if self._loaded:
            return
        if not self._contract_path.is_file():
            raise FileNotFoundError(
                f"No se encontró el archivo Prolog: {self._contract_path}"
            )
        self._prolog.consult(self._contract_path.as_posix())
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


prolog_engine = PrologEngine()
