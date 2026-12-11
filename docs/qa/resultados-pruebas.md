# Resultados de las pruebas de Prolog e integración (`#31`)

Registro de resultados esperados y obtenidos según la sección 8 del [plan de pruebas](plan-de-pruebas.md).

| Dato | Valor |
|---|---|
| SHA base probado | [`55b439d`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/55b439d) (`main` del 2026-12-11), más las suites nuevas de esta rama |
| CI de `main` sobre ese SHA | [Ejecución 48847302249](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48847302249): `prolog (plunit)`, `backend (pytest)`, `frontend (next build)`, `e2e (playwright)` y `verify` en `success` |
| Entorno | Imágenes del backend `prolog-test` y `test`, PostgreSQL 17.12 vacío y migrado con Alembic hasta `0004_session_hint_idempotency` |
| Fecha | 2026-12-11 |

## 1. Tasa de aciertos: catálogo Q01–Q12

Cada consulta corre contra el motor real y compara el resultado con el esperado del plan. Todas están en [consultas_catalogo.plt](../../backend/prolog/tests/consultas_catalogo.plt), unidad `catalogo_consultas_q`.

| ID | Caso | Consulta | Esperado | Obtenido | Estado |
|---|---|---|---|---|---|
| Q01 | Fiebre | `evaluar_diagnostico/9` sin evidencia | `evidencia_insuficiente`, `indeterminado`, ninguna descartada | `evidencia_insuficiente`, `indeterminado`, `ninguno`; 0 descartadas | pasa |
| Q02 | Fiebre | Evidencia de dengue y `recomendar_tratamiento/9` | `dengue`; ibuprofeno descartado por contraindicación; acetaminofén recomendado | `dengue`; `descartado(med_ibuprofeno_400_tab, contraindicacion, dengue, r_farm_desc_aine_dengue)`; `recomendado(med_acetaminofen_500_tab, …)` | pasa |
| Q03 | Fiebre | NS1 negativo con `evaluar_compatibilidad_detalle/10` y farmacia | `dengue` descartada; el AINE ya no se descarta por dengue | `descartada` con `r_excl_dengue_ns1_neg`; para influenza, ningún `r_farm_desc_aine_dengue` y `med_ibuprofeno_400_tab` recomendado | pasa |
| Q04 | Fiebre | `detectar_contradicciones/5` | `declaracion_vs_evidencia` con ambos IDs | `contradiccion(declaracion_vs_evidencia, dec_prueba_previa_negativa, ev_ns1_dengue, …)` | pasa |
| Q05 | Digestivo | Alimento de riesgo y aparición rápida | `intoxicacion_alimentaria` primera en el ranking | Primera: `intoxicacion_alimentaria`, `compatible` | pasa |
| Q06 | Digestivo | Laboratorio positivo para amebas | `amebiasis`; gastroenteritis viral con menor nivel | `amebiasis` nivel `alto`; `gastroenteritis_viral` nivel `bajo` | pasa |
| Q07 | Digestivo | Alarma revelada con `evaluar_alarmas/6` y farmacia | `RequiereReferencia = si`; `referencia_prioritaria` | `si`; `referencia_prioritaria` | pasa |
| Q08 | Digestivo | Laboratorio oculto con `explicar_conclusion/8` | Ninguna salida menciona el laboratorio oculto | 4 candidatas sin IDs de pruebas ocultas en el resumen, las reglas activadas ni las evidencias clave | pasa |
| Q09 | Respiratorio | Alergia a un medicamento indicado | Descartado por `alergia`; alternativa con otro principio activo | Amoxicilina descartada por alergia; alternativas con `azitromicina`, `doxiciclina` y `acetaminofen`, ninguna con `amoxicilina` | pasa |
| Q10 | Respiratorio | Síntomas estacionales y alérgenos, fiebre negativa | `rinitis_alergica` | `rinitis_alergica` | pasa |
| Q11 | Respiratorio | Una sola evidencia no discriminante | `evidencia_insuficiente` o `empate_clinico`, sin diagnóstico único | Estado del conjunto permitido; `ninguno` | pasa |
| Q12 | Respiratorio | Sesión A decisiva y sesión B vacía, intercaladas | B igual a una sesión nueva sin evidencias | A: `rinitis_alergica`; B idéntica a la sesión nueva | pasa |

```text
Tasa de aciertos = 12 consultas correctas / 12 evaluadas × 100 = 100 %   (meta: ≥ 80 %)  →  CUMPLE
```

En Q10 el plan escribe `ev_fiebre`; en el caso respiratorio la fiebre se modela como `ev_fiebre_moderada`, y la consulta usa ese ID.

## 2. Distribución por nivel (pirámide 14/4/2)

Esta sección es independiente de la tasa de aciertos: cuenta qué pruebas de la matriz ya pasan en cada nivel.

| Nivel | Planeadas | Pasan | Pendientes | Detalle |
|---|---:|---:|---:|---|
| Unitarias | 14 | 12 | 2 | U01–U12 pasan; U13 (validación de importación) y U14 (agregación multicaso) dependen de `#48` y `#49` (M4) |
| Integración | 4 | 3 | 1 | I01–I03 pasan; I04 (importación JSON/CSV) depende de `#48` (M4) |
| E2E | 2 | 1 | 1 | E01 pasa; E02 (administración, importación y multicaso) depende de `#35` (M4) |
| **Total** | **20** | **16** | **4** | Las 4 pendientes son del M4 y no bloquean el M3 |

