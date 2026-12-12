# Contrato de Datos, Sesiones e Inferencia Python–Prolog — Logic Detective

Este documento define el contrato común entre **PostgreSQL / FastAPI (PySwip)** y **SWI-Prolog 9** para el proyecto **Logic Detective: Diagnóstico y Farmacia** (Grupo 1, issue `#3`). Sirve como interfaz compartida para la persistencia y API (`#4`, `#5`, `#11`, `#25`–`#29`), el caso de fiebre y las reglas comunes (`#9`, `#10`, `#20`–`#22`, `#45`), el caso respiratorio y módulo de contradicciones/explicación/pistas (`#16`–`#18`), y el caso digestivo, alarmas y suite automatizada (`#23`, `#24`, `#31`).

Documentos relacionados:
- Alcance y casos clínicos: [alcance.md](alcance.md)
- Matriz de aceptación: [matriz-aceptacion.md](matriz-aceptacion.md)
- Casos de uso y flujos: [cdu/README.md](cdu/README.md)
- JSON de ejemplo mínimo validable: [ejemplos/caso_contrato_ejemplo.json](ejemplos/caso_contrato_ejemplo.json)

---

## 1. Convenciones Globales, Identificadores y Unidades

### 1.1 Identificadores estables (`id`)

Todos los identificadores que cruzan entre JSON, PostgreSQL, PySwip y Prolog deben cumplir el formato de átomo seguro en Prolog:

- **Patrón obligatorio:** `^[a-z][a-z0-9_]*$` (minúsculas ASCII, dígitos y guion bajo; sin espacios, tildes, mayúsculas ni guiones medios).
- **Inmutabilidad:** Al editar un caso o medicamento desde el Módulo Administrativo, los `id` existentes deben conservarse para no romper referencias entre evidencias, reglas y fuentes.
- **Prefijos recomendados por entidad:**

| Entidad | Prefijo sugerido | Ejemplos |
|---|---|---|
| Caso clínico | `caso_` | `caso_demo`, `caso_fiebre_01`, `caso_digestivo_01` |
| Paciente | `pac_` | `pac_demo_01`, `pac_fiebre_01` |
| Candidata | `enf_` o slug clínico | `enf_demo_a`, `dengue`, `influenza`, `covid_19` |
| Evidencia | `ev_` | `ev_fiebre`, `ev_dolor_retroocular`, `ev_prueba_descarte` |
| Antecedente | `ant_` | `ant_viaje_zona_endemica`, `ant_vacunacion_reciente` |
| Declaración | `dec_` | `dec_niega_viaje`, `dec_familiar_viaje` |
| Medicamento | `med_` | `med_acetaminofen_500_tab`, `med_ibuprofeno_400_tab` |
| Sesión | `sesion_` | `sesion_1`, `sesion_a1b2c3d4` |
| Regla | `r_` | `r_demo_comp_a`, `r_comp_dengue_01`, `r_excl_dengue_01` |

### 1.2 Representación explícita de datos clínicos e incompletos

En inferencia clínica no deben colapsarse respuestas negativas, datos desconocidos y campos no aplicables en `null` ni depender únicamente de la ausencia de un hecho en Prolog (*negación por fallo*):

| Contexto | Valores permitidos | Significado operativo |
|---|---|---|
| **Atributos del paciente y antecedentes** (`embarazo`, alergias, condiciones crónicas, `risk_factors[].valor`) | `positivo` | Confirmado presente en el paciente ficticio. |
| | `negativo` | Confirmado ausente o negado con certeza. |
| | `desconocido` | No indagado o sin información disponible todavía; conserva estado pendiente de evaluación (`#20`, `#22`, `#45`). |
| | `no_aplica` | No procede para el perfil del paciente (ej. `embarazo: "no_aplica"` en paciente masculino o fuera de edad fértil). |
| **Evidencias del caso** (`evidences[].resultado`) | `positivo` | Hallazgo o prueba positiva. |
| | `negativo` | Hallazgo ausente o prueba negativa (puede disparar reglas de exclusión). |
| | `inconcluso` | Resultado límite o no concluyente; no confirma ni descarta por sí solo. |
| | `desconocido` / `no_aplica` | Dato aún no disponible o no aplicable al caso. |
| **Visibilidad en sesión** (estado operativo en PostgreSQL) | `oculta` | No consultada en esa sesión; **nunca se envía a Prolog ni a la UI de investigación**. |
| | `revelada` | Descubierta por una acción explícita del usuario en esa sesión; única fuente válida para inferencia. |
| **Dosis y ficha farmacéutica** (`estado_verificacion`, `seguro_embarazo`) | `disponible` / `si` / `no` / `precaucion` / `desconocido` / `no_aplica` | Distingue dato verificado en ficha DailyMed frente a campo pendiente o no aplicable. |

### 1.3 Unidades estandarizadas

Los valores numéricos deben viajar acompañados de su unidad normalizada; cuando no aplica medición numérica (ej. presencia cualitativa de síntoma), se usa `"valor_medido": null` y `"unidad": "no_aplica"`:

