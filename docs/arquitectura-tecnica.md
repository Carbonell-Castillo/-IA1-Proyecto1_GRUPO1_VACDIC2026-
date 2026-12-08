# Arquitectura Técnica y Modelo de Sesión — Logic Detective (Issue #4)

Este documento describe la arquitectura técnica de implementación de **Logic Detective: Diagnóstico y Farmacia**, el modelo de datos y sesión en PostgreSQL, las garantías de concurrencia/aislamiento para SWI-Prolog vía PySwip y los contratos base de la API REST.

Complementa la visión empresarial de [alcance.md](alcance.md) y sirve como base de implementación junto con los diagramas y mockups del repositorio:
- Arquitectura técnica: [05-arquitectura-tecnica.png](diagramas/05-arquitectura-tecnica.png)
- Modelo Entidad–Relación: [06-modelo-er.png](diagramas/06-modelo-er.png)
- Secuencia de consulta clínica: [07-secuencia-consulta.png](diagramas/07-secuencia-consulta.png)
- Secuencia de administración: [08-secuencia-admin.png](diagramas/08-secuencia-admin.png)
- Especificación y mockups de vistas: [especificacion-vistas.md](mockups/especificacion-vistas.md)

---

## 1. Vista por Capas, Contenedores y Redes

De acuerdo con [docker-compose.yml](../docker-compose.yml), [backend/Dockerfile](../backend/Dockerfile) y [frontend/Dockerfile](../frontend/Dockerfile), la solución se despliega en una VM de Google Cloud (Compute Engine) mediante Docker Compose con cuatro servicios y dos redes aisladas:

| Capa / Servicio | Imagen / Runtime | Puerto / Exposición | Responsabilidad |
|---|---|---|---|
| **Frontend (`frontend`)** | **Next.js (App Router, `output: "standalone"`)**, TypeScript, Tailwind CSS y **Cytoscape.js** sobre `node:22-alpine` | `3000` (público en red `web`) | Renderiza las pantallas de inicio, investigación progresiva, informe/historial/multicaso, administración y grafo interactivo. Consume la API desde el servidor mediante `API_URL=http://backend:8000`. |
| **Backend API (`backend`)** | **FastAPI**, Python 3.11, **Uvicorn (`--workers 1`)**, Pydantic, **PySwip**, SQLAlchemy (`psycopg` v3), Alembic y **ReportLab** sobre `python:3.11-slim-bookworm` | `127.0.0.1:8000` (expuesto localmente para depuración; interno en `web` y `data`) | Valida solicitudes, gestiona sesiones y bitácora, construye el contexto visible de cada sesión para Prolog, ejecuta migraciones vía `migrate` y genera PDFs con ReportLab. Expone `GET /health` para el `HEALTHCHECK`. |
| **Motor lógico (embebido)** | **SWI-Prolog 9** (`swi-prolog-nox`, `libswipl` + `plunit`) | Embebido en el proceso `backend` (`backend/prolog/`) | Evalúa compatibilidades, descartes, contradicciones, alarmas, complicaciones, probabilidades, pistas, diagnóstico más probable, dosis y tratamiento seguro. |
| **Migraciones (`migrate`)** | Misma imagen `runtime` del `backend` | Sin puerto (`restart: "no"`) | Ejecuta `alembic upgrade head` sobre `db` antes de habilitar `backend`. |
| **Persistencia (`db`)** | **PostgreSQL 17.12** (`postgres:17.12-alpine`) con volumen `logic-detective-pgdata` (`pgdata`) | `5432` (solo red interna `data`, sin publicación al host) | Almacena casos clínicos, pacientes, catálogo farmacéutico, rondas multicaso, sesiones, bitácora de acciones e informes finales. |

### Aislamiento de redes en Docker Compose
- **Red `web`:** conecta `frontend` ↔ `backend`. El navegador solo interactúa con Next.js; Next.js consume FastAPI a través de `http://backend:8000`.
- **Red `data` (`internal: true`):** conecta exclusivamente `db`, `migrate` y `backend`, sin salida a Internet y sin acceso directo desde `frontend`.

---

## 2. Límite Estricto de Responsabilidades

1. **100 % de la inferencia clínica y farmacéutica vive en SWI-Prolog 9:** compatibilidad por síntomas/antecedentes/cronología, criterios mínimos, exclusiones, contradicciones, síntomas de alarma, complicaciones, nivel de probabilidad, pistas, diagnóstico más probable, tratamiento seguro, dosis ajustada por peso/edad y explicación por reglas activadas.
2. **Prohibido duplicar lógica clínica en Python:** FastAPI **nunca** decide un diagnóstico, descarte ni recomendación terapéutica mediante condicionales `if` en Python; actúa únicamente como orquestador, validador de esquemas y capa de persistencia.
3. **Cero fuga de información en investigación progresiva:** FastAPI filtra y oculta todo dato no revelado de la sesión (`evidences`, `risk_factors`, `statements`, diagnóstico esperado y grafo Cytoscape.js) tanto en los payloads REST como en los hechos enviados a Prolog.

---

