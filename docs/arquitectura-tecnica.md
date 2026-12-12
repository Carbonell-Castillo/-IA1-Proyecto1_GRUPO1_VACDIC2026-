# Arquitectura Técnica y Modelo de Sesión — Logic Detective (Issue #4)

Este documento describe la arquitectura técnica de implementación de **Logic Detective: Diagnóstico y Farmacia**, el modelo de datos y sesión en PostgreSQL, las garantías de concurrencia/aislamiento para SWI-Prolog vía PySwip y los contratos base de la API REST.

Complementa la visión empresarial de [alcance.md](alcance.md). Describe los componentes presentes en el código, sus límites y la persistencia; incluye los diagramas versionados del sistema y la especificación de [casos de uso](cdu/README.md). La evolución visual del tablero está en [evolucion-milestones.md](evidencias/kanban/evolucion-milestones.md). Los mockups de interfaz están en [especificacion-vistas.md](mockups/especificacion-vistas.md); representan diseño de pantallas, no componentes adicionales implementados.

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

1. **Las reglas de inferencia clínica y farmacéutica viven en SWI-Prolog 9:** compatibilidad por síntomas/antecedentes/cronología, criterios mínimos, exclusiones, contradicciones, alarmas, complicaciones, probabilidades, pistas, diagnóstico más probable, filtros farmacológicos, dosis por peso/edad y explicación por reglas activadas.
2. **Python no sustituye las reglas clínicas de Prolog:** FastAPI orquesta predicados, valida esquemas y persiste resultados. Al cerrar, aplica una barrera de contrato: solo solicita evaluación farmacéutica cuando Prolog devuelve `confirmado_probable` para una candidata del caso. El diagnóstico escrito por el usuario, por sí solo, no habilita recomendaciones. Las alarmas conservan la ruta de referencia prioritaria. La condición valida el estado de salida; no calcula diagnósticos ni reemplaza reglas clínicas en Python.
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
   - Al emitir el diagnóstico final (`POST /sessions/{id}/finish`), FastAPI entrega a Prolog el contexto revelado y el diagnóstico ingresado; Prolog devuelve diagnóstico, reglas y alarmas. La API solo solicita evaluación farmacéutica si el diagnóstico está confirmado por Prolog y pertenece al caso; las alarmas conservan la referencia prioritaria. Se fijan `finished_at`, `duration_seconds` y `status = closed`, se congela la bitácora y se persiste el snapshot en `session_reports`.
2. **Administración y sincronización ([08-secuencia-admin.png](diagramas/08-secuencia-admin.png)):**
   - El Administrador consulta y modifica casos (`/admin/cases`) o medicamentos (`/admin/medications`).
   - FastAPI valida tipos, enums y referencias; ante error devuelve detalle por campo sin mutar la BD; ante éxito persiste transaccionalmente preservando IDs y recarga los hechos vigentes en SWI-Prolog.

---

## 6. Rutas REST implementadas (FastAPI)

| Grupo | Endpoint | Propósito |
|---|---|---|
| **Salud** | `GET /health` | Verificación de vida del contenedor `backend` (`{"status": "ok"}`). |
| **Casos** | `GET /cases` | Listado público de casos activos (solo metadatos seguros, sin ocultos). |
| **Sesiones e Investigación** | `POST /sessions` | Inicia una sesión aislada (directa, aleatoria o asociada a `round_id`). |
| | `GET /sessions?status={open\|closed}` | Lista sesiones; el filtro por estado permite al historial recuperar solo sesiones cerradas. |
| | `GET /sessions/{id}` | Recupera estado de sesión, reloj persistente, bitácora y solo evidencias visibles. |
| | `POST /sessions/{id}/hint` | Solicita una pista progresiva con idempotencia y cupo persistido. |
| | `GET /sessions/{id}/actions` | Devuelve la bitácora de acciones de la sesión. |
| | `POST /sessions/{id}/actions` | Registra una revelación en `session_actions` y reevalúa con Prolog. |
| | `POST /sessions/{id}/finish` | Emite diagnóstico final, cierra sesión, congela reloj y persiste `session_reports`. |
| | `GET /sessions/{id}/report` | Devuelve el informe final persistido (rechaza si la sesión sigue abierta). |
| | `GET /sessions/{id}/report/pdf` | Genera y descarga el informe final en PDF mediante ReportLab. |
| | `GET /sessions/{id}/graph` | Devuelve nodos/aristas para Cytoscape.js desde Prolog, limitado a evidencias visibles. |
| **Administración** | `GET/POST/PUT /admin/cases` | Listado, creación y edición transaccional de casos, pacientes y elementos (más importación JSON/CSV). |
| | `POST /admin/cases/import` | Valida e importa un caso JSON o CSV dentro de una transacción. |
| | `GET/POST/PUT /admin/medications` | Listado, creación y edición del catálogo farmacéutico y recarga en Prolog. |
| | `GET /admin/knowledge-base` | Inspección en solo lectura de los hechos activos cargados en SWI-Prolog (`#19`). |
| **Prolog** | `GET /prolog/ping`, `POST /prolog/evaluar` | Comprueba el motor y expone la evaluación de compatibilidad mediante el contrato Python–Prolog. |
| **Rondas** | `POST/GET /rounds`, `GET /rounds/{id}`, `POST /rounds/{id}/finish` | Crea y consulta rondas multicaso, y las finaliza. |