| Magnitud | Unidad estándar | Tipo en JSON / Python | Ejemplo |
|---|---|---|---|
| Edad principal | `anios` | `int` (`>= 0`) | `24` (`anios`) |
| Edad pediátrica fina (opcional) | `meses` | `int` (`>= 0`) o `null` | `18` (`meses`) |
| Peso corporal | `kg` | `float` (`> 0`) | `68.0` (`kg`) |
| Temperatura corporal | `C` | `float` | `39.1` (`C`) |
| Evolución temporal | `dias` o `horas` (`dia_inicio` / `orden_temporal`) | `int` (`>= 0`) | `dia_inicio: 1` |
| Dosis y concentración | `mg`, `mg/kg`, `mg/kg/dia`, `mg/5ml`, `mg/dia` | `float` | `400` (`mg`), `1200` (`mg/dia`) |
| Laboratorio / signos vitales | `celulas/uL`, `mmHg`, `lpm`, `rpm`, `%` | `float` / `int` | `92000` (`celulas/uL`) |

---

## 2. Esquema Común de Casos, Catálogo y Sesiones

### 2.1 Caso clínico (`case`, `patient`, `candidates`, `evidences`, `risk_factors`, `statements`)

1. **`case`**:
   - `id` (`string` átomo, requerido), `titulo` (`string`, requerido), `motivo_consulta` (`string`, requerido), `dificultad_sugerida` (`"basico" | "intermedio" | "dificil"`), `activo` (`boolean`).
2. **`patient`**:
   - `id` (`string` átomo), `case_id` (`string` átomo).
   - `edad_anios` (`int | "desconocido"`), `edad_unidad` (`"anios"`), `peso_kg` (`float | "desconocido"`), `peso_unidad` (`"kg"`).
   - `sexo` (`"masculino" | "femenino"`), `embarazo` (`"positivo" | "negativo" | "desconocido" | "no_aplica"`).
   - `alergias[]`: lista de objetos `{ id, tipo, estado }` (con `id` del principio activo o clase farmacológica, ej. `ibuprofeno`, `aines`, `penicilina`) o IDs estables en PostgreSQL cuando el estado es `positivo`.
   - `enfermedades_cronicas[]`: lista de `{ id, estado }` (ej. `asma_bronquial`, `insuficiencia_hepatica`).
   - `medicamentos_actuales[]`: lista de `{ id, estado, dosis?, unidad?, frecuencia_horas? }` referenciando `principio_activo`.
3. **`candidates[]`** (4 candidatas por caso):
   - `id` (`string` átomo), `nombre` (`string`), `complicaciones_asociadas[]` (`string[]` con IDs de complicaciones posibles para `#24`).
4. **`evidences[]`** (≥10 por caso completo: síntomas, signos y pruebas):
   - `id` (`string` átomo), `tipo` (`"sintoma" | "signo" | "prueba"`), `descripcion` (`string`).
   - `resultado` (`"positivo" | "negativo" | "inconcluso" | "desconocido" | "no_aplica"`).
   - `valor_medido` (`float | null`), `unidad` (`string`, `"no_aplica"` si no mide magnitud).
   - `dia_inicio` (`int >= 0`), `orden_temporal` (`int >= 1`), `visible_inicio` (`boolean`), `es_alarma` (`boolean`).
5. **`risk_factors[]`** (antecedentes, ≥5 por caso completo):
   - `id` (`string` átomo), `categoria` (`"epidemiologico" | "patologico" | "farmacologico" | "alimentario" | "ambiental" | "alergico"`), `descripcion` (`string`), `valor` (`"positivo" | "negativo" | "desconocido" | "no_aplica"`), `visible_inicio` (`boolean`).
6. **`statements[]`** (declaraciones del paciente o acompañante, ≥5 por caso completo):
   - `id` (`string` átomo), `fuente` (`"paciente" | "familiar"`), `texto` (`string`), `momento_temporal` (`int >= 1`), `ref_concepto` (`string` átomo compartido para detectar contradicciones en `#17`, ej. `viaje_zona_endemica`), `valor_declarado` (`"positivo" | "negativo" | "desconocido" | "no_aplica"`), `visible_inicio` (`boolean`).

### 2.2 Catálogo farmacéutico (`medications[]`, ≥15 medicamentos en `#21`)

Cada registro del catálogo contiene:
- `id` (`string` átomo, ej. `med_acetaminofen_500_tab`)
- `nombre_comercial_o_generico` (`string`)
- `principio_activo` (`string` átomo clave para alergias, interacciones y búsqueda de alternativas con otro principio activo en `#22`)
- `clase_farmacologica` (`string` átomo, ej. `aine`, `analgesico_antipiretico`, `antibiotico_betalactamico`)
- `presentacion` (`string`), `via` (`"oral" | "intravenosa" | "intramuscular" | "topica" | "inhalatoria"`)
- `indicaciones[]` (`string[]` de `candidate.id` o síntomas aplicables)
- `contraindicaciones[]` (`string[]` de `candidate.id` o `condicion_cronica.id`)
- `interacciones[]` (`string[]` de `principio_activo` o `clase_farmacologica`)
- `edad_min_anios` (`float | null`), `edad_max_anios` (`float | null`), `seguro_embarazo` (`"si" | "no" | "precaucion" | "desconocido"`)
- `dosis_referencia`: `{ valor, unidad, poblacion, frecuencia_horas, max_diario, max_diario_unidad, estado_verificacion }`
- `fuente_dailymed`: `{ url, seccion, fecha_consulta }`

### 2.3 Tablas operativas de sesión en PostgreSQL (`#4`)

