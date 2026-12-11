# Puntuación por preguntas y pruebas (O02, `#40`)

El puntaje premia resolver el caso con pocas acciones. Se calcula en FastAPI ([scoring.py](../../backend/app/services/scoring.py)) a partir de la bitácora de la sesión (`session_actions`).

## Fórmula

```text
investigación = max(0, 100 − 2 · preguntas − 5 · pruebas − 10 · pistas)
puntaje final = investigación × factor del resultado
```

| Acción en la bitácora | Cuenta como | Descuento |
|---|---|---|
| `reveal_evidence` de un síntoma o signo | Pregunta | 2 puntos |
| `reveal_risk` (antecedente) | Pregunta | 2 puntos |
| `reveal_statement` (declaración) | Pregunta | 2 puntos |
| `reveal_evidence` de una prueba | Prueba | 5 puntos |
| `request_hint` | Pista | 10 puntos |

| Resultado al cerrar | Factor |
|---|---|
| `acierto` | 1 |
| `parcial` | 0.5 |
| `desacierto` | 0 |
| `evidencia_insuficiente` | 0 |

- **Datos visibles al inicio:** no cuestan; el cálculo excluye las acciones sobre datos con `visible_inicio`, aunque se registren por una llamada directa a la API.
- **Reintentos:** cada par `(action_type, target_id)` cuenta una sola vez. La bitácora ya impide registrar dos veces la misma acción (`uq_session_actions_idempotency`), y el cálculo también descarta duplicados, así que un reintento no descuenta dos veces.
- **Pistas:** cuentan las acciones `request_hint` de la bitácora. Hoy `POST /sessions/{id}/hint` no las registra; cuando `#43` lo haga, entran en el puntaje sin cambiar la fórmula.
- **Mínimo:** el puntaje nunca baja de 0.

**Ejemplo:** 3 preguntas y 1 prueba dan una investigación de `100 − 6 − 5 = 89`. Con resultado `parcial`, el puntaje final es `44.5`.

## Dónde aparece

| Lugar | Campo | Valor |
|---|---|---|
| Estado de la sesión (`GET /sessions/{id}` y la respuesta de cada acción) | `puntuacion` | Puntaje de investigación en vivo, con el conteo de preguntas, pruebas y pistas. En una sesión cerrada, el puntaje guardado. |
| Cierre (`POST /sessions/{id}/finish`) e informe (`GET /sessions/{id}/report`) | `puntuacion` | Puntaje final con `factor_resultado`. Se guarda en `closure_snapshot` y en `sessions.score`. |
| Historial (`GET /sessions`) | `score` | `sessions.score` de las sesiones cerradas; `null` en las abiertas. |
| Consulta (web) | Cabecera *Puntaje* | Puntaje en vivo; al pasar el cursor muestra el conteo de acciones. |

Las estadísticas del modo multicaso (`#49`) suman `sessions.score` de las sesiones cerradas (`U14`).

## Pruebas

| Suite | Qué cubre |
|---|---|
| [test_puntuacion.py](../../backend/tests/unit/test_puntuacion.py) (`U12`) | Dos bitácoras con distintos conteos (93 y 72 puntos), una acción repetida por reintento, factor de cada resultado, mínimo de 0 y resultado desconocido. |
| [test_puntuacion_api.py](../../backend/tests/test_puntuacion_api.py) | Dos sesiones del caso digestivo con distintas acciones (89 y 88 puntos), un reintento que no cambia el puntaje y el cierre `parcial` (44.5) guardado en el informe, en la sesión y en el historial. |
