# Modo multicaso con estadísticas (O11, `#49`)

Una **ronda** agrupa varias sesiones, de casos iguales o distintos, y resume cuántos casos se resolvieron, con qué tiempo y con qué puntaje. Los totales no se recalculan por separado: salen de los datos que ya guarda cada sesión al cerrarse.

| Dato | Origen |
|---|---|
| Resultado (`acierto`, `parcial`, `desacierto`, `evidencia_insuficiente`) | `session_reports.outcome`, el mismo que muestra el historial (`#47`) |
| Duración | `sessions.duration_seconds`, congelada al cerrar con el temporizador (`#41`) |
| Puntaje | `sessions.score`, guardado al cerrar ([puntuacion.md](qa/puntuacion.md), `#40`) |

## API

| Método y ruta | Qué hace |
|---|---|
| `POST /rounds` | Abre una ronda (`201`). |
| `POST /sessions` con `round_id` | Inicia una sesión dentro de la ronda. `404` si la ronda no existe; `409` si ya está cerrada. |
| `GET /rounds/{id}` | Sesiones de la ronda y estadísticas. |
| `GET /rounds` | Rondas, de la más reciente a la más antigua, con sus estadísticas. |
| `POST /rounds/{id}/finish` | Cierra la ronda: ya no admite sesiones nuevas. Repetirlo no cambia nada. |

El detalle de una sesión (`GET /sessions/{id}`) y el historial (`GET /sessions`) incluyen `round_id`.

## Estadísticas

Solo cuentan las sesiones **cerradas**. Las abiertas aparecen en la lista con `score`, `duration_seconds` y `outcome` en `null`.

| Campo | Cálculo |
|---|---|
| `sesiones_total`, `sesiones_cerradas`, `sesiones_abiertas` | Conteos |
| `casos_resueltos` | Sesiones cerradas |
| `aciertos`, `parciales`, `desaciertos`, `evidencia_insuficiente` | Conteo por resultado |
| `precision_pct` | `aciertos / sesiones_cerradas × 100`, con un decimal (`null` sin cerradas) |
| `duracion_total_segundos`, `duracion_promedio_segundos` | Suma y promedio de las duraciones de las cerradas |
| `puntaje_total`, `puntaje_promedio` | Suma y promedio de los puntajes de las cerradas; una cerrada sin puntaje (anterior a `#40`) no entra en el promedio |

Como todo sale de datos persistidos, volver a consultar una ronda devuelve lo mismo mientras sus sesiones no cambien. Cerrar la ronda impide agregar sesiones, pero no cierra las que siguen abiertas: si una de ellas se termina después, entra en las estadísticas. Una sesión marcada como cerrada sin informe (solo datos antiguos) se lista como cerrada, pero no cuenta en los totales.

## Pruebas

| Prueba | Qué cubre |
|---|---|
| [tests/unit/test_multicaso.py](../backend/tests/unit/test_multicaso.py) (`U14`) | Dos cerradas y una abierta: los totales usan solo las cerradas. Ronda vacía sin divisiones entre cero. Cerrada sin puntaje. |
| [tests/integration/test_multicaso_api.py](../backend/tests/integration/test_multicaso_api.py) | Ronda con tres casos: fiebre cerrada con `acierto`, digestivo cerrado y respiratorio abierto. Los totales coinciden con los informes, recuperar la ronda da lo mismo y el historial muestra `round_id`. Una ronda cerrada rechaza sesiones (`409`) y una inexistente da `404`. |

## Pantalla `/multicaso`

La pantalla de Next.js usa esta API a través de los proxies `frontend/app/api/rounds` y del helper `frontend/lib/rounds.ts`.

1. **Sin ronda abierta:** muestra **Iniciar ronda** (`POST /rounds`). Al entrar sin `?ronda=`, retoma la ronda abierta más reciente.
2. **Ronda abierta:** lista los casos activos con su nivel. **Iniciar en la ronda** crea la sesión con `round_id` (`POST /sessions`) y abre la consulta. Al volver a Multicaso, las estadísticas incluyen los casos cerrados.
3. **Estadísticas:** casos resueltos de los iniciados, precisión, tiempo y puntaje promedio, y el desglose por resultado. Cada sesión enlaza a **Continuar** (abierta) o **Ver informe** (cerrada).
4. **Cerrar ronda** (`POST /rounds/{id}/finish`): oculta la lista de casos; la API rechaza sesiones nuevas con `409`.
5. **Rondas registradas:** historial de rondas para reabrir cualquiera. La ronda elegida queda en la URL (`/multicaso?ronda=<id>`).

[frontend/e2e/multicaso.spec.ts](../frontend/e2e/multicaso.spec.ts) recorre los pasos 1 a 4 con un caso cerrado y otro abierto, y compara los números de la pantalla con `GET /rounds/{id}`.