Para garantizar persistencia, idempotencia e historial inmutable fuera del motor Prolog:
- `multicase_rounds`: `id`, `created_at`, `status`.
- `sessions`: `id`, `case_id`, `round_id` (nullable), `difficulty`, `hints_limit`, `hints_used`, `status` (`open | closed`), `started_at`, `finished_at`, `duration_seconds`, `score`.
- `session_actions` (bitácora idempotente): `id`, `session_id`, `action_type` (`reveal_evidence | reveal_risk | reveal_statement | request_hint`), `target_id`, `idempotency_key` (nullable), `response_payload` (`JSONB`, nullable), `sequence_order`, `created_at`. La restricción `(session_id, action_type, target_id)` identifica acciones y `(session_id, action_type, idempotency_key)` reconoce reintentos de solicitudes que guardan una respuesta.
- `session_reports`: `id`, `session_id` (unique), `user_diagnosis`, `engine_diagnosis`, `probability_breakdown` (`JSONB`), `activated_rules` (`JSONB`), `recommended_treatments` (`JSONB`), `discarded_medications` (`JSONB`), `referral_required` (`boolean`), `created_at`.

---

## 3. Regla de Contexto, Aislamiento de Sesión e Integración PySwip

Como Uvicorn ejecuta FastAPI con `--workers 1` compartiendo una única instancia de SWI-Prolog por proceso (ver [README.md](../README.md)), **está prohibido mantener estado clínico mutable por sesión dentro de hechos globales de Prolog**.

1. **Aislamiento por paso explícito de contexto:**
   - En cada consulta, FastAPI lee desde PostgreSQL únicamente las evidencias, antecedentes y declaraciones marcadas como **reveladas** para `SesionId` y las pasa como argumento a Prolog (`EvidenciasReveladas` como lista `[ev(IdEvidencia, Valor), ...]`).
   - Las evidencias en estado `oculta` **jamás se incluyen en la lista ni se afirman en el motor**.
   - Dos sesiones concurrentes o consecutivas sobre el mismo caso (`sesion_1` sin revelar y `sesion_2` con evidencia revelada) pasan listas independientes en su propia llamada, haciendo imposible que una sesión altere el diagnóstico, la explicación o la pista de otra.
2. **Materialización limpia en PySwip:**
   - Toda llamada desde Python debe consumir los resultados inmediatamente (`list(prolog.query(...))` sobre predicados deterministas o acotados con `maxresult=1` cuando corresponda) antes de liberar la petición, evitando dejar puntos de retroceso (*choicepoints*) abiertos.
   - Las salidas principales de M1 devuelven **átomos planos** para evitar parseos frágiles de `Functor` en PySwip.
3. **Recarga administrativa (`#11`, `#28`):**
   - Cuando el Administrador modifica un caso o un medicamento en PostgreSQL, el adaptador en FastAPI actualiza los hechos base estáticos/dinámicos del catálogo (o los pasa en el contexto de consulta) sin tocar sesiones cerradas ni sus `session_reports` ya persistidos.

---

## 4. Catálogo de Predicados Públicos (Nombre, Aridad y Salidas)

### 4.1 Contrato Base M1 (`backend/prolog/contrato.pl`) — `#3` y `#5`

Implementado desde M1 para validar el flujo completo FastAPI → PySwip → SWI-Prolog y las pruebas automáticas `plunit` en `backend/prolog/tests/contrato.plt`:

| Predicado y Aridad | Firma | Salida / Comportamiento |
|---|---|---|
| `ping_motor/1` | `ping_motor(-Estado)` | Unifica `Estado = ok_logic_detective`. Verificación rápida de carga del módulo en PySwip (`/health`). |
| `evaluar_candidata/7` | `evaluar_candidata(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, -Estado, -ReglaId, -Motivo)` | Evalúa exclusivamente con `EvidenciasReveladas` (lista de `ev(IdEvidencia, Valor)` donde `Valor ∈ {positivo, negativo, inconcluso, desconocido, no_aplica}`). |

**Estados de salida para `Estado` en `evaluar_candidata/7` (con precedencia determinista):**

1. **`descartada`**: al menos una evidencia revelada activa un criterio de exclusión explícito para `CandidataId` en `CasoId`. Se devuelve antes que cualquier compatibilidad.
2. **`compatible`**: la candidata no fue descartada y `EvidenciasReveladas` satisface todos sus criterios mínimos requeridos.
3. **`evidencia_insuficiente`**: estado por defecto cuando faltan criterios mínimos por revelar o alguna evidencia requerida tiene valor `inconcluso` o `desconocido`.

En los tres casos devuelve átomos planos para `Estado`, `ReglaId` (identificador estable de la regla disparada) y `Motivo` (identificador estable de la razón clínica o falta de evidencia).

---

### 4.2 Catálogo Extendido del Contrato M2–M4 (`#10`, `#17`, `#18`, `#20`, `#22`, `#24`, `#43`, `#45`)

Los módulos que implementen reglas clínicas, contradicciones, pistas, alarmas, farmacia y dosis respetarán las siguientes firmas sin estado mutable por sesión.

#### Formato exacto de términos Prolog de entrada (M2–M4)

Para que FastAPI, el caso respiratorio (`#16`–`#18`), el caso digestivo (`#23`, `#24`) y el caso de fiebre (`#9`, `#10`, `#20`–`#22`, `#45`) compartan exactamente las mismas estructuras en PySwip:

