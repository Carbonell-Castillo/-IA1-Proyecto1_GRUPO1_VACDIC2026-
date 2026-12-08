"""Adaptador thread-safe para SWI-Prolog mediante PySwip."""

from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path
import re
import threading

from pyswip import Prolog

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

    def ping(self) -> str:
        """Ejecuta ping_motor(-Estado) y devuelve el átomo de respuesta."""
        with self._lock:
            self._ensure_loaded_locked()
            results = list(self._prolog.query("ping_motor(Estado)"))
        if not results:
            raise RuntimeError("ping_motor/1 no devolvió resultados")
        return str(results[0]["Estado"])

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