---

## 7. Componentes implementados y responsabilidades

| Componente / rutas fuente | Responsabilidad concreta |
|---|---|
| Next.js App Router: `frontend/app/(landing)/`, `frontend/app/(app)/` | Presenta Inicio, catálogo, consulta, informe, historial, rondas y pantallas administrativas. `frontend/app/(app)/admin/layout.tsx` valida la sesión de servidor antes de renderizar páginas administrativas. Las páginas de informe recuperan el snapshot guardado; el PDF usa una ruta separada. |
| Componentes cliente: `frontend/components/ConsultationWorkspace.tsx`, `CaseSelectorClient.tsx`, `AdminCaseForm.tsx`, `AdminMedicationForm.tsx`, `MulticasoClient.tsx` | Gestionan interacciones, estado de sesión, formularios, acciones de consulta y edición administrativa. |
| Acceso administrativo: `AdminAccessGate.tsx`, `AdminLogoutButton.tsx` | Envía usuario/contraseña al endpoint de sesión, no conserva el password tras el éxito y permite cerrar la sesión. No contiene credenciales de demo. |
| Rutas API de Next.js: `frontend/app/api/` | `POST/DELETE /api/admin/session` inicia y termina la sesión. Los proxies de casos, importación, medicamentos y base Prolog verifican la cookie antes de contactar FastAPI. Mantiene `API_URL` y el Bearer fuera del navegador. |
| Cliente y protección frontend: `frontend/lib/backend.ts`, `frontend/lib/adminProxy.ts`, `frontend/lib/adminAuth.ts` | Encapsulan llamadas HTTP, esquemas TypeScript, comparación de credenciales en servidor, cookie HMAC y autorización del proxy. `adminAuth.ts` está marcado `server-only`. |
| FastAPI: `backend/app/routers/` y `backend/app/schemas/` | Expone rutas REST para casos, sesiones, grafo, informes/PDF, rondas y administración; valida payloads y estados HTTP. |
| Servicios Python: `backend/app/services/` | Coordina acceso a datos, semillas, importaciones, reloj, puntaje, informes, armado de hechos y llamadas al motor lógico. `routers/sessions.py` coordina el cierre y persiste el informe. |
| SQLAlchemy y Alembic: `backend/app/models/`, `backend/app/db.py`, `backend/alembic/` | Modelan tablas, unidades de trabajo PostgreSQL y migraciones. El seed inicial carga casos/catálogo y sincroniza los hechos al iniciar la API. |
| Adaptador PySwip: `backend/app/services/prolog_engine.py` | Mantiene una instancia de SWI-Prolog, protege las consultas con lock, normaliza átomos y consume resultados dentro de la sección crítica. |
| Base lógica: `backend/prolog/` | Define contrato, casos, compatibilidad, diagnóstico, contradicciones, pistas, alarmas, farmacia, dosis y grafo; `backend/prolog/tests/` contiene plunit. |
| Compose y contenedores: `docker-compose.yml`, `docker-compose.vm.yml`, `backend/Dockerfile`, `frontend/Dockerfile` | Ejecutan PostgreSQL, migraciones, API y web; en VM agregan el proxy HTTPS. Prolog está embebido dentro del contenedor backend, no es un servicio de red separado. |