| Argumento de contexto | Estructura Prolog | Dominio de valores |
|---|---|---|
| `EvidenciasReveladas` | Lista de `ev(IdEvidencia, Valor)`; `detectar_contradicciones/5` acepta además `ev(IdEvidencia, Valor, DiaEvidencia)` | `Valor ∈ {positivo, negativo, inconcluso, desconocido, no_aplica}`; `DiaEvidencia` entero `>= 0` |
| `AntecedentesRevelados` | Lista de `ant(IdAntecedente, Valor)` | `Valor ∈ {positivo, negativo, desconocido, no_aplica}` |
| `DeclaracionesReveladas` | Lista de `dec(IdDeclaracion, Fuente, MomentoTemporal, RefConcepto, ValorDeclarado)` | `Fuente ∈ {paciente, familiar}`; `MomentoTemporal` entero `>= 1` o `momento_desconocido`; `RefConcepto` átomo compartido; `ValorDeclarado ∈ {positivo, negativo, desconocido, no_aplica}` |
| `PacienteCtx` | `paciente(EdadAnios, PesoKg, Embarazo, AlergiasPositivas, CronicasPositivas, MedicamentosActuales)` | `EdadAnios` y `PesoKg`: número o `desconocido`; `Embarazo ∈ {positivo, negativo, desconocido, no_aplica}`; las tres listas contienen átomos estables activos |
| `AlarmasActivas` | Lista de `alarma(EvidenciaId, ReglaId)` | Salida de `evaluar_alarmas/6` consumida por `recomendar_tratamiento/9` |

`ev/2` conserva compatibilidad para consumidores existentes. Al llamar a `detectar_contradicciones/5`, FastAPI usa `ev(Id, Valor, DiaInicio)` cuando el día está disponible; con una evidencia heredada `ev/2`, su día se considera desconocido. Para declaraciones, convierte etiquetas con un único día explícito (por ejemplo `dia_2` o `día 2`) a entero; `null`, texto sin día o fechas ambiguas se pasan como `momento_desconocido`, sin inferir una fecha.

#### Firmas de predicados extendidos

