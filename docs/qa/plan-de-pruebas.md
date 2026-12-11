# Plan de pruebas — Logic Detective (Grupo 1)

Matriz de pruebas automatizadas, catálogo de consultas evaluadas y comprobaciones de entorno del proyecto. Responsable del plan: Bruce (`@Carbonell-Castillo`), issue [#8][i8].

Documentos relacionados: [contrato Python–Prolog](../contrato-python-prolog.md) ([#3][i3]), [casos de uso](../cdu/README.md), [matriz de aceptación](../matriz-aceptacion.md), [pipeline CI/CD](../ci/pipeline.md) y [README](../../README.md).

---

## 1. Alcance y estrategia

- **Qué se prueba:** los tres casos clínicos, el motor de inferencia en Prolog, el módulo de consulta, el módulo administrativo, la persistencia, el despliegue y los 11 extras.
- **Regla del motor:** toda inferencia se prueba en Prolog con `plunit`, sobre los predicados públicos del contrato (sección 4 del [contrato](../contrato-python-prolog.md)). Las pruebas de Python verifican la aplicación (sesiones, puntuación, importación, agregados) y no reimplementan reglas.
- **Dónde corren:** en el workflow CI (`.github/workflows/ci.yml`). El check `verify` es obligatorio para integrar en `main` ([protección de main](../ci/proteccion-main.md)).

### 1.1 Reglas del contrato que verifica toda la suite

| Regla del contrato | Cómo se comprueba |
|---|---|
| **Solo evidencia revelada.** Prolog recibe el contexto como argumento (`EvidenciasReveladas`, `AntecedentesRevelados`, `DeclaracionesReveladas`); lo `oculta` nunca se envía. | Las pruebas de Prolog comparan la salida con y sin un elemento en la lista. Las de API revisan qué lista arma FastAPI para cada sesión y que la respuesta no incluya IDs ocultos. |
| **Sin estado global por sesión.** Dos sesiones del mismo caso no se afectan. | Consultas intercaladas de sesiones distintas devuelven lo mismo que por separado (U08, I03, Q12). |
| **Valores explícitos.** `positivo`, `negativo`, `inconcluso`, `desconocido` y `no_aplica` son distintos; no se usa `null` ni negación por fallo. | Cada predicado se prueba con al menos un valor distinto de `positivo` (U02, U07, Q11). |
| **Salidas en átomos planos y deterministas.** | Las pruebas comparan átomos exactos (`Estado`, `ReglaId`, `Motivo`). Un aviso de `plunit` por *choicepoint* abierto se trata como defecto. |
| **IDs estables** con el patrón `^[a-z][a-z0-9_]*$` y los prefijos del contrato (`caso_`, `ev_`, `ant_`, `dec_`, `med_`, `r_`). | U13 valida el patrón al importar; I02 comprueba que editar no cambia los IDs. |

### 1.2 Datos de prueba

- Salen de las fichas de cada caso ([#9][i9] fiebre, [#23][i23] digestivo, [#16][i16] respiratorio) en el formato del contrato (sección 2.1).
- IDs de caso y candidatas según la convención del contrato: `caso_fiebre_01`, `caso_digestivo_01`, `caso_respiratorio_01`; candidatas `dengue`, `influenza`, `covid_19`, `faringitis_bacteriana`, `gastroenteritis_viral`, `intoxicacion_alimentaria`, `amebiasis`, `gastritis`, `resfriado_comun`, `rinitis_alergica`, `sinusitis` y `bronquitis`.
- Los IDs de evidencias y reglas que aparecen en la matriz son los ejemplos del contrato. Cada ficha confirma los definitivos; si alguno cambia, se actualiza la fila en el mismo PR de la ficha.

### 1.3 Herramientas

| Nivel | Herramienta | Entorno |
|---|---|---|
| Unitarias de reglas | `plunit` (SWI-Prolog 9.0.4) | Etapa `prolog-test` de `backend/Dockerfile` (sin dependencias de Python) |
| Unitarias de aplicación | `pytest` | Etapa `test` de `backend/Dockerfile` |
| Integración | `pytest` con FastAPI, PySwip y PostgreSQL 17 migrado con Alembic | Job `backend (pytest)` del CI |
| E2E | Playwright | Next.js, FastAPI y PostgreSQL reales levantados con Docker Compose |

### 1.4 Ubicación de las pruebas

| Tipo | Ruta | Archivos propuestos |
|---|---|---|
| `plunit` | `backend/prolog/tests/` | `contrato.plt` (ya existe), `compatibilidad.plt`, `diagnostico.plt`, `contradicciones.plt`, `explicacion_pistas.plt`, `alarmas.plt`, `farmacia.plt` |
| `pytest` unitarias | `backend/tests/unit/` | `test_puntuacion.py`, `test_importacion.py`, `test_multicaso.py` |
| `pytest` integración | `backend/tests/integration/` | `test_consulta_prolog.py`, `test_edicion_admin.py`, `test_sesiones.py`, `test_importacion_api.py` |
| Playwright | `frontend/e2e/` | `caso-fiebre.spec.ts`, `administracion-multicaso.spec.ts` |

El job `prolog (plunit)` ejecuta todos los `*.pl` y `*.plt` de `backend/prolog/tests/`, así que un archivo nuevo entra al CI sin tocar el workflow.

---

## 2. Pirámide 70/20/10

La suite parte de **14 pruebas unitarias**, una por comportamiento aislable de las funciones principales:

```text
Total       = 14 / 0.70 = 20
Integración = 20 × 0.20 = 4
E2E         = 20 × 0.10 = 2
14 unitarias + 4 de integración + 2 E2E = 20 pruebas (100 % de la suite planificada)
```

| Nivel | Cantidad | Porcentaje | IDs |
|---|---:|---:|---|
| Unitarias | 14 | 70 % | U01–U14 |
| Integración | 4 | 20 % | I01–I04 |
| E2E | 2 | 10 % | E01–E02 |
| **Total** | **20** | **100 %** | |

Cada ID cuenta una vez y tiene un solo nivel principal. Un escenario parametrizado, por ejemplo I01 sobre los tres casos, sigue siendo una prueba; cada caso clínico aporta evidencia propia dentro de esa fila.

---

## 3. Pruebas del contrato M1 (ya versionadas)

`backend/prolog/tests/contrato.plt` ([#3][i3]) valida `ping_motor/1` y `evaluar_candidata/7` sobre `caso_demo`. Se mantiene como suite de regresión del contrato: corre en cada PR, pero **no cuenta en la pirámide**, porque prueba el caso de demostración y no los tres casos clínicos.

| ID | Prueba `plunit` | Qué garantiza |
|---|---|---|
| CT01 | `ping_motor_responde_ok` | El módulo carga y responde `ok_logic_detective` (base de `/health`). |
| CT02 | `sin_evidencia_revelada_no_filtra_evidencia_oculta` | Con `[]`: `evidencia_insuficiente`, `r_demo_insuf`, `faltan_evidencias_reveladas`. |
| CT03 | `con_evidencia_revelada_es_compatible` | Con los criterios mínimos en `positivo`: `compatible`, `r_demo_comp_a`. |
| CT04 | `con_criterio_de_exclusion_queda_descartada` | Con la prueba de descarte en `negativo`: `descartada`, `r_demo_excl_a`. |
| CT05 | `exclusion_prevalece_sobre_criterios_compatibles` | La exclusión gana aunque los criterios mínimos se cumplan. |
| CT06 | `aislamiento_entre_sesiones_simultaneas` | Tres sesiones intercaladas devuelven cada una su propio resultado. |
| CT07 | `evidencia_parcial_retorna_insuficiente` | Un criterio faltante: `criterios_minimos_incompletos`. |
| CT08 | `distingue_negativo_inconcluso_desconocido_y_no_aplica` | Ningún valor distinto de `positivo` cuenta como criterio cumplido. |
| CT09 | `candidata_o_caso_no_definido_responde_controlado` | Caso o candidata inexistente: `r_demo_no_definida`, sin error. |

Las filas U01–U05 extienden estas mismas garantías a los predicados de M2 con los casos reales.

---

## 4. Matriz de pruebas

Columnas: **ID** · **Función** · **Nivel** · **Issue** · **Datos de entrada** · **Resultado esperado** · **Herramienta** · **Responsable** · **Evidencia**.

La evidencia de cada fila es el archivo de prueba y el job de CI donde corre. El resultado obtenido se registra en [#31][i31].

### 4.1 Unitarias (14)

| ID | Función | Nivel | Issue | Datos de entrada | Resultado esperado | Herramienta | Responsable | Evidencia |
|---|---|---|---|---|---|---|---|---|
| U01 | Compatibilidad de candidatas | Unitaria | [#10][i10] | `evaluar_compatibilidad_detalle/10` con `caso_fiebre_01`, candidata `dengue`, sus criterios mínimos en `positivo` en `EvidenciasReveladas` y `ant(ant_viaje_zona_endemica, positivo)` en `AntecedentesRevelados`. | `Estado = compatible`, `CriteriosFaltantes = []`; `EvidenciasSoporte` y `ReglasActivadas` (`r_comp_*`) solo contienen IDs revelados. Con las mismas listas, una candidata sin esos criterios no sale `compatible`. | `plunit` | Diego | `compatibilidad.plt` · job `prolog (plunit)` |
| U02 | Criterios mínimos incompletos | Unitaria | [#10][i10] | La consulta de U01 sin un criterio mínimo; y con ese criterio en `inconcluso`, en `desconocido` y en `no_aplica`. | `Estado = evidencia_insuficiente` en los cuatro casos y `CriteriosFaltantes` contiene el ID del criterio. | `plunit` | Diego | `compatibilidad.plt` · job `prolog (plunit)` |
| U03 | Criterios de exclusión | Unitaria | [#20][i20] | La consulta de U01 más la evidencia de exclusión de `dengue` definida en la ficha, en `negativo` (regla de ejemplo del contrato: `r_excl_dengue_ns1_neg`). | `Estado = descartada` y `ReglasActivadas` incluye la regla `r_excl_*`. La exclusión prevalece sobre los criterios cumplidos y las demás candidatas no cambian. | `plunit` | Diego | `compatibilidad.plt` · job `prolog (plunit)` |
| U04 | Diagnóstico con evidencia suficiente | Unitaria | [#20][i20] | `evaluar_diagnostico/9` para cada caso, con la evidencia de la solución de su ficha revelada. | `EstadoDiagnostico = confirmado_probable`, `DiagnosticoProbable` igual a la solución de la ficha, `NivelProbabilidad ∈ {alto, medio}`, la solución primera en `RankingCandidatas` y `ReglasActivadas` con `r_prob_*`. | `plunit` | Diego | `diagnostico.plt` · job `prolog (plunit)` |
| U05 | Evidencia insuficiente, empate y todas descartadas | Unitaria | [#20][i20] | `evaluar_diagnostico/9` con `[]`; con una evidencia compartida por dos candidatas; y con una exclusión revelada para cada candidata. | `[]`: `evidencia_insuficiente` e `indeterminado`. Evidencia compartida: `empate_clinico`, sin diagnóstico único. Todas excluidas: `todas_descartadas`. | `plunit` | Diego | `diagnostico.plt` · job `prolog (plunit)` |
| U06 | Contradicción declaración–declaración | Unitaria | [#17][i17] | `detectar_contradicciones/5` con `dec(dec_niega_viaje, paciente, 1, viaje_zona_endemica, negativo)` y `dec(dec_familiar_viaje, familiar, 2, viaje_zona_endemica, positivo)` revelados; después, solo el primero. | Ambos revelados: una contradicción `declaracion_vs_declaracion` con los dos IDs, el motivo y `r_contr_dec_vs_dec`. Solo uno revelado: `Contradicciones = []`. | `plunit` | David | `contradicciones.plt` · job `prolog (plunit)` |
| U07 | Contradicción declaración–evidencia | Unitaria | [#17][i17] | Declaración y evidencia opuestas el mismo día; fiebre negada el día 1 frente a evidencia positiva del día 5; caso Q04 con NS1 previo negativo del día 2 y NS1 positivo del día 3; evidencia `inconcluso`, `ev/2` heredada o momento no interpretable. | Mismo día: `declaracion_vs_evidencia` con ambos IDs y `r_contr_dec_vs_ev`. Días distintos: sin contradicción, excepto el par explícito Q04, que conserva la contradicción; valores inconclusos o sin comparabilidad temporal: sin contradicción. | `plunit` | David | `contradicciones.plt` · job `prolog (plunit)` |
| U08 | Explicación por reglas | Unitaria | [#18][i18] | `explicar_conclusion/8` sobre la conclusión de U04, dejando fuera de `EvidenciasReveladas` una evidencia de soporte de la ficha; y la misma consulta intercalada con la de otra sesión. | `EvidenciasClave` es un subconjunto de los IDs revelados y `ReglasActivadas` coincide con U04. La evidencia oculta no aparece en ninguna salida; intercalar sesiones no cambia el resultado. | `plunit` | David | `explicacion_pistas.plt` · job `prolog (plunit)` |
| U09 | Pista según evidencia revelada | Unitaria | [#18][i18], [#43][i43], [#42][i42] | `sugerir_pista/11` con `NumeroPista` 1 y 2; repetir etapa 2 con y sin una evidencia revelada; llamada B18 compatible `/10`; estado sin acciones pendientes. | La primera solicitud útil devuelve `orientacion` sin objetivo; la segunda `accion_sugerida` para una acción pendiente. Al agregar hallazgos revelados, cambia el objetivo y no sugiere acciones reveladas. Sin pendientes devuelve `sin_pista_disponible` con `r_pista_sin_disponible`. Mensajes y etiquetas no filtran resultados, valores ocultos, declaraciones pendientes ni diagnóstico. Límites por dificultad se verifican en I03. | `plunit` | David | `explicacion_pistas.plt` · job `prolog (plunit)` |
| U10 | Alarmas y complicaciones | Unitaria | [#24][i24] | `evaluar_alarmas/6` con `caso_digestivo_01` y una evidencia con `es_alarma = true` revelada en `positivo` (por ejemplo, signos de deshidratación); y el mismo caso sin ella. | Con la alarma: `RequiereReferencia = si`, `AlarmasActivas = [alarma(IdEvidencia, ReglaId)]` con regla `r_alarm_*` y la complicación asociada en `Complicaciones`. Sin ella: `RequiereReferencia = no` y `AlarmasActivas = []`. | `plunit` | Bruce | `alarmas.plt` · job `prolog (plunit)` |
| U11 | Descartes farmacéuticos y dosis | Unitaria | [#22][i22], [#45][i45] | `recomendar_tratamiento/9` con `caso_fiebre_01` y `dengue` sin descartar; y con `caso_respiratorio_01` y `PacienteCtx` con alergia positiva al principio activo indicado. `calcular_dosis/8` con `PesoKg` conocido y con `desconocido`. | Fiebre: `med_ibuprofeno_400_tab` en `Descartados` con categoría `contraindicacion` y `r_farm_desc_aine_dengue`. Respiratorio: descarte por `alergia` (`r_farm_desc_alergia`), `EstadoFarmacia = alternativa_recomendada` y alternativa con otro `principio_activo`. Dosis: `calculada` con peso; `dato_faltante` y `r_dosis_dato_faltante` sin peso. | `plunit` | Diego | `farmacia.plt` · job `prolog (plunit)` |
| U12 | Puntuación por acciones | Unitaria | [#40][i40], [#43][i43] | Dos bitácoras (`session_actions`) con distinto número de `reveal_evidence`, `reveal_risk`, `reveal_statement` y `request_hint`; una revelación repetida y una pista reintentada con la misma clave. | El puntaje sigue la fórmula documentada en #40. Repetir la misma clave de solicitud no crea otra fila `request_hint` ni descuenta dos veces; una clave nueva sí avanza y descuenta una vez. | `pytest` | Bruce | `tests/unit/test_puntuacion.py`, `tests/test_session_hints.py` · job `backend (pytest)` |
| U13 | Validación del caso importado | Unitaria | [#48][i48] | Un caso completo válido según el esquema del contrato (sección 2.1) en JSON y el mismo en CSV; variantes con un ID fuera de `^[a-z][a-z0-9_]*$`, un `resultado` fuera de dominio, una unidad no estándar, una referencia a una candidata inexistente y un ID duplicado. | Los válidos producen la misma estructura validada. Cada inválido devuelve un error que indica el campo o la fila. | `pytest` | Bruce | `tests/unit/test_importacion.py` · job `backend (pytest)` · [formato](../importacion/README.md) |
| U14 | Agregación de multicaso | Unitaria | [#49][i49] | Una ronda (`multicase_rounds`) con dos `sessions` en `closed` y una en `open`, con `score` y `duration_seconds` conocidos. | Los totales (casos resueltos, duración y puntaje) solo cuentan las sesiones `closed`. | `pytest` | Bruce | `tests/unit/test_multicaso.py`, `tests/integration/test_multicaso_api.py` · job `backend (pytest)` · [multicaso](../multicaso.md) |

### 4.2 Integración (4)

| ID | Función | Nivel | Issue | Datos de entrada | Resultado esperado | Herramienta | Responsable | Evidencia |
|---|---|---|---|---|---|---|---|---|
| I01 | FastAPI → PySwip → Prolog en los tres casos | Integración | [#5][i5], [#11][i11], [#31][i31] | Base migrada desde vacío y los tres casos sembrados. Para cada caso, una sesión con las acciones de revelado de la solución en `session_actions`, consultada por HTTP. | FastAPI arma `EvidenciasReveladas` y `AntecedentesRevelados` solo con lo revelado en esa sesión y devuelve los mismos átomos que U04 para fiebre, digestivo y respiratorio. `/health` responde con `ping_motor/1` = `ok_logic_detective`. | `pytest` + PostgreSQL | Gahel (API) · Bruce (suite) | `tests/integration/test_consulta_prolog.py` · job `backend (pytest)` |
| I02 | Edición administrativa → PostgreSQL → nueva consulta | Integración | [#11][i11], [#28][i28], [#31][i31] | Una sesión cerrada con su informe; después, editar desde la API una evidencia o un medicamento que cambia una conclusión, repetir la consulta en una sesión nueva y reiniciar la API. | La consulta siguiente refleja el cambio sin reiniciar y lo conserva tras el reinicio. Los IDs editados no cambian, y la sesión cerrada y su `session_reports` siguen iguales. | `pytest` + PostgreSQL | Gahel (API) · Bruce (suite) | `tests/test_admin_persistence_reload_api.py`, `tests/test_api_flows_b30.py` · job `backend (pytest)` |
| I03 | Sesiones independientes → bitácora → informe | Integración | [#14][i14], [#29][i29], [#41][i41], [#42][i42], [#43][i43], [#47][i47] | Dos sesiones del mismo caso: A revela un hallazgo y B no; B pide pistas hasta agotar su límite. Verificar cupos 5/3/1, ausencia de pendientes, cierre, fallo de Prolog/persistencia, reintento de clave guardada y dos solicitudes simultáneas con una unidad disponible. | Bitácoras separadas y contexto Prolog propio por sesión. Cada pista útil añade un `request_hint` con número único, incrementa `hints_used` una sola vez y puntúa desde esa misma bitácora. Reintentar la misma clave devuelve la respuesta persistida; una clave nueva avanza. Agotamiento, ausencia de pendientes y sesión cerrada se distinguen; ninguno consume de más. Con una unidad restante, dos solicitudes concurrentes producen una sola fila. Fallos revierten contador y bitácora. El estado se recupera por GET y el cierre conserva el contador e informe. | `pytest` + PostgreSQL | Gahel (API) · Bruce (suite) | `tests/test_session_hints.py` · job `backend (pytest)` |
| I04 | Importación JSON/CSV → transacción → caso consultable | Integración | [#48][i48] | Importar un caso válido en JSON y otro en CSV; importar un archivo con un error en la última fila. | Los válidos devuelven su `case.id` y se resuelven con Prolog. El inválido devuelve el error con la fila, hace rollback y ningún registro parcial aparece en el selector. | `pytest` + PostgreSQL | Bruce | `tests/integration/test_importacion_api.py` · job `backend (pytest)` |

### 4.3 E2E (2)

| ID | Función | Nivel | Issue | Datos de entrada | Resultado esperado | Herramienta | Responsable | Evidencia |
|---|---|---|---|---|---|---|---|---|
| E01 | Investigación y cierre del caso de fiebre en el navegador | E2E | [#15][i15] | `caso_fiebre_01` sembrado. Abrir el caso desde el inicio, revelar evidencias, proponer diagnóstico y cerrar la sesión. | Al iniciar, la página no contiene IDs ni resultados de evidencias ocultas. Cada revelado queda en la bitácora y cambia el resultado según el escenario. El cierre muestra diagnóstico, tratamiento seguro, descartes y explicación. | Playwright | Bruce | `frontend/e2e/caso-fiebre.spec.ts` · reporte de Playwright · [evidencia](recorrido-caso-fiebre.md) |
| E02 | Administración, importación y ronda multicaso | E2E | [#35][i35] | Importar un caso, editarlo y reconsultar; iniciar una ronda multicaso con selección aleatoria, resolver dos casos y descargar el informe. | El caso importado y editado se resuelve con el cambio aplicado. La ronda muestra estadísticas de las sesiones cerradas, el historial lista los casos resueltos, la gráfica se muestra y el PDF se descarga con diagnóstico, tratamiento, descartes y explicación. | Playwright | Bruce | `frontend/e2e/administracion-multicaso.spec.ts` · reporte de Playwright |

---

## 5. Cobertura funcional

| Área | Pruebas |
|---|---|
| Contrato Python–Prolog (M1) | CT01–CT09, I01 |
| Caso 1 · Fiebre y dolor de cuerpo | U01–U03, U11, I01, E01, Q01–Q04 |
| Caso 2 · Malestar digestivo | U10, I01, Q05–Q08 |
| Caso 3 · Problema respiratorio | U11, I01, Q09–Q12 |
| Motor de inferencia (Prolog) | U01–U11 |
| Módulo de consulta | U09, I03, E01 |
| Módulo administrativo | I02, I04, E02 |
| Persistencia en PostgreSQL | I02, I03, I04, C03 |
| Aislamiento de sesiones y evidencia oculta | CT06, U06, U08, I03, E01, Q12 |
| Despliegue (Compose, CI y VM) | C01–C05 |

### Extras

La evidencia final de cada extra se consolida en [#35][i35].

| Extra | Issue | Pruebas |
|---|---|---|
| O01 · Selección aleatoria de caso | [#39][i39] | E02 |
| O02 · Puntuación por preguntas y pruebas | [#40][i40] | U12, E02 |
| O03 · Temporizador | [#41][i41] | I03 |
| O04 · Niveles de dificultad | [#42][i42] | U09, I03 |
| O05 · Pistas progresivas | [#43][i43] | U09, I03 |
| O06 · Gráfica enfermedad–síntoma–medicamento | [#44][i44] | E02 |
| O07 · Dosis por peso y edad | [#45][i45] | U11 |
| O08 · Exportación a PDF | [#46][i46] | E02 |
| O09 · Historial de casos resueltos | [#47][i47] | I03, E02 |
| O10 · Importación JSON y CSV | [#48][i48] | U13, I04, E02 |
| O11 · Multicaso con estadísticas | [#49][i49] | U14, E02 |

---

## 6. Catálogo de consultas evaluadas (meta ≥ 80 %)

Este catálogo es independiente de la pirámide: mide la **tasa de aciertos** que pide el enunciado. Cada consulta se ejecuta contra el motor con una sesión preparada y se compara con el resultado esperado.

```text
Tasa de aciertos = consultas correctas / consultas evaluadas × 100   (meta: ≥ 80 %)
```

| ID | Caso | Evidencia revelada | Predicado | Resultado esperado |
|---|---|---|---|---|
| Q01 | Fiebre | Ninguna (`[]`), solo datos iniciales del paciente | `evaluar_diagnostico/9` | `evidencia_insuficiente` e `indeterminado`; ninguna candidata `descartada`. |
| Q02 | Fiebre | Evidencia de la ficha compatible con dengue | `evaluar_diagnostico/9` y `recomendar_tratamiento/9` | `DiagnosticoProbable = dengue`; `med_ibuprofeno_400_tab` descartado por `contraindicacion` y acetaminofén entre los recomendados. |
| Q03 | Fiebre | Evidencia de la ficha que excluye dengue | `evaluar_compatibilidad_detalle/10` y `recomendar_tratamiento/9` | `dengue` `descartada`; el AINE ya no se descarta por `r_farm_desc_aine_dengue`. |
| Q04 | Fiebre | Declaración contradicha por una prueba revelada | `detectar_contradicciones/5` | Contradicción `declaracion_vs_evidencia` con ambos IDs. |
| Q05 | Digestivo | Alimento sospechoso y aparición rápida de síntomas | `evaluar_diagnostico/9` | `intoxicacion_alimentaria` primera en `RankingCandidatas`. |
| Q06 | Digestivo | Laboratorio de heces positivo para amebas | `evaluar_diagnostico/9` | `DiagnosticoProbable = amebiasis`; `gastroenteritis_viral` con menor nivel. |
| Q07 | Digestivo | Signo de alarma revelado | `evaluar_alarmas/6` y `recomendar_tratamiento/9` | `RequiereReferencia = si` y `EstadoFarmacia = referencia_prioritaria`. |
| Q08 | Digestivo | Evidencia parcial, con el laboratorio oculto | `explicar_conclusion/8` | Ninguna salida menciona el ID del laboratorio oculto. |
| Q09 | Respiratorio | Alergia del paciente a un medicamento indicado | `recomendar_tratamiento/9` | Medicamento descartado por `alergia`; alternativa con otro `principio_activo`. |
| Q10 | Respiratorio | Síntomas estacionales y exposición a alérgenos; `ev(ev_fiebre, negativo)` | `evaluar_diagnostico/9` | `DiagnosticoProbable = rinitis_alergica`. |
| Q11 | Respiratorio | Una sola evidencia no discriminante | `evaluar_diagnostico/9` | `evidencia_insuficiente` o `empate_clinico`; sin diagnóstico único. |
| Q12 | Respiratorio | Sesión A con evidencia decisiva y sesión B sin ella, intercaladas | `evaluar_diagnostico/9` | El resultado de B es igual al de una sesión nueva sin evidencias. |

Los IDs exactos de evidencias y medicamentos de cada consulta se fijan con las fichas de #9, #23 y #16. El resultado se registra en #31 con el formato de la sección 8.

Las doce consultas están en [consultas_catalogo.plt](../../backend/prolog/tests/consultas_catalogo.plt) y su resultado, en [resultados-pruebas.md](resultados-pruebas.md).

---

## 7. Comprobaciones de CI y entorno

Verifican el entorno donde corren las pruebas. No cuentan en la pirámide.

| ID | Comprobación | Issue | Cómo se ejecuta | Resultado esperado |
|---|---|---|---|---|
| C01 | Compilación de Next.js | [#6][i6], [#7][i7] | Job `frontend (next build)` en cada PR (`npm ci` y `next build` en `frontend/Dockerfile`). | La imagen se construye sin errores. |
| C02 | Migración de PostgreSQL vacío | [#4][i4], [#7][i7] | Job `backend (pytest)`: `alembic upgrade head` sobre una base nueva. Localmente: `docker compose down -v && docker compose up -d --wait`. | `migrate` termina con código 0 y `alembic current` muestra `(head)`, con las tablas `sessions`, `session_actions`, `session_reports` y `multicase_rounds`. |
| C03 | Persistencia tras reiniciar Compose | [#6][i6], [#32][i32] | Guardar un cambio administrativo, ejecutar `docker compose down && docker compose up -d --wait` y repetir la consulta. | El cambio se conserva en el volumen `logic-detective-pgdata` y Prolog lo usa. |
| C04 | PySwip en la imagen final | [#6][i6] | Construcción de la etapa `runtime` del backend. | Imprime `PySwip OK -> [{'X': 2}]`. |
| C05 | Despliegue en la VM | [#32][i32], [#35][i35] | `workflow_dispatch` sobre un SHA aprobado de `main`. | Servicios saludables en la VM, consulta mínima correcta y SHA desplegado registrado. |

---

## 8. Registro de resultados y regresiones

- **Por fila de la matriz:** en #31 se agrega el estado (`pendiente`, `pasa`, `falla`), el resultado obtenido, el enlace a la ejecución de CI y el SHA probado.
- **Reporte final:** separa la distribución por nivel (14/4/2) de la tasa de aciertos del catálogo Q01–Q12, y reporta aparte CT01–CT09.
- **Defectos:** cada defecto se registra como issue enlazado a la prueba que lo detectó. Su corrección agrega una prueba de regresión con ID `R<nn>`, que no altera el conteo de la pirámide.
- **Cambios en la matriz:** se hacen por PR hacia `main`, con la revisión correspondiente. Si cambia una firma del contrato, el mismo PR actualiza las filas afectadas.

[i3]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3
[i4]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/4
[i5]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/5
[i6]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/6
[i7]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/7
[i8]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/8
[i9]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/9
[i10]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/10
[i11]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/11
[i14]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/14
[i15]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/15
[i16]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/16
[i17]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/17
[i18]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/18
[i20]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/20
[i22]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22
[i23]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/23
[i24]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/24
[i28]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/28
[i29]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/29
[i31]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/31
[i32]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/32
[i35]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/35
[i39]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/39
[i40]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/40
[i41]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/41
[i42]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/42
[i43]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/43
[i44]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/44
[i45]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/45
[i46]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/46
[i47]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/47
[i48]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/48
[i49]: https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/49