### Integración Python, PySwip y Prolog

`backend/app/services/prolog_engine.py` consulta predicados definidos en `backend/prolog/contrato.pl` y módulos especializados. Los hechos dinámicos se sincronizan desde PostgreSQL mediante `sync_facts_from_db`; para evaluar una sesión, la API arma y envía los IDs y valores revelados. Los predicados de evaluación no consultan datos clínicos ocultos. PySwip comparte el runtime nativo de SWI-Prolog dentro del proceso, por lo que el despliegue usa un worker de Uvicorn y serializa el acceso al motor con un `threading.Lock`. Los resultados de las consultas se materializan antes de soltar el lock.

El contrato conserva el reparto de responsabilidades: Prolog deriva candidatas, criterios, exclusiones, contradicciones, alarmas, diagnóstico y resultados farmacológicos; FastAPI valida identificadores/esquemas, arma el contexto de la sesión y persiste respuestas. La barrera de recomendación descrita en §2 evita presentar filtros de seguridad del paciente como indicación clínica cuando el expediente devuelve `evidencia_insuficiente`.

La base lógica combina hechos de casos/catálogo y hechos sincronizados desde PostgreSQL con reglas declarativas de compatibilidad, diagnóstico, contradicciones y farmacia. FastAPI invoca predicados públicos por consulta PySwip, pasando variables de entrada y materializando las respuestas; los predicados construyen y recorren listas de evidencias, candidatas y resultados. `member/2`, `findall/3`, `append/3` y predicados recursivos implementan recorridos y acumulación; la unificación vincula hechos, reglas y argumentos, `\+/1` representa negación por fallo y `!/0` controla cláusulas deterministas. Las cláusulas y pruebas que muestran estos recursos están en [compatibilidad.pl](../backend/prolog/compatibilidad.pl), [contradicciones.pl](../backend/prolog/contradicciones.pl), [farmacia_filtros.pl](../backend/prolog/farmacia_filtros.pl), el [contrato](contrato-python-prolog.md) y las pruebas [plunit](../backend/prolog/tests/).

### Flujos web y persistencia

**Consulta:** Next.js obtiene casos activos; al confirmar el formulario envía caso y dificultad a FastAPI, que crea `sessions` y devuelve solo los datos iniciales visibles. Cada revelación o pista se inserta en `session_actions`; la API reconstruye el conjunto revelado de esa sesión y pide la evaluación a Prolog. El temporizador y el cupo de pistas se guardan en la sesión. Al cerrar se persiste el snapshot en `session_reports`; `GET /sessions/{id}/report` y la ruta PDF leen ese registro sin repetir la inferencia. Reabrir el informe cerrado recupera el mismo resultado.

**Administración:** las credenciales de demo se mantienen en el módulo `server-only` `frontend/lib/adminAuth.ts`; el formulario cliente las envía a `POST /api/admin/session`, pero no están definidas en componentes ni incluidas en los assets del navegador. El servidor compara los valores y, si son correctos, firma una cookie de ocho horas con HMAC usando `ADMIN_API_TOKEN`; es `HttpOnly`, `SameSite=Strict`, `Path=/` y `Secure` en producción. La validación rechaza cookies ausentes, alteradas o vencidas. El layout server-side comprueba firma y antigüedad antes de renderizar rutas `/admin`. Cada API BFF valida de nuevo la cookie y agrega `Authorization: Bearer` solo en el servidor; FastAPI mantiene su autorización Bearer. DELETE borra la cookie actual y el alcance `/api/admin` que usaba B19. Las pruebas Playwright de autenticación y operaciones administrativas pasan 12/12 en local; el despliegue de este cambio está pendiente y no se atribuye a la VM. Los casos, la consulta, el historial y los informes públicos no requieren sesión. FastAPI valida casos, pacientes y sus componentes o medicamentos y referencias. Ante payload inválido devuelve errores por campo y no guarda cambios. Una escritura válida actualiza PostgreSQL y sincroniza los hechos/catálogo Prolog para las consultas posteriores. La importación JSON/CSV valida el documento antes de confirmar su transacción. La vista de base de conocimiento es de solo lectura.