| Predicado y Aridad | Issue | Firma y Salidas Esperadas |
|---|---|---|
| `evaluar_compatibilidad_detalle/10` | `#10` | `evaluar_compatibilidad_detalle(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -Estado, -CriteriosCumplidos, -CriteriosFaltantes, -EvidenciasSoporte, -ReglasActivadas)`<br>Devuelve listas de IDs para mostrar qué criterios mínimos faltan y qué evidencias/antecedentes respaldan cada candidata. |
| `evaluar_diagnostico/9` | `#20` | `evaluar_diagnostico(+CasoId, +SesionId, +EvidenciasReveladas, +AntecedentesRevelados, -DiagnosticoProbable, -EstadoDiagnostico, -NivelProbabilidad, -RankingCandidatas, -ReglasActivadas)`<br>`EstadoDiagnostico ∈ {confirmado_probable, empate_clinico, evidencia_insuficiente, todas_descartadas}`; `NivelProbabilidad ∈ {alto, medio, bajo, indeterminado}` (clasificación académica del motor). |
| `detectar_contradicciones/5` | `#17` | `detectar_contradicciones(+CasoId, +SesionId, +DeclaracionesReveladas, +EvidenciasReveladas, -Contradicciones)`<br>Detecta contradicciones `declaracion_vs_declaracion` y `declaracion_vs_evidencia` sobre elementos ya revelados; devuelve lista con tipo, ambos IDs, motivo y `ReglaId`. Compara días cuando están disponibles; no genera contradicción entre días distintos salvo el contraste documentado de Q04: `dec_prueba_previa_negativa` (día 2) frente a `ev_ns1_dengue` positiva (día 3). `ev/2` o un momento desconocido no bastan para inferir una contradicción temporal. |
| `evaluar_alarmas/6` | `#24` | `evaluar_alarmas(+CasoId, +SesionId, +EvidenciasReveladas, -RequiereReferencia, -AlarmasActivas, -Complicaciones)`<br>`RequiereReferencia ∈ {si, no}`; lista reglas de alarma activadas por evidencias reveladas en `positivo` con `es_alarma = true` y complicaciones asociadas. `AlarmasActivas` es una lista ordenada de `alarma(EvidenciaId, ReglaId)`; `Complicaciones`, una lista ordenada de `complicacion(ComplicacionId, CandidataId, ReglaId)`. Una evidencia de alarma sin regla `r_alarm_*` propia usa `r_alarm_ref_prioritaria` sin complicaciones. Acepta `ev/2` y `ev/3`. |
| `explicar_conclusion/8` | `#18` | `explicar_conclusion(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, +AntecedentesRevelados, -ResumenMotivo, -ReglasActivadas, -EvidenciasClave)`<br>Traza conclusión → regla → evidencia revelada. |
| `sugerir_pista/11` | `#18`, `#43` | `sugerir_pista(+CasoId, +SesionId, +Dificultad, +NumeroPista, +EvidenciasReveladas, +AntecedentesRevelados, +DeclaracionesReveladas, -TipoPista, -ObjetivoSugerido, -ReglaId, -MensajeAtom)`<br>La primera solicitud útil (`NumeroPista = 1`) devuelve `orientacion`; desde la segunda devuelve `accion_sugerida` para una acción aún pendiente. Sin pendientes devuelve `sin_pista_disponible`. Solo usa el contexto revelado de la sesión y nunca expone resultados ocultos. |
| `sugerir_pista/10` | `#18` | Mantiene la firma B18 y delega en `/11` como una solicitud de etapa 2 para conservar a los consumidores existentes que esperan una acción sugerida. |
| `recomendar_tratamiento/9` | `#22` | `recomendar_tratamiento(+CasoId, +SesionId, +DiagnosticoId, +PacienteCtx, +AlarmasActivas, -EstadoFarmacia, -Recomendados, -Descartados, -Alternativas)`<br>`EstadoFarmacia ∈ {recomendado, alternativa_recomendada, referencia_prioritaria, sin_opcion_segura, datos_insuficientes}`. Cada elemento en `Descartados` indica medicamento, categoría (`alergia`, `contraindicacion`, `edad`, `embarazo`, `interaccion`, `alarma`), dato del paciente que lo activó y `ReglaId`; cada alternativa usa otro `principio_activo` validado por los mismos filtros. |
| `calcular_dosis/8` | `#45` | `calcular_dosis(+MedicamentoId, +PacienteCtx, -EstadoDosis, -DosisValor, -Unidad, -FrecuenciaHoras, -ReglaId, -Motivo)`<br>`EstadoDosis ∈ {calculada, dato_faltante, fuera_de_alcance, contraindicado}` contrastado contra la ficha documentada del medicamento. |
| `calcular_dosis_detalle/11` | `#45` | `calcular_dosis_detalle(+MedicamentoId, +PacienteCtx, -EstadoDosis, -DosisValor, -Unidad, -FrecuenciaHoras, -ReglaId, -Motivo, -Poblacion, -MaxDiarioTexto, -FuenteUrl)`<br>Extiende `calcular_dosis/8` exponiendo `Poblacion`, el tope diario legible (`MaxDiarioTexto`, o `no_aplica`) y la URL oficial de DailyMed (`FuenteUrl`). |
| `info_fuente_dosis/6` | `#45` | `info_fuente_dosis(+MedicamentoId, -Poblacion, -MaxDiario, -MaxDiarioUnidad, -Presentacion, -FuenteUrl)`<br>Expone metadatos poblacionales, tope diario y referencia SPL para evitar consultas extra desde FastAPI/PySwip. |
| `construir_grafo_sesion/8` | `#44` | `construir_grafo_sesion(+CasoId, +EvidenciasReveladas, +Candidatas, +PacienteCtx, +AlarmasActivas, +IncluirFarmacia, -Nodos, -Enlaces)`<br>Delega en `construir_grafo_sesion_completo/10` sin antecedentes ni diagnóstico objetivo explícito, devolviendo `nodo(Id, Tipo, Subtipo)` y `enlace(OrigenId, DestinoId, TipoRelacion, ReglaId)`. |
| `construir_grafo_sesion_completo/10` | `#44` | `construir_grafo_sesion_completo(+CasoId, +EvidenciasReveladas, +AntecedentesRevelados, +Candidatas, +PacienteCtx, +AlarmasActivas, +DiagObjetivo, +IncluirFarmacia, -Nodos, -Enlaces)`<br>Construye deterministamente el grafo enfermedad–síntoma–medicamento usando exclusivamente hallazgos revelados (y capa farmacéutica solo cuando `IncluirFarmacia == true`). |

#### Extensibilidad `multifile` y puente dinámico PostgreSQL (`db_*`)

Para reutilizar el mismo motor entre los 3 casos base, cambios administrativos y casos importados (`#48`) sin duplicar reglas:

- **`compatibilidad.pl` (`:- multifile`):** `candidata_registrada/2`, `evidencia_cronologia_registrada/3`, `regla_compatibilidad_registrada/6` y `regla_exclusion_registrada/6` (puente hacia `caso_fiebre`, `caso_respiratorio`, `caso_digestivo`, `caso_demo` y hechos importados `user:db_caso/4`, `db_candidata/3`, `db_evidencia/9`, `db_regla_compatibilidad/6`, `db_regla_exclusion/6`).
- **`alarmas.pl` (`:- multifile`):** `regla_alarma_registrada/5` y `evidencia_alarma_registrada/2` (incluye respaldo genérico con `user:db_evidencia/9` cuando `es_alarma = true`).
- **`catalogo_farmacia.pl` (`#28`):** cuando está activo `user:db_catalogo_farmacia_activo/0` sincronizado por `PrologEngine.sync_facts_from_db`, lee `user:db_medicamento/7`, `db_medicamento_indicacion/2`, `db_medicamento_contraindicacion/2`, `db_medicamento_interaccion/2`, `db_medicamento_limites/4`, `db_medicamento_alergia_cruzada/2`, `db_medicamento_dosis/8`, `db_medicamento_dosis_peso/8` y `db_medicamento_fuente/5`; de lo contrario usa los hechos estáticos `static_medicamento_*`.

#### Dosis por peso y edad en el informe (#45)

`PrologEngine.calcular_dosis` carga `dosis.pl` y consulta `calcular_dosis_detalle/11` una vez por medicamento recomendado o alternativo, con el mismo `PacienteCtx` que `recomendar_tratamiento/9`. Al cerrar la sesión, cada medicamento del informe guarda `dosis_calculada` con estos campos:

```json
{"estado": "calculada", "valor": 1000, "unidad": "mg", "frecuencia_horas": 6,
 "poblacion": "adultos_y_adolescentes_12_mas", "max_diario": "3000 mg",
 "regla_id": "r_dosis_estandar_adulto", "motivo": "dosis_estandar_verificada_dailymed",
 "fuente_url": "https://dailymed.nlm.nih.gov/..."}
```

- **Cuando no se calcula:** si `estado` es distinto de `calculada`, `valor`, `unidad` y `frecuencia_horas` quedan en `null`. La pantalla y el PDF muestran "No calculada" con el motivo y la regla.
- **Si falla el cálculo:** el informe se emite igual, solo con `dosis_referencia`.
- **Informes anteriores:** los cerrados antes de esta integración no traen `dosis_calculada`.

#### API de pistas progresivas para consulta (#18, #42, #43)

`POST /sessions/{session_id}/hint` toma el bloqueo de la fila `sessions`.
Primero busca una clave de reintento ya guardada y devuelve su respuesta;
para una clave nueva comprueba el estado abierto y calcula la etapa desde las filas
`session_actions.action_type = request_hint`. Si existe una acción pendiente,
registra una pista útil con `target_id = pista_<numero>` e incrementa
`sessions.hints_used` en la misma transacción. `hints_limit` procede de la
sesión persistida (`facil = 5`, `normal = 3`, `dificil = 1`). La clave compuesta
`(session_id, action_type, target_id)` permite registrar solicitudes
intencionales distintas (`pista_1`, `pista_2`, …) y el número de filas alimenta
la puntuación O02 sin aplicar otro descuento en el endpoint.

El cliente envía `{"idempotency_key":"<uuid de solicitud>"}`. La clave y la
respuesta JSON completa se guardan en la fila `request_hint`, junto al contador,
antes del mismo `COMMIT`. Repetir esa clave en la sesión devuelve la respuesta
persistida, incluso si la primera respuesta se perdió, y no vuelve a ejecutar
Prolog ni a descontar puntos. Un clic intencional nuevo usa una clave nueva y
puede avanzar al siguiente número. El cliente conserva la clave en `sessionStorage`
hasta recibir una respuesta válida; el cuerpo se propaga por Next.js a FastAPI.

La primera pista útil orienta sin nombrar una acción; desde la segunda,
`sugerir_pista/11` sugiere una acción pendiente y devuelve una etiqueta neutral.
La sugerencia no se ejecuta hasta que el usuario pulsa «Solicitar esta acción».
La respuesta incluye `estado_pista ∈ {pista_disponible, cupo_agotado,
sin_acciones_pendientes}`, `numero_pista`, `hints_used`, `hints_limit`,
`hints_remaining` y la `puntuacion` calculada desde la bitácora. Agotar el cupo
o no tener acciones pendientes devuelve HTTP 200 sin consumir otra unidad. Una
sesión cerrada conserva HTTP 409. Un error de Prolog o de persistencia revierte
la transacción completa.

Primera pista útil:

```json
{
  "session_id": "<uuid>",
  "estado_pista": "pista_disponible",
  "tipo_pista": "orientacion",
  "numero_pista": 1,
  "hints_used": 1,
  "hints_limit": 3,
  "hints_remaining": 2,
  "objetivo_sugerido": null,
  "regla_id": "r_pista_orientacion",
  "mensaje": "Relaciona el motivo de consulta con los hallazgos que ya revelaste y decide qué dato adicional puede ayudarte a distinguir las posibilidades.",
  "accion_sugerida": null,
  "puntuacion": {
    "puntaje": 90.0,
    "puntaje_investigacion": 90,
    "preguntas": 0,
    "pruebas": 0,
    "pistas": 1,
    "factor_resultado": null
  }
}
```

Segunda pista con una acción pendiente:

```json
{
  "session_id": "<uuid>",
  "estado_pista": "pista_disponible",
  "tipo_pista": "accion_sugerida",
  "numero_pista": 2,
  "hints_used": 2,
  "hints_limit": 3,
  "hints_remaining": 1,
  "objetivo_sugerido": "ev_fiebre_alta",
  "regla_id": "r_pista_accion_pendiente",
  "mensaje": "Explora una acción pendiente para reunir más información del expediente.",
  "accion_sugerida": {
    "action_type": "revelar_evidencia",
    "target_id": "ev_fiebre_alta",
    "etiqueta_accion": "Evaluar signo: Fiebre alta"
  },
  "puntuacion": {
    "puntaje": 80.0,
    "puntaje_investigacion": 80,
    "preguntas": 0,
    "pruebas": 0,
    "pistas": 2,
    "factor_resultado": null
  }
}
```

El cupo agotado y la ausencia de acciones pendientes se distinguen por
`estado_pista`; ninguno registra otra acción:

```json
{
  "session_id": "<uuid>",
  "estado_pista": "cupo_agotado",
  "tipo_pista": "sin_pista_disponible",
  "numero_pista": null,
  "hints_used": 1,
  "hints_limit": 1,
  "hints_remaining": 0,
  "objetivo_sugerido": null,
  "regla_id": "r_pista_cupo_agotado",
  "mensaje": "Agotaste el cupo de pistas de esta sesión.",
  "accion_sugerida": null,
  "puntuacion": {
    "puntaje": 90.0,
    "puntaje_investigacion": 90,
    "preguntas": 0,
    "pruebas": 0,
    "pistas": 1,
    "factor_resultado": null
  }
}
```