## 3. Concurrencia y Aislamiento de PySwip

PySwip enlaza `libswipl` dentro del proceso Python, por lo que mantiene un único motor SWI-Prolog por proceso. Para evitar corrupción de estado, bloqueos o contaminación entre sesiones concurrentes:

- **Proceso único:** Uvicorn corre obligatoriamente con `--workers 1` (configurado en [backend/Dockerfile](../backend/Dockerfile#L60)).
- **Exclusión mutua:** toda consulta a `Prolog` desde FastAPI se protege con un `threading.Lock` centralizado en el adaptador PySwip.
- **Materialización completa:** los iteradores devueltos por `prolog.query(...)` se consumen inmediatamente con `list(...)` antes de liberar el lock y antes de lanzar otra consulta.
- **Normalización de átomos:** los identificadores y valores persistidos se normalizan a átomos seguros de Prolog (minúsculas, guiones bajos, sin espacios ni tildes) o cadenas escapadas explícitamente.
- **Evaluación sin estado por sesión (acordada en `#3`):** en lugar de mutar hechos globales por usuario durante la investigación, FastAPI envía únicamente la lista de evidencias reveladas de esa sesión hacia predicados puros como:
  ```prolog
  evaluar_candidata(+CasoId, +SesionId, +CandidataId, +EvidenciasReveladas, -Estado, -ReglaId, -Motivo)
  ```
  De este modo, dos sesiones simultáneas nunca se contaminan y las evidencias ocultas jamás entran en la evaluación de Prolog.
- **Sincronización administrativa:** cuando el Administrador crea o edita casos o medicamentos en PostgreSQL, FastAPI recarga los hechos base vigentes de forma atómica bajo el mismo `threading.Lock`, reflejando los cambios de inmediato y al reiniciar Compose.

---

## 4. Modelo de Datos y Matriz de Lectura/Escritura (11 Tablas)

El esquema relacional definido en [06-modelo-er.png](diagramas/06-modelo-er.png) consta de **11 tablas**:

### Convenciones transversales del modelo
- **Claves compuestas por caso:** `candidates`, `evidences`, `risk_factors` y `statements` usan clave primaria compuesta `(case_id, id)` con `FK` hacia `cases.id`, preservando los `id` de dominio al editar desde administración.
- **Valores explícitos tri-estado / cuaternarios:** se prohíbe usar `NULL` ambiguo para estados clínicos; se usan explícitamente `"negativo"`, `"desconocido"` o `"no_aplica"` (por ejemplo, `patients.embarazo` y `risk_factors.valor`).
- **Idempotencia en bitácora (`session_actions`):** la restricción única compuesta `UQ1 (session_id, action_type, target_id)` evita duplicar acciones cuando el cliente reintenta una petición, y `sequence_order` garantiza el orden cronológico exacto.

### Matriz de tablas y responsabilidades

| Tabla | Clave / Campos clave | Quién escribe | Quién lee | Propósito |
|---|---|---|---|---|
| `cases` | `id` (PK slug), `titulo`, `motivo_consulta`, `dificultad_sugerida`, `activo`, `created_at`, `updated_at` | Seed inicial, Admin (`POST/PUT /admin/cases`) | Inicio, Consulta, Admin | Catálogo de casos clínicos configurables. |
| `patients` | `id` (PK UUID), `case_id` (FK, AK), `edad_anios`, `peso_kg`, `sexo`, `embarazo`, `alergias` (JSONB), `enfermedades_cronicas` (JSONB), `medicamentos_actuales` (JSONB) | Seed inicial, Admin | Consulta, Prolog, Admin | Perfil base del paciente ficticio (1:1 con `cases`). |
| `candidates` | `(case_id, id)` (PK), `nombre`, `complicaciones_asociadas` (JSONB) | Seed inicial, Admin | Consulta, Prolog, Admin | Las 4 enfermedades candidatas por caso y sus complicaciones. |
| `evidences` | `(case_id, id)` (PK), `tipo`, `descripcion`, `resultado`, `valor_medido`, `unidad`, `dia_inicio`, `orden_temporal`, `visible_inicio`, `es_alarma` | Seed inicial, Admin | Consulta (filtrado por visibilidad), Admin | Síntomas, signos y pruebas revelables progresivamente. |
| `risk_factors` | `(case_id, id)` (PK), `categoria`, `descripcion`, `valor`, `visible_inicio` | Seed inicial, Admin | Consulta (filtrado por visibilidad), Admin | Antecedentes y factores de riesgo del caso. |
| `statements` | `(case_id, id)` (PK), `fuente`, `texto`, `momento_temporal`, `ref_concepto`, `valor_declarado`, `visible_inicio` | Seed inicial, Admin | Consulta (filtrado por visibilidad), Admin | Declaraciones de paciente/familiar para detectar contradicciones. |
| `medications` | `id` (PK slug), `nombre_comercial_o_generico`, `principio_activo`, `presentacion`, `via`, `indicaciones` (JSONB), `contraindicaciones` (JSONB), `interacciones` (JSONB), `edad_min_anios`, `edad_max_anios`, `seguro_embarazo`, `dosis_referencia` (JSONB), `fuente_dailymed` (JSONB), `activo` | Seed inicial, Admin (`POST/PUT /admin/medications`) | Prolog, Informe, Admin | Catálogo farmacéutico (`>= 15` medicamentos) con listas de IDs para inferencia. |
| `multicase_rounds` | `id` (PK UUID), `status`, `created_at` | Inicio de ronda multicaso | Multicaso, Estadísticas | Agrupa múltiples `sessions` en rondas encadenadas (`#49`). |
| `sessions` | `id` (PK UUID), `case_id` (FK), `round_id` (FK nullable), `difficulty`, `hints_limit`, `hints_used`, `status`, `started_at`, `finished_at`, `duration_seconds`, `score` | Módulo de consulta (`POST /sessions`, `POST /sessions/{id}/finish`) | Consulta, Historial, Multicaso | Estado aislado de investigación y temporizador persistente. |
| `session_actions` | `id` (PK UUID), `session_id` (FK, UQ1), `action_type` (UQ1), `target_id` (UQ1), `sequence_order`, `created_at` | Módulo de consulta (`POST /sessions/{id}/actions`) mientras `status != closed` | Consulta, Bitácora, Prolog | Bitácora idempotente de evidencias reveladas y pistas solicitadas. |
| `session_reports` | `id` (PK UUID), `session_id` (FK, AK), `user_diagnosis`, `engine_diagnosis`, `probability_breakdown` (JSONB), `activated_rules` (JSONB), `recommended_treatments` (JSONB), `discarded_medications` (JSONB), `referral_required`, `created_at` | Cierre de sesión (`POST /sessions/{id}/finish`) | Informe final, Historial, PDF | Snapshot inmutable del diagnóstico, reglas y farmacia al cerrar. |

---

## 5. Modelo de Sesión y Flujos Principales

1. **Investigación y cierre ([07-secuencia-consulta.png](diagramas/07-secuencia-consulta.png)):**
   - Al iniciar en `/`, `POST /sessions` crea el registro en `sessions` con `started_at`, `difficulty` y `hints_limit`, devolviendo únicamente el paciente base y los elementos con `visible_inicio = true`.
   - Cada acción (`revelar evidencia/antecedente/declaración` o `pedir pista`) ejecuta `POST /sessions/{id}/actions`, verifica que la sesión esté abierta, inserta de forma idempotente en `session_actions`, reconstruye únicamente las evidencias reveladas de esa sesión, consulta a SWI-Prolog bajo `threading.Lock` y devuelve las inferencias actualizadas sin exponer elementos ocultos.
   - Al emitir el diagnóstico final (`POST /sessions/{id}/finish`), Prolog calcula el diagnóstico más probable, reglas activadas, tratamiento seguro, dosis y descartes; se fijan `finished_at`, `duration_seconds` y `status = closed`, se congela la bitácora y se persiste `session_reports`.
2. **Administración y sincronización ([08-secuencia-admin.png](diagramas/08-secuencia-admin.png)):**
   - El Administrador consulta y modifica casos (`/admin/cases`) o medicamentos (`/admin/medications`).
   - FastAPI valida tipos, enums y referencias; ante error devuelve detalle por campo sin mutar la BD; ante éxito persiste transaccionalmente preservando IDs y recarga los hechos vigentes en SWI-Prolog.

---

## 6. Rutas Base Planificadas de la API (FastAPI)

| Grupo | Endpoint | Propósito |
|---|---|---|
| **Salud** | `GET /health` | Verificación de vida del contenedor `backend` (`{"status": "ok"}`). |
| **Casos** | `GET /cases` | Listado público de casos activos (solo metadatos seguros, sin ocultos). |
| **Sesiones e Investigación** | `POST /sessions` | Inicia una sesión aislada (directa, aleatoria o asociada a `round_id`). |
| | `GET /sessions/{id}` | Recupera estado de sesión, reloj persistente, bitácora y solo evidencias visibles. |
| | `POST /sessions/{id}/actions` | Registra revelación o pista en `session_actions` y reevalúa con Prolog. |
| | `POST /sessions/{id}/finish` | Emite diagnóstico final, cierra sesión, congela reloj y persiste `session_reports`. |
| | `GET /sessions/{id}/report` | Devuelve el informe final persistido (rechaza si la sesión sigue abierta). |
| | `GET /sessions/{id}/report/pdf` | Genera y descarga el informe final en PDF mediante ReportLab. |
| | `GET /sessions/{id}/graph` | Devuelve nodos/aristas para Cytoscape.js desde Prolog, limitado a evidencias visibles. |
| **Administración** | `GET/POST/PUT /admin/cases` | Listado, creación y edición transaccional de casos, pacientes y elementos (más importación JSON/CSV). |
| | `GET/POST/PUT /admin/medications` | Listado, creación y edición del catálogo farmacéutico y recarga en Prolog. |
| | `GET /admin/knowledge-base` | Inspección en solo lectura de los hechos activos cargados en SWI-Prolog (`#19`). |