**Persistencia:** PostgreSQL es fuente de verdad de casos, pacientes, medicamentos y sesiones; Alembic mantiene el esquema. `session_actions` conserva orden e idempotencia de acciones; `session_reports` guarda un snapshot por sesión cerrada. En modo multicaso, `multicase_rounds` agrupa sesiones. El diagrama ER presenta las once tablas descritas en §4.

## 8. Diagramas versionados del sistema

Los diagramas representan la arquitectura y procesos documentados. Los detalles actuales de despliegue se contrastan con `docker-compose.yml`, `docker-compose.vm.yml` y [operacion-vm.md](deploy/operacion-vm.md); el flujo CI vigente está en [pipeline.md](ci/pipeline.md).

### Flujo general

![Flujo general entre consulta y administración](diagramas/01-flujo-general-sistema.png)

Recorre la selección de módulo, la investigación progresiva y el guardado administrativo. En la rama de consulta, el resultado usa la información revelada.

### EDT y responsabilidades

![EDT y asignación de responsabilidades del equipo](diagramas/02-edt-responsabilidades.jpg)

Agrupa el trabajo por las responsabilidades de David, Diego, Gahel y Bruce; la atribución de entregas individuales está detallada en el [informe de participación](informe-participacion.md).

### Arquitectura general empresarial

![Arquitectura funcional empresarial con módulos de consulta y administración](diagramas/03-arquitectura-general-empresarial.png)

Muestra a investigador y administrador en la interfaz, conectada con los módulos de consulta/administración, la base de datos y el motor lógico.

### Pipeline CI/CD

![Flujo de CI, protección de main y despliegue](diagramas/04-pipeline-ci-cd.png)