Sin acciones pendientes se devuelve `estado_pista = sin_acciones_pendientes`,
`regla_id = r_pista_sin_disponible` y el mismo `hints_used` vigente. Un error de
Prolog o `COMMIT` no deja una fila `request_hint` ni aumenta `hints_used`.

`SessionDetailResponse.evaluacion_prolog[]` conserva los campos previos y añade
`evidencias_clave`, los IDs de evidencias reveladas que Prolog usó para la
explicación. `explicacion` contiene el resumen del estado y motivo devuelto por
`explicar_conclusion/8`; `reglas_activadas` y `evidencias_clave` identifican la
trazabilidad visible en la pantalla de consulta. Con evidencia insuficiente, el
resumen no anticipa criterios ni hallazgos ocultos.

#### API de alarmas y complicaciones (#24)

El estado de la sesión (`GET /sessions/{session_id}` y la respuesta de cada
acción) y el informe (`POST /sessions/{session_id}/finish` y
`GET /sessions/{session_id}/report`) incluyen la salida de `evaluar_alarmas/6`
calculada con la evidencia revelada de esa sesión:

```json
{
  "requiere_referencia": true,
  "alarmas": [
    {"evidencia_id": "ev_deshidratacion_alarma", "regla_id": "r_alarm_intox_deshidratacion"}
  ],
  "complicaciones": [
    {"complicacion_id": "deshidratacion_moderada_grave", "candidata_id": "intoxicacion_alimentaria", "regla_id": "r_alarm_intox_deshidratacion"}
  ]
}
```

En el informe, la referencia sigue en `referral_required` (ahora calculada por
Prolog) y las reglas de alarma se agregan a `activated_rules`.

### 4.3 Convención de IDs estables de reglas (`ReglaId`)

| Prefijo | Dominio | Ejemplos |
|---|---|---|
| `r_demo_*` | Reglas de contrato M1 | `r_demo_comp_a`, `r_demo_excl_a`, `r_demo_insuf` |
| `r_comp_*` | Compatibilidad y criterios mínimos | `r_comp_dengue_criterio_min`, `r_comp_influenza_01` |
| `r_excl_*` | Criterios de exclusión clínica | `r_excl_dengue_ns1_neg`, `r_excl_faringitis_01` |
| `r_prob_*` | Jerarquía y desempate diagnóstico | `r_prob_diagnostico_unico`, `r_prob_empate` |
| `r_contr_*` | Contradicciones clínicas | `r_contr_dec_vs_dec`, `r_contr_dec_vs_ev` |
| `r_alarm_*` | Síntomas de alarma y referencia prioritaria | `r_alarm_hemorragia_dengue`, `r_alarm_ref_prioritaria` |
| `r_pista_*` | Generación y cupo de pistas progresivas | `r_pista_orientacion`, `r_pista_accion_pendiente`, `r_pista_sin_disponible`, `r_pista_cupo_agotado` |
| `r_farm_*` | Indicación, descarte y alternativa farmacéutica | `r_farm_desc_alergia`, `r_farm_desc_aine_dengue`, `r_farm_alt_acetaminofen` |
| `r_dosis_*` | Cálculo académico de dosis y límites | `r_dosis_banda_peso_pediatrica`, `r_dosis_peso_mg_kg`, `r_dosis_estandar_adulto`, `r_dosis_dato_faltante_peso`, `r_dosis_dato_faltante_edad`, `r_dosis_fuera_alcance_edad_peso`, `r_dosis_ficha_parcial_pendiente`, `r_dosis_contraindicado_perfil`, `r_dosis_medicamento_no_registrado` |

---

## 5. Ejemplos Reproducibles Entrada / Salida (M1)

Los datos completos del caso mínimo están en [ejemplos/caso_contrato_ejemplo.json](ejemplos/caso_contrato_ejemplo.json).

### 5.1 Sin evidencia revelada (`sesion_1`)

**Consulta Prolog / PySwip:**
```prolog
evaluar_candidata(caso_demo, sesion_1, enf_demo_a, [], Estado, ReglaId, Motivo).
```

**Salida esperada en Python (`PySwip`):**
```python
[{'Estado': 'evidencia_insuficiente', 'ReglaId': 'r_demo_insuf', 'Motivo': 'faltan_evidencias_reveladas'}]
```

### 5.2 Con evidencia revelada compatible (`sesion_2`, sin alterar `sesion_1`)

**Consulta Prolog / PySwip:**
```prolog
evaluar_candidata(
    caso_demo,
    sesion_2,
    enf_demo_a,
    [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)],
    Estado,
    ReglaId,
    Motivo
).
```

**Salida esperada en Python (`PySwip`):**
```python
[{'Estado': 'compatible', 'ReglaId': 'r_demo_comp_a', 'Motivo': 'cumple_criterios_minimos'}]
```

### 5.3 Con criterio de exclusión revelado (`sesion_3`)

**Consulta Prolog / PySwip:**
```prolog
evaluar_candidata(
    caso_demo,
    sesion_3,
    enf_demo_a,
    [ev(ev_prueba_descarte, negativo)],
    Estado,
    ReglaId,
    Motivo
).
```

**Salida esperada en Python (`PySwip`):**
```python
[{'Estado': 'descartada', 'ReglaId': 'r_demo_excl_a', 'Motivo': 'criterio_exclusion_ev_prueba_descarte'}]
```