| ID | Nivel | Estado | Evidencia |
|---|---|---|---|
| U01–U03 | Unitaria | pasa | `compatibilidad.plt` (8/8) |
| U04–U05 | Unitaria | pasa | `diagnostico.plt` (5/5) |
| U06–U07 | Unitaria | pasa | `contradicciones.plt` (15/15) |
| U08–U09 | Unitaria | pasa | `explicacion_pistas.plt` (10/10) |
| U10 | Unitaria | pasa | `alarmas.plt` (19/19) |
| U11 | Unitaria | pasa | `farmacia.plt` (6/6) |
| U12 | Unitaria | pasa | `tests/unit/test_puntuacion.py` y `tests/test_session_hints.py` |
| U13, U14 | Unitaria | pendiente | `#48`, `#49` |
| I01 | Integración | pasa | [tests/integration/test_consulta_prolog.py](../../backend/tests/integration/test_consulta_prolog.py) (4/4) |
| I02 | Integración | pasa | `tests/test_admin_persistence_reload_api.py` (5) y `tests/test_api_flows_b30.py` (edición válida e inválida) |
| I03 | Integración | pasa | `tests/test_session_hints.py` (8), `tests/test_api_flows_b30.py` (aislamiento) y `tests/test_consultation_three_cases_api.py` (sesiones concurrentes) |
| I04 | Integración | pendiente | `#48` |
| E01 | E2E | pasa | `frontend/e2e/caso-fiebre.spec.ts` |
| E02 | E2E | pendiente | `#35` |

**Qué comprueba I01:** en los tres casos, una sesión revela por la API todas las evidencias y antecedentes, y otra revela solo uno.
- Para cada sesión, el diagnóstico, el estado, el nivel, las reglas y el ranking que devuelve la API son idénticos a los de `evaluar_diagnostico/9` consultado directamente con lo revelado.
- La sesión completa da el diagnóstico de la ficha (`dengue`, `intoxicacion_alimentaria`, `sinusitis`): `confirmado_probable`, nivel `alto` o `medio` y primero en el ranking, igual que U04.
- La sesión parcial da un resultado distinto.
- `/health` responde `ok_logic_detective` con la revisión de Alembic.

## 3. Contrato CT01–CT09

Se reporta aparte de la pirámide: `contrato.plt` pasa 9/9.

## 4. Pruebas de borde de las reglas comunes

Unidad `reglas_comunes_bordes` de [consultas_catalogo.plt](../../backend/prolog/tests/consultas_catalogo.plt); todas pasan.

| Prueba | Esperado |
|---|---|
| Caso no registrado | Sin diagnóstico (`ninguno`) y regla `r_prob_caso_no_registrado` |
| Evidencia de otro caso, en los tres casos | Se ignora: mismo resultado que sin evidencia |
| NS1 `desconocido`, `inconcluso` o `no_aplica` | Dengue no se descarta |
| Orden de las evidencias invertido | Mismo resultado (determinismo) |
| Las cuatro pruebas de fiebre negativas | `todas_descartadas`, sin diagnóstico |
| Farmacia con edad `desconocido` | `datos_insuficientes`, sin recomendados |
| Sin alarma revelada, en los tres casos | `RequiereReferencia = no` |

## 5. Totales por herramienta

| Herramienta | Resultado | Archivos |
|---|---|---|
| plunit | 139/139 | 12 suites en `backend/prolog/tests/` |
| pytest | 122/122 contra PostgreSQL 17.12 migrado | 21 archivos en `backend/tests/` (incluye `unit/` e `integration/`) |
| Playwright | 22 pruebas en 6 specs, en verde en la ejecución de CI enlazada | `frontend/e2e/` |

## 6. Pruebas aportadas por cada integrante

Esta suite integra las pruebas que cada integrante aportó en sus PR:

| Integrante | plunit | pytest y E2E |
|---|---|---|
| Diego | `compatibilidad`, `diagnostico`, `farmacia`, `catalogo_farmacia`, `caso_fiebre`, `contrato` | — |
| David | `caso_respiratorio`, `contradicciones`, `explicacion_pistas` | `test_session_hints`, `test_session_contradictions`, `test_caso_respiratorio`, `test_admin_knowledge_base`; E2E de base de conocimiento, dificultad, pistas y caso aleatorio |
| Gahel | — | API de casos, sesiones, cierre e informe, administración, persistencia y recarga de Prolog, flujos de `#30` |
| Bruce | `alarmas`, `caso_digestivo`, `consultas_catalogo` | `test_alarmas`, `test_caso_digestivo`, `test_puntuacion*`, `integration/test_consulta_prolog`; E2E del caso de fiebre y de humo |

## 7. Defectos

El catálogo y las pruebas de borde pasan, y no detectaron fallas contra los resultados esperados del plan. Las validaciones de `#24`, `#40` y `#32` encontraron hallazgos, y se corrigieron en sus propios PR antes de integrarse.

**Observación de dominio para `#22`:** en Q09, la farmacia también propone `med_acetaminofen_500_tab`, un analgésico, como alternativa a la amoxicilina, un antibiótico. Lo hace porque el filtro de alternativas exige otro principio activo indicado para el diagnóstico, pero no la misma clase terapéutica. Q09 no lo pide, así que la consulta pasa. Conviene revisarlo en la farmacia.

## Reproducir

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test

docker build --target test -t logic-detective/backend:test ./backend
# con un PostgreSQL vacío en DATABASE_URL:
docker run --rm -e DATABASE_URL logic-detective/backend:test alembic upgrade head
docker run --rm -e DATABASE_URL logic-detective/backend:test pytest -q
```
