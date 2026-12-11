"""Puntuación de una sesión a partir de su bitácora (O02, #40).

Fórmula documentada en docs/qa/puntuacion.md:
  investigación = max(0, 100 - 2·preguntas - 5·pruebas - 10·pistas)
  puntaje final = investigación · factor del resultado al cerrar
"""

from collections.abc import Iterable
from dataclasses import dataclass
from decimal import ROUND_HALF_UP, Decimal

PUNTAJE_INICIAL = 100
COSTO_PREGUNTA = 2
COSTO_PRUEBA = 5
COSTO_PISTA = 10
FACTOR_RESULTADO: dict[str, Decimal] = {
    "acierto": Decimal("1"),
    "parcial": Decimal("0.5"),
    "desacierto": Decimal("0"),
    "evidencia_insuficiente": Decimal("0"),
}


@dataclass(frozen=True)
class Puntuacion:
    """Desglose del puntaje de una sesión."""

    puntaje: Decimal
    puntaje_investigacion: int
    preguntas: int
    pruebas: int
    pistas: int
    factor_resultado: Decimal | None

    def as_dict(self) -> dict[str, float | int | None]:
        return {
            "puntaje": float(self.puntaje),
            "puntaje_investigacion": self.puntaje_investigacion,
            "preguntas": self.preguntas,
            "pruebas": self.pruebas,
            "pistas": self.pistas,
            "factor_resultado": (
                float(self.factor_resultado) if self.factor_resultado is not None else None
            ),
        }


def calcular_puntuacion(
    acciones: Iterable[tuple[str, str]],
    tipo_evidencia: dict[str, str],
    resultado: str | None = None,
) -> Puntuacion:
    """Calcula el puntaje con acciones `(action_type, target_id)` de la bitácora.

    Cada par se cuenta una sola vez, así que un reintento no descuenta dos veces.
    Sin `resultado` (sesión abierta) el puntaje es el de investigación.
    """
    preguntas = pruebas = pistas = 0
    for action_type, target_id in set(acciones):
        if action_type == "request_hint":
            pistas += 1
        elif action_type == "reveal_evidence" and tipo_evidencia.get(target_id) == "prueba":
            pruebas += 1
        elif action_type in {"reveal_evidence", "reveal_risk", "reveal_statement"}:
            preguntas += 1

    investigacion = max(
        0,
        PUNTAJE_INICIAL
        - COSTO_PREGUNTA * preguntas
        - COSTO_PRUEBA * pruebas
        - COSTO_PISTA * pistas,
    )
    factor = FACTOR_RESULTADO.get(resultado) if resultado is not None else None
    if resultado is not None and factor is None:
        raise ValueError(f"Resultado de cierre desconocido: {resultado}")
    puntaje = Decimal(investigacion) * (factor if factor is not None else Decimal("1"))
    return Puntuacion(
        puntaje=puntaje.quantize(Decimal("0.01"), rounding=ROUND_HALF_UP),
        puntaje_investigacion=investigacion,
        preguntas=preguntas,
        pruebas=pruebas,
        pistas=pistas,
        factor_resultado=factor,
    )