### 5.4 Verificación mínima desde Python con PySwip (`#5`) y SWI-Prolog

> **Nota sobre trazabilidad en `#21`:** En [ejemplos/caso_contrato_ejemplo.json](ejemplos/caso_contrato_ejemplo.json), el campo `fuente_dailymed.url` usa la portada general de DailyMed únicamente como ejemplo estructural del contrato; al poblar el catálogo real de ≥15 medicamentos en `#21`, cada ficha deberá enlazar a su documento específico.

```python
from pyswip import Prolog

prolog = Prolog()
# Ejecutar desde backend/ (o dentro del contenedor Docker de backend).
# Si se ejecuta desde la raíz del repositorio, usar "backend/prolog/contrato.pl".
prolog.consult("prolog/contrato.pl")

ping = list(prolog.query("ping_motor(Estado)"))
res_insuf = list(
    prolog.query(
        "evaluar_candidata(caso_demo, sesion_1, enf_demo_a, [], Estado, ReglaId, Motivo)"
    )
)
res_comp = list(
    prolog.query(
        "evaluar_candidata(caso_demo, sesion_2, enf_demo_a, "
        "[ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)], "
        "Estado, ReglaId, Motivo)"
    )
)
```

**Verificación directa desde terminal con `swipl` (desde la raíz del repositorio):**

```bash
swipl -s backend/prolog/contrato.pl \
  -g "evaluar_candidata(caso_demo, sesion_2, enf_demo_a, [ev(ev_fiebre, positivo), ev(ev_dolor_retroocular, positivo)], E, R, M), writeln(resultado(E, R, M))" \
  -t halt

swipl -g run_tests -t halt backend/prolog/tests/contrato.plt
```

---

## 6. Implementación Ejecutable y Pruebas Automatizadas

La implementación reproducible de este contrato y su batería `plunit` se versionan en el siguiente commit bajo:
- `backend/prolog/contrato.pl`
- `backend/prolog/tests/contrato.plt` (detectado automáticamente por el job `prolog (plunit)` de [ci.yml](../.github/workflows/ci.yml)).

## 7. Vista administrativa de hechos activos (B19)

`GET /admin/knowledge-base` consulta los predicados `db_*` que ya están
cargados en SWI-Prolog. No vuelve a cargar PostgreSQL durante la lectura; una
edición solo aparecerá después de que el flujo administrativo ejecute
`prolog_engine.sync_facts_from_db(db)`.

La respuesta agrupa los hechos por `caso_id` y categoría. Pacientes y candidatas
devuelven identificadores; evidencias incluyen identificador, tipo y orden;
antecedentes incluyen identificador y categoría; declaraciones incluyen
identificador, fuente y concepto. No devuelve resultados de pruebas, valores de
antecedentes o declaraciones, texto clínico ni datos demográficos. Cada categoría
por caso incluye `estado` (`integrada` o `no_integrada`) y `hechos`.

El catálogo farmacéutico se devuelve una sola vez en el campo global
`catalogo_farmacia`, separado de los casos. El adaptador carga el módulo B21
`backend/prolog/catalogo_farmacia.pl` en SWI-Prolog y consulta
`catalogo_farmacia:medicamento_catalogo/7` con `Activo=true`. Cada hecho incluye
`id`, `nombre`, `principio_activo`, `clase_farmacologica`, `presentacion`, `via`
y `activo`. La lectura consulta el motor activo y no vuelve a sincronizar la
base de datos.

FastAPI exige `Authorization: Bearer <ADMIN_API_TOKEN>` en todas las rutas
`/admin/*` y devuelve `401` si falta o no coincide. Si el secreto no está
configurado o tiene menos de 32 bytes, la API falla cerrada con `503`. El login
`POST /api/admin/session` valida usuario y contraseña de demo en código
server-only; no devuelve esas credenciales ni las guarda en almacenamiento web.
Cuando son correctas, Next.js emite `logic_detective_admin`, una cookie
HttpOnly, SameSite Strict, Path `/`, Secure en producción y con duración de ocho
horas, firmada mediante HMAC por el servidor. El layout server-side protege
todas las páginas `/admin`; el proxy vuelve a validar la cookie antes de agregar
el Bearer al request hacia FastAPI. `DELETE /api/admin/session` cierra la sesión
y borra tanto la cookie nueva como la cookie con alcance `/api/admin` que emitía
B19. Las páginas públicas de consulta no requieren autenticación.

`ADMIN_API_TOKEN` sigue siendo secreto de runtime para la firma HMAC y la
autorización backend; Compose lo inyecta al backend y frontend de servidor, no
es una variable `NEXT_PUBLIC_*` ni un argumento de build. La cookie queda
marcada `Secure` en producción; solo se desactiva para pruebas locales por HTTP
con `ADMIN_COOKIE_SECURE=false`. Puede guardarse en `.env` (ignorado por Git),
generado con `openssl rand -hex 32`. El despliegue usa Docker Compose en una VM
de Compute Engine; el secreto vive en el entorno de ejecución y el acceso Docker
a la VM se restringe a operadores de confianza. El CI genera un secreto efímero
por corrida.

La interfaz solo enlaza esta vista desde Administración y el flujo normal de
consulta no solicita su endpoint. La respuesta incluye
`control_acceso: "token_compartido"`.