Resume revisión, check obligatorio, publicación por SHA y comprobaciones de salud. La automatización y ejecuciones consultadas están en [CI/CD](ci/pipeline.md) y [B38](qa/validacion-paquete-entrega.md#sha-despliegue-y-resultados-por-versión).

### Arquitectura técnica

![Arquitectura técnica en Docker Compose](diagramas/05-arquitectura-tecnica.png)

Representa navegador, Next.js, FastAPI, PostgreSQL y SWI-Prolog embebido mediante PySwip, además del tráfico API y persistencia.

### Despliegue GCP

![Topología del despliegue en GCP Compute Engine](diagramas/05-despliegue-gcp.png)

Muestra VM, Caddy/HTTPS, frontend, API, PostgreSQL, volúmenes y GHCR. Para versiones y servicios actuales prevalecen Compose y la guía de [operación VM](deploy/operacion-vm.md).

### Modelo entidad–relación

![Modelo entidad–relación de casos, sesiones, bitácora, informes y catálogo](diagramas/06-modelo-er.png)

Detalla entidades, claves y relaciones entre datos clínicos, sesiones y resultados persistidos.

### Secuencia de consulta

![Secuencia de creación, investigación, inferencia y cierre](diagramas/07-secuencia-consulta.png)

Muestra la interacción entre usuario, Next.js, FastAPI, PostgreSQL y Prolog para crear la sesión, evaluar hallazgos revelados y guardar el informe final.

### Secuencia de administración

![Secuencia de lectura y guardado de cambios administrativos](diagramas/08-secuencia-admin.png)

Muestra carga de datos actuales, validación, guardado transaccional y sincronización de la base de conocimiento para consultas siguientes.

### Casos de uso y flujos detallados

Los diagramas de caso de uso y sus recorridos por actor están especificados en [cdu/README.md](cdu/README.md). Se insertan aquí para facilitar su consulta desde el manual técnico.

#### Contexto y descomposición

![Diagrama de alto nivel de los actores y componentes del sistema](cdu/diagramas/CDUAltoNivel.jpeg)

![Descomposición del sistema en CDU001 a CDU006](cdu/diagramas/CDUDescomposicion.jpeg)

#### CDU001 — Gestionar casos y sesiones

![Diagrama CDU001 de gestión de casos y sesiones](cdu/diagramas/CDU001.jpeg)

![Flujo CDU001 para el médico investigador](cdu/flujos/CDU001Medico.png)

![Flujo CDU001 para el administrador](cdu/flujos/CDU001Admin.png)

#### CDU002 — Investigar caso clínico

![Diagrama CDU002 de investigación clínica](cdu/diagramas/CDU002.jpeg)

![Flujo CDU002 para investigar y revelar datos](cdu/flujos/CDU002Medico.png)

#### CDU003 — Evaluar inferencias y diagnósticos

![Diagrama CDU003 de evaluación de inferencias](cdu/diagramas/CDU003.jpeg)

![Flujo CDU003 para evaluar inferencias y diagnóstico](cdu/flujos/CDU003Medico.png)

#### CDU004 — Consultar informes finales

![Diagrama CDU004 de informes finales](cdu/diagramas/CDU004.jpeg)

![Flujo CDU004 para recuperar el informe](cdu/flujos/CDU004Medico.png)

#### CDU005 — Administrar casos clínicos y pacientes

![Diagrama CDU005 de administración de casos](cdu/diagramas/CDU005.jpeg)

![Flujo CDU005 de administración de casos](cdu/flujos/CDU005Admin.png)

#### CDU006 — Administrar catálogo farmacéutico

![Diagrama CDU006 de administración farmacéutica](cdu/diagramas/CDU006.jpeg)

![Flujo CDU006 de catálogo farmacéutico](cdu/flujos/CDU006Admin.png)

## 9. Pruebas, despliegue y decisiones de diseño

- **Pruebas:** `backend/prolog/tests/` contiene plunit por predicado/caso; `backend/tests/` contiene pytest unitario, integración API y PostgreSQL; `frontend/e2e/` contiene Playwright de los flujos web. Comandos reproducibles están en [README, pruebas del backend](../README.md#pruebas-dentro-de-la-imagen-del-backend) y el alcance de los jobs en [pipeline CI](ci/pipeline.md#jobs-del-workflow-ci). Las corridas de esta revisión se atribuyen en [QA B38](qa/validacion-paquete-entrega.md#sha-despliegue-y-resultados-por-versión).
- **Despliegue:** localmente `docker compose up -d --build --wait` levanta web/API/DB y ejecuta Alembic antes del backend. En producción, el workflow aprobado publica imágenes etiquetadas por SHA en GHCR y actualiza Compose de la VM. La topología, respaldos y reversión están en [operacion-vm.md](deploy/operacion-vm.md).
- **Snapshot final:** abrir el informe o descargar su PDF consulta el resultado guardado al cierre, sin volver a evaluar Prolog sobre una sesión cerrada.
- **Concurrencia del motor:** una instancia Prolog por proceso y lock central evitan llamadas concurrentes sobre el estado nativo compartido; cada solicitud reconstruye el contexto por sesión.
- **Evidencia insuficiente:** superar filtros de alergia/contraindicación establece compatibilidad con el perfil del paciente, pero no prueba indicación para el caso. El backend exige `confirmado_probable` devuelto por Prolog a partir de la evaluación de sesión antes de etiquetar una recomendación. La propuesta del usuario no reemplaza esa evidencia; las alarmas mantienen la referencia prioritaria prevista.
- **Administración:** se reutiliza la firma HMAC y la validación temporal de B19; el login compara credenciales en un módulo `server-only` y protege tanto las páginas como cada API administrativa. El Bearer de FastAPI y la clave de firma permanecen en el runtime del servidor. Los resultados locales de Playwright/typecheck/build y el estado sin despliegue se detallan en [validación B38](qa/validacion-paquete-entrega.md#autenticación-administrativa-local).

## 10. Evolución del Kanban

La secuencia visual disponible contiene capturas de inicio y cierre de M1–M3, inicio de M4, el estado final del tablero y una captura adicional de M1; el registro también incluye una vista de la página Milestones. La [cronología](evidencias/kanban/evolucion-milestones.md) integra las nueve capturas del tablero y ese contexto separado, con los límites de visibilidad.

![Estado final del tablero: 63 tarjetas en Hecho y las otras cuatro columnas vacías](evidencias/kanban/m4-final.png)

La captura respalda el estado global; la lista visible comienza con M1, así que no identifica por sí sola qué tarjetas corresponden a M4.
