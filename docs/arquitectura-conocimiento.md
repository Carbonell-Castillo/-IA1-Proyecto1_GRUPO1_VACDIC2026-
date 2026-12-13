# Arquitectura Lógica y Base de Conocimiento — Logic Detective (`#34`)

Este documento consolida la arquitectura integral implementada de **Logic Detective: Diagnóstico y Farmacia**, el diccionario completo del motor en **SWI-Prolog 9**, el resumen verificado de casos clínicos, fuentes médicas y catálogo farmacéutico, el mapa de los **10 conceptos obligatorios de Prolog** exigidos por la rúbrica y la consulta reproducible de apoyo para la defensa ([`#37`](defensa/guion-demo.md)).

Complementa y enlaza el [manual técnico](arquitectura-tecnica.md), el [contrato Python–Prolog](contrato-python-prolog.md), el [registro de fuentes clínicas](fuentes-clinicas.md), la [guía de operación en VM](deploy/operacion-vm.md) y la carpeta de [aseguramiento de calidad (`docs/qa/`)](qa/validacion-final-vm.md).

> **Alcance académico:** Sistema experto con pacientes y expedientes 100 % ficticios para el Laboratorio de Inteligencia Artificial 1. No sustituye el criterio diagnóstico ni terapéutico de un profesional de la salud.

---

## 1. Arquitectura Real y Flujo Extremo a Extremo

El sistema opera en producción sobre la máquina virtual **`logic-detective-vm`** (`e2-medium`, `Ubuntu 24.04 LTS`, proyecto `logic-detective-grupo1`, zona `us-central1-a` en Google Cloud Compute Engine), expuesta por HTTPS mediante certificado de Let's Encrypt gestionado por **Caddy (`2.11.1-alpine`)** en [https://logic-detective.34-132-73-175.sslip.io](https://logic-detective.34-132-73-175.sslip.io), según detalla [deploy/operacion-vm.md](deploy/operacion-vm.md). Cada *merge* aprobado hacia `main` dispara automáticamente el flujo de **CI** ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) y, cuando `verify` concluye en verde, el workflow **Deploy** ([`.github/workflows/deploy.yml`](../.github/workflows/deploy.yml)) publica las imágenes por SHA en GHCR, ejecuta respaldos preventivos si existen migraciones nuevas y actualiza el entorno mediante Docker Compose.

### 1.1 Cadena técnica vigente

```text
Navegador (HTTPS / TLS vía Caddy en puerto 443)
   └─▶ Frontend: Next.js 15 (App Router, output standalone, TypeScript, Tailwind CSS, Cytoscape.js)
         │  Rutas BFF / Proxy interno por red Docker `web` (http://backend:8000)
         │  Cookie HMAC `logic_detective_admin` (HttpOnly, SameSite=Strict) -> Bearer ADMIN_API_TOKEN
         ▼
       Backend API: FastAPI sobre Python 3.11 + Uvicorn (--workers 1)
         ├── Persistencia: SQLAlchemy + psycopg 3 ──▶ Red interna `data` ──▶ PostgreSQL 17.12-alpine (11 tablas)
         ├── Migraciones previas al arranque: servicio `migrate` (`alembic upgrade head`, revisiones 0001–0005)
         ├── Exportación PDF: ReportLab (`GET /sessions/{id}/report/pdf`)
         └── Inferencia simbólica: PySwip (`threading.Lock` centralizado)
               ▼
             SWI-Prolog 9 (`swi-prolog-nox`, embebido en el proceso `backend`, `backend/prolog/`)
```

- **Aislamiento de redes ([`docker-compose.yml`](../docker-compose.yml) y [`docker-compose.vm.yml`](../docker-compose.vm.yml)):** La red `data` es interna (`internal: true`) y solo conecta `db`, `migrate` y `backend`. El contenedor `frontend` únicamente conversa con `backend` a través de la red `web`, mientras que Caddy (`proxy`) publica `80`/`443` en la VM hacia `frontend:3000`.
- **Protección administrativa (`PR #108` sobre `#19`):** Las vistas públicas (`/`, `/casos`, `/consulta/*`, `/historial`, `/multicaso`) no exigen credenciales. El módulo `/admin/*` valida la cookie HMAC en servidor (`frontend/app/(app)/admin/layout.tsx` y `frontend/lib/adminAuth.ts`) y cada proxy BFF agrega `Authorization: Bearer <ADMIN_API_TOKEN>` hacia FastAPI sin exponer tokens ni credenciales al navegador.

### 1.2 Flujo de datos en los 3 ciclos críticos

| Ciclo crítico | Recorrido técnico completo | Garantías de integridad y aislamiento |
|---|---|---|
| **1. Importación (`JSON` / `CSV`)** (`#48`) | Usuario autenticado sube archivo en `/admin/casos/importar` → BFF valida cookie y reenvía a `POST /admin/cases/import` → `case_import.py` valida estructura, unidades, enums tri/cuaternarios, patrón de átomo `^[a-z][a-z0-9_]*$` y reglas (`rules[]`) → escritura atómica en PostgreSQL (`cases`, `patients`, `candidates`, `evidences`, `risk_factors`, `statements`, `case_rules`) → `prolog_engine.sync_facts_from_db(db)` publica hechos `db_*` en caliente. | Todo fallo de esquema o referencia rota dispara HTTP `422` y realiza *rollback* completo: **nunca** persisten casos parciales. Al confirmar el `COMMIT`, el caso importado queda disponible al instante en `/casos` y evaluable vía `regla_compatibilidad_registrada/6` y `regla_exclusion_registrada/6` en [compatibilidad.pl](../backend/prolog/compatibilidad.pl). |
| **2. Edición administrativa** (`#19`, `#26`–`#28`) | Edición desde `/admin/casos/[caseId]/editar` o `/admin/medicamentos/[medicationId]/editar` → `PUT /admin/cases/{id}` o `PUT /admin/medications/{id}` valida tipos y referencias en PostgreSQL preservando `id` estables → tras el `COMMIT`, `prolog_engine.sync_facts_from_db(db)` ejecuta `retractall`/`assertz` atómicos bajo `_sync_lock` y `_lock` actualizando los 18 predicados dinámicos `db_*` y activando `db_catalogo_farmacia_activo/0`. | Las consultas nuevas reflejan inmediatamente el cambio en [catalogo_farmacia.pl](../backend/prolog/catalogo_farmacia.pl) y [compatibilidad.pl](../backend/prolog/compatibilidad.pl) (verificable en solo lectura desde `/admin/knowledge-base`). **Las sesiones ya cerradas no se reevalúan ni cambian**, pues leen exclusivamente el *snapshot* guardado en `session_reports`. |
| **3. Consulta progresiva e informe** (`#12`–`#14`, `#25`, `#29`, `#44`–`#46`) | `POST /sessions` crea una sesión aislada con `difficulty`, `hints_limit` y `started_at`, exponiendo únicamente `visible_inicio = true` → cada revelación o pista pasa por `POST /sessions/{id}/actions` o `/hint` en `session_actions` (idempotente) → FastAPI envía a PySwip solo las listas reveladas (`ev/2`/`ev/3`, `ant/2`, `dec/5`) de esa sesión → al cerrar (`POST /sessions/{id}/finish`), Prolog calcula diagnóstico, alarmas, tratamiento (con barrera `confirmado_probable`), grafo (`grafo.pl`) y dosis (`dosis.pl`) → congela reloj/puntaje, persiste `session_reports` y habilita descarga PDF con ReportLab. | Prolog **nunca** guarda estado clínico mutable entre sesiones ni recibe evidencias ocultas. Para evitar recomendaciones espurias (corrección **B22** en `PR #108`), FastAPI solo invoca evaluación terapéutica positiva cuando `diagnostico_prolog.estado_diagnostico == "confirmado_probable"` para una candidata del caso; con `evidencia_insuficiente`, persiste cero recomendados y explica la brecha. |

### 1.3 Migraciones Alembic (`backend/alembic/versions/`)

El servicio **`migrate`** comparte la imagen `runtime` del backend y ejecuta automáticamente `alembic upgrade head` antes de que Docker Compose considere listo el arranque de `backend` (`condition: service_completed_successfully`). En la VM de producción, [`deploy.yml`](../.github/workflows/deploy.yml) respalda la base con `pg_dump` cuando detecta migraciones nuevas entre `DEPLOYED_SHA` y el nuevo SHA.

| Revisión (`Revision ID`) | Archivo en `backend/alembic/versions/` | Propósito en el esquema |
|---|---|---|
| `0001_initial_schema` | [`0001_initial_schema.py`](../backend/alembic/versions/0001_initial_schema.py) | Crea las **11 tablas base** (`cases`, `patients`, `candidates`, `evidences`, `risk_factors`, `statements`, `medications`, `multicase_rounds`, `sessions`, `session_actions`, `session_reports`), claves compuestas por `case_id` y restricciones `CHECK`. |
| `0002_session_actions_seq_unique` | [`0002_session_actions_seq_unique.py`](../backend/alembic/versions/0002_session_actions_seq_unique.py) | Agrega restricción única `(session_id, sequence_order)` en `session_actions` para garantizar el orden cronológico estricto de la bitácora. |
| `0003_session_report_closure` | [`0003_session_report_closure_fields.py`](../backend/alembic/versions/0003_session_report_closure_fields.py) | Agrega campos de cierre inmutable y *snapshot* completo en `session_reports` (incluyendo estado farmacéutico, diagnóstico, reglas y alarmas al cierre). |
| `0004_session_hint_idempotency` | [`0004_session_hint_idempotency.py`](../backend/alembic/versions/0004_session_hint_idempotency.py) | Agrega soporte de clave de reintento (`idempotency_key`) y `response_payload` para pistas progresivas sin doble consumo de cupo ni puntaje. |
| `0005_case_rules` | [`0005_case_rules.py`](../backend/alembic/versions/0005_case_rules.py) | Añade la persistencia de reglas ejecutables de casos importados (`O10`, `#48`) para alimentar dinámicamente `db_regla_compatibilidad/6` y `db_regla_exclusion/6`. |

---

## 2. Contrato Consolidado y Diccionario Completo de `backend/prolog/`

Todas las reglas clínicas, exclusiones, contradicciones, alarmas, explicaciones, pistas, grafos, filtros farmacológicos y cálculos posológicos residen en **14 módulos `.pl`** dentro de `backend/prolog/`, respaldados por **14 suites `.plt`** en `backend/prolog/tests/` ejecutadas automáticamente por el job `prolog (plunit)`. El contrato actualizado y las firmas completas están en [contrato-python-prolog.md](contrato-python-prolog.md).

### 2.1 Diccionario de los 14 módulos `.pl` implementados

| Módulo (`backend/prolog/`) | Predicados públicos exportados (nombre/aridad) | Hooks `multifile` / puente dinámico | Issue / Responsable |
|---|---|---|---|
| [`contrato.pl`](../backend/prolog/contrato.pl) | `ping_motor/1`, `evaluar_candidata/7` | Base M1 con `caso_demo` (`evaluar_por_precedencia/6`) | `#3`, `#5` · Diego (`@DiegoUConstanza`) y Gahel (`@HHelado`) |
| [`casos/caso_fiebre.pl`](../backend/prolog/casos/caso_fiebre.pl) | `caso_clinico/4`, `paciente_caso/7`, `candidata_caso_f/3`, `evidencia_caso_f/8`, `antecedente_caso_f/4`, `declaracion_caso_f/6`, `regla_caso_f/5`, `criterio_compatibilidad_f/6`, `criterio_exclusion_f/6`, `criterio_alarma_f/5`, `evaluar_progresivo_fiebre/7` | Consumido declarativamente por `compatibilidad.pl`, `alarmas.pl` y `explicacion_pistas.pl` | `#9` · Diego (`@DiegoUConstanza`) |
| [`casos/caso_respiratorio.pl`](../backend/prolog/casos/caso_respiratorio.pl) | `caso_clinico_r/4`, `paciente_caso_r/7`, `candidata_caso_r/3`, `evidencia_caso_r/8`, `antecedente_caso_r/4`, `declaracion_caso_r/6`, `regla_caso_r/5`, `criterio_compatibilidad_r/6`, `criterio_exclusion_r/6`, `criterio_alarma_r/5`, `evaluar_progresivo_respiratorio/7` | Consumido por los motores comunes vía puente declarativo | `#16` · David (`@DavidVelasquez77`) |
| [`casos/caso_digestivo.pl`](../backend/prolog/casos/caso_digestivo.pl) | `caso_clinico_d/4`, `paciente_caso_d/7`, `candidata_caso_d/3`, `evidencia_caso_d/8`, `antecedente_caso_d/4`, `declaracion_caso_d/6`, `regla_caso_d/5`, `criterio_compatibilidad_d/6`, `criterio_exclusion_d/6`, `criterio_alarma_d/5`, `evaluar_progresivo_digestivo/7` | Consumido por los motores comunes vía puente declarativo | `#23` · Bruce (`@Carbonell-Castillo`) |
| [`compatibilidad.pl`](../backend/prolog/compatibilidad.pl) | `evaluar_compatibilidad_detalle/10`, `evaluar_evidencias_compatibles/5`, `evaluar_antecedentes_compatibles/4`, `evaluar_evolucion_temporal/5`, `evaluar_exclusiones_candidata/4` | Declara **`multifile`**: `candidata_registrada/2`, `evidencia_cronologia_registrada/3`, `regla_compatibilidad_registrada/6`, `regla_exclusion_registrada/6`; puente a los 3 casos, `caso_demo` y casos importados `db_*` | `#10`, `#20`, `#48` · Diego (`@DiegoUConstanza`) |
| [`diagnostico.pl`](../backend/prolog/diagnostico.pl) | `evaluar_diagnostico/9`, `detalle_candidata_diagnostico/8`, `resumen_reglas_diagnostico/6` | Consume los `multifile` de `compatibilidad.pl` para ranking, empate y exclusiones | `#20` · Diego (`@DiegoUConstanza`) |
| [`contradicciones.pl`](../backend/prolog/contradicciones.pl) | `detectar_contradicciones/5` | Contraste `declaracion_vs_declaracion` y `declaracion_vs_evidencia` por `ref_concepto` y momento temporal | `#17` · David (`@DavidVelasquez77`) |
| [`explicacion_pistas.pl`](../backend/prolog/explicacion_pistas.pl) | `explicar_conclusion/8`, `sugerir_pista/10`, `sugerir_pista/11` | Lee hallazgos revelados en los 3 casos y `compatibilidad.pl` sin filtrar ocultos | `#18`, `#43` · David (`@DavidVelasquez77`) |
| [`alarmas.pl`](../backend/prolog/alarmas.pl) | `evaluar_alarmas/6`, `regla_alarma_registrada/5`, `evidencia_alarma_registrada/2` | Declara **`multifile`**: `regla_alarma_registrada/5`, `evidencia_alarma_registrada/2`; enlaza `ev_dolor_abdominal_intenso`, `ev_deshidratacion_alarma`, `ev_edema_periorbitario_alarma` y alarma genérica `db_*` | `#24` · Bruce (`@Carbonell-Castillo`) |
| [`catalogo_farmacia.pl`](../backend/prolog/catalogo_farmacia.pl) | `medicamento_catalogo/7`, `medicamento_indicacion/2`, `medicamento_contraindicacion/2`, `medicamento_interaccion/2`, `medicamento_limites/4`, `medicamento_alergia_cruzada/2`, `medicamento_dosis/8`, `medicamento_dosis_peso/8`, `medicamento_fuente/5`, `medicamentos_para_enfermedad/2`, `alternativa_distinto_principio/4`, `alternativa_segura_sin_riesgo/5` | Puente dinámico (`#28`): si `db_catalogo_farmacia_activo/0` está activo consulta `user:db_medicamento*`; si no, usa los hechos `static_medicamento_*` | `#21`, `#28` · Diego (`@DiegoUConstanza`) |
| [`farmacia_filtros.pl`](../backend/prolog/farmacia_filtros.pl) | `candidatos_por_diagnostico/2`, `evaluar_filtros_medicamento/4`, `filtrar_medicamentos_diagnostico/5`, `filtro_alergia/3`, `filtro_contraindicacion/4`, `filtro_edad/3`, `filtro_embarazo/3`, `filtro_interaccion/3` | Consume `catalogo_farmacia.pl`; maneja `desconocido` explícito sin asumir seguridad | `#22` · Diego (`@DiegoUConstanza`) |
| [`farmacia.pl`](../backend/prolog/farmacia.pl) | `recomendar_tratamiento/9`, `resumen_recomendacion_informe/5` (+ reexportación de predicados de `farmacia_filtros.pl`) | Prioriza `AlarmasActivas` (`referencia_prioritaria`), selecciona alternativas de distinto `principio_activo` | `#22` · Diego (`@DiegoUConstanza`) |
| [`dosis.pl`](../backend/prolog/dosis.pl) | `calcular_dosis/8`, `calcular_dosis_detalle/11`, `info_fuente_dosis/6` | Consume `catalogo_farmacia.pl` y `farmacia_filtros.pl` para validar perfil y aplicar banda pediátrica, `mg/kg/dia` con tope o pauta estándar | `#45` · Diego (`@DiegoUConstanza`) |
| [`grafo.pl`](../backend/prolog/grafo.pl) | `construir_grafo_sesion/8`, `construir_grafo_sesion_completo/10` | Integra `compatibilidad.pl`, `diagnostico.pl`, `alarmas.pl`, `catalogo_farmacia.pl` y `farmacia.pl` generando `nodo/3` y `enlace/4` solo sobre lo revelado | `#44` · Gahel (`@HHelado`) |

### 2.2 Puente dinámico `user:db_*` (`backend/app/services/prolog_facts.py`)

Para sincronizar cambios administrativos y casos importados desde PostgreSQL hacia SWI-Prolog sin reiniciar el proceso Uvicorn, [`prolog_facts.py`](../backend/app/services/prolog_facts.py) declara y recarga de forma atómica **18 predicados dinámicos**:

- **Catálogo farmacéutico (`db_catalogo_farmacia_activo/0`):** `db_medicamento/7`, `db_medicamento_indicacion/2`, `db_medicamento_contraindicacion/2`, `db_medicamento_interaccion/2`, `db_medicamento_limites/4`, `db_medicamento_alergia_cruzada/2`, `db_medicamento_dosis/8`, `db_medicamento_dosis_peso/8` y `db_medicamento_fuente/5`.
- **Casos clínicos y reglas importadas (`#48`):** `db_caso/4`, `db_paciente/7`, `db_candidata/3`, `db_evidencia/9`, `db_antecedente/5`, `db_declaracion/7`, `db_regla_compatibilidad/6` y `db_regla_exclusion/6`.

---

## 3. Resumen de Datos, Reglas y Trazabilidad de Fuentes

### 3.1 Inventario verificado de los 3 casos clínicos oficiales

| Caso (`id` y paciente) | Ficha y JSON | Candidatas (`4`) | Evidencias (`>=10`) | Antecedentes (`>=5`) | Declaraciones (`>=5`) | Reglas ejecutables (`>=10`) | Fuentes médicas oficiales |
|---|---|---|---|---|---|---|---|
| **1. Fiebre y dolor de cuerpo**<br>`caso_fiebre_01` (`pac_fiebre_01`) | [caso-fiebre.md](casos/caso-fiebre.md)<br>[caso_fiebre_01.json](../backend/data/casos/caso_fiebre_01.json) | **4:** `dengue`, `influenza`, `covid_19`, `faringitis_bacteriana` | **15** (5 síntomas, 4 signos, 6 pruebas; alarma: `ev_dolor_abdominal_intenso`) | **6** (`ant_viaje_zona_endemica`, etc.) | **6** (pares de contradicción para `#17` + solicitud AINE) | **14** en `caso_fiebre.pl` (`regla_caso_f/5`) | **CDC** (Dengue, Influenza, COVID-19 y Faringitis estreptocócica grupo A) |
| **2. Malestar digestivo**<br>`caso_digestivo_01` (`pac_digestivo_01`) | [caso-digestivo.md](casos/caso-digestivo.md)<br>[caso_digestivo_01.json](../backend/data/casos/caso_digestivo_01.json) | **4:** `intoxicacion_alimentaria`, `gastroenteritis_viral`, `amebiasis`, `gastritis` | **16** (7 síntomas, 4 signos, 5 pruebas; alarma: `ev_deshidratacion_alarma`) | **6** (`ant_ingesta_alimento_riesgo`, `ant_comensales_afectados`, etc.) | **6** (pares de contradicción sobre vómitos, comida y disentería) | **12** en `caso_digestivo.pl` y JSON (`rules`) | **CDC** (Staph Food Poisoning, Food Poisoning Symptoms, Norovirus, Amebiasis) y **MedlinePlus** (Gastroenteritis viral, Gastritis) |
| **3. Problema respiratorio**<br>`caso_respiratorio_01` (`pac_respiratorio_01`) | [caso-respiratorio.md](casos/caso-respiratorio.md)<br>[caso_respiratorio_01.json](../backend/data/casos/caso_respiratorio_01.json) | **4:** `sinusitis`, `resfriado_comun`, `rinitis_alergica`, `bronquitis` | **15** (6 síntomas, 4 signos, 5 pruebas; alarma: `ev_edema_periorbitario_alarma`) | **6** (`ant_infeccion_viral_previa`, etc.) | **6** (pares de contradicción sobre fiebre, alergia a penicilina y empeoramiento) | **12** en `caso_respiratorio.pl` y JSON (`rules`) | **MedlinePlus** (Sinusitis, Sinusitis en adultos, Resfriado común, Rinitis alérgica, Bronquitis aguda) |

### 3.2 Catálogo farmacéutico (`21` medicamentos)

- **Fuente maestra sincronizada:** [catalogo_medicamentos.json](../backend/data/medicamentos/catalogo_medicamentos.json) ↔ [catalogo_farmacia.pl](../backend/prolog/catalogo_farmacia.pl) ↔ tabla `medications` de PostgreSQL.
- **Cobertura (`21 >= 15`):**
  - **18 medicamentos con posología completamente verificada** sobre fichas SPL reales de **DailyMed (NLM / NIH)** al `2026-12-09` (incluyendo tablas pediátricas por banda de peso en `med_acetaminofen_160_susp` y fórmulas `mg/kg/dia` en `med_amoxicilina_500_cap` y `med_metronidazol_500_tab`).
  - **3 medicamentos marcados explícitamente como parciales (`estado_verificacion \= verificado`):** `med_albuterol_90mcg_inh` (`parcial_pendiente_techo_24h`), `med_paromomicina_250_cap` (`parcial_pendiente_techo_peso`) y `med_ondansetron_4_tab` (`parcial_indicacion_antiemetica_general`). Conforme al principio de no extrapolar etiquetas médicas, `dosis.pl` devuelve `fuera_de_alcance` (`r_dosis_ficha_parcial_pendiente`) cuando se consulta su cálculo numérico.
- **Trazabilidad completa:** Todas las URLs por `setid` de DailyMed, secciones consultadas, fechas de consulta, reglas asociadas y límites poblacionales están detalladas en [fuentes-clinicas.md](fuentes-clinicas.md). *(Nota de honestidad documental heredada de B38: los casos actuales respaldan criterios en CDC, MedlinePlus y DailyMed; no existen fuentes clínicas de NIDDK ni un ensayo bibliográfico separado sobre MYCIN/Buchanan en este repositorio).*

---

## 4. Mapa de los 10 Conceptos Obligatorios de Prolog (Rúbrica 9.1)

Esta tabla permite localizar en segundos cada uno de los **10 conceptos obligatorios** de Prolog directamente en el código fuente versionado para verificación durante la defensa:

| # | Concepto Prolog | Archivo exacto | Predicado / símbolo exacto | Ejemplo verificable en el repositorio |
|---|---|---|---|---|
| 1 | **Hechos** | [`backend/prolog/catalogo_farmacia.pl`](../backend/prolog/catalogo_farmacia.pl#L107-L127)<br>[`backend/prolog/casos/caso_fiebre.pl`](../backend/prolog/casos/caso_fiebre.pl) | `static_medicamento_catalogo/7`, `evidencia_caso_f/8` | `static_medicamento_catalogo(med_ibuprofeno_400_tab, 'Ibuprofeno 400 mg...', ibuprofeno, aine, ..., oral, true).` |
| 2 | **Reglas** | [`backend/prolog/contrato.pl`](../backend/prolog/contrato.pl#L80-L95)<br>[`backend/prolog/farmacia.pl`](../backend/prolog/farmacia.pl#L37-L72) | `evaluar_por_precedencia/6`, `recomendar_tratamiento/9` | `evaluar_por_precedencia(..., descartada, ReglaId, Motivo) :- regla_exclusion(...), evidencia_revelada_con_valor(...), !.` |
| 3 | **Consultas** | [`backend/prolog/dosis.pl`](../backend/prolog/dosis.pl#L29-L63)<br>[`backend/prolog/diagnostico.pl`](../backend/prolog/diagnostico.pl#L31-L70) | `dosis:calcular_dosis/8`, `diagnostico:evaluar_diagnostico/9` | Invocación vía PySwip desde `PrologEngine` o en `swipl`: `dosis:calcular_dosis(med_acetaminofen_500_tab, paciente(28, 72, no_aplica, [], [], []), Est, Val, Uni, Frec, Reg, Mot).` |
| 4 | **Variables** | [`backend/prolog/compatibilidad.pl`](../backend/prolog/compatibilidad.pl#L141-L153) | `evaluar_compatibilidad_detalle/10` | Variables de salida (`Estado`, `CriteriosCumplidos`, `CriteriosFaltantes`, `ReglasActivadas`) y variables anónimas (`_Tipo`, `_Res`, `_Complicaciones`) para ignorar argumentos no requeridos. |
| 5 | **Predicados** | [`backend/prolog/compatibilidad.pl`](../backend/prolog/compatibilidad.pl#L15-L47) | `evaluar_compatibilidad_detalle/10` y `multifile`: `regla_compatibilidad_registrada/6`, `regla_exclusion_registrada/6` | Contrato modular extensible: cada caso clínico o importación `db_*` aporta cláusulas a `regla_compatibilidad_registrada/6` sin editar el motor común. |
| 6 | **Listas** | [`backend/prolog/farmacia.pl`](../backend/prolog/farmacia.pl#L37-L72)<br>[`backend/prolog/compatibilidad.pl`](../backend/prolog/compatibilidad.pl#L283-L316) | `EvidenciasReveladas`, `Recomendados`, `Descartados`, `Alternativas` | Construcción y combinación mediante `[Cabeza|Cola]`, `member/2`, `append/3` y `findall/3` (`Candidatos`, `Completas`, `EvidenciasSoporte`). |
| 7 | **Recursividad** | [`backend/prolog/contrato.pl`](../backend/prolog/contrato.pl#L101-L104)<br>[`backend/prolog/compatibilidad.pl`](../backend/prolog/compatibilidad.pl#L365-L421) | `todos_criterios_cumplidos/2`, `evaluar_evidencias_compatibles/5`, `deduplicar_acc/3` | `evaluar_evidencias_compatibles([ev(EvId, ValorReq)|Resto], EvsRev, ...)` recorre hallazgos uno a uno hasta el caso base `[]`. |
| 8 | **Unificación** | [`backend/prolog/contrato.pl`](../backend/prolog/contrato.pl#L96-L98)<br>[`backend/prolog/farmacia.pl`](../backend/prolog/farmacia.pl#L51) | `evidencia_revelada_con_valor/3`, `recomendar_tratamiento/9` | Emparejamiento estructural `member(ev(EvId, ValorReal), EvidenciasReveladas)` y desestructuración de `PacienteCtx = paciente(_Edad, _Peso, _Emb, _Alerg, _Cron, _Meds)`. |
| 9 | **Negación (`\+`)** | [`backend/prolog/compatibilidad.pl`](../backend/prolog/compatibilidad.pl#L307-L420)<br>[`backend/prolog/alarmas.pl`](../backend/prolog/alarmas.pl#L97) | `\+ Faltantes = [_|_]`, `\+ memberchk(X, Vistos)`, `\+ caso_base(CasoId)` | En `consolidar_evaluaciones/6`, `\+ Faltantes = [_|_]` comprueba que una regla no tenga criterios pendientes; en `deduplicar_acc/3`, `\+ memberchk(X, Vistos)` evita duplicados. |
| 10 | **Cortes (`!`)** | [`backend/prolog/contrato.pl`](../backend/prolog/contrato.pl#L83-L91)<br>[`backend/prolog/dosis.pl`](../backend/prolog/dosis.pl#L567-L582) | `evaluar_por_precedencia/6`, `consolidar_evaluaciones/6`, `buscar_banda_peso/5` | Garantizan determinismo sin *choicepoints* abiertos en PySwip y fijan la precedencia clínica estricta (`descartada` > `compatible` > `evidencia_insuficiente`). |

---

## 5. Consulta Breve Lista para la Defensa (`#37`, < 1 minuto)

Este bloque enlaza diagnóstico, farmacia segura y dosis académica sobre `caso_fiebre_01` (`pac_fiebre_01`: masculino, `28` años, `72 kg`, embarazo `no_aplica`, alergia `penicilina`, `acetaminofen: negativo`, tratamiento actual `loratadina`):

1. **Inicio aislado (sin evidencia revelada):** `EvidenciasReveladas = []`, `AntecedentesRevelados = []`.
   - `diagnostico:evaluar_diagnostico(caso_fiebre_01, sesion_demo, [], [], Diag, Est, Niv, _, _)` devuelve `Diag = ninguno`, `Est = evidencia_insuficiente`, `Niv = indeterminado`. Las evidencias ocultas jamás alteran el resultado.
2. **Compatibilidad clínica y confirmación (`r_comp_dengue_clinica`):** al revelar `ev_fiebre_alta`, `ev_dolor_retroocular`, `ev_mialgias_artralgias`, `ev_exantema_maculopapular`, `ant_viaje_zona_endemica` y descartar diagnósticos diferenciales (o revelar `ev_ns1_dengue = positivo`), `dengue` activa `r_comp_dengue_clinica` y `evaluar_diagnostico/9` pasa a `Diag = dengue`, `Est = confirmado_probable`.
3. **Descarte farmacéutico y alternativa (`#22`):** al consultar `farmacia:recomendar_tratamiento(caso_fiebre_01, sesion_demo, dengue, paciente(28, 72, no_aplica, [penicilina], [], [loratadina]), [], EstF, Recs, Descs, Alts)`:
   - Descarta `med_ibuprofeno_400_tab` y `med_naproxeno_220_tab` por contraindicación en dengue (`r_farm_desc_aine_dengue`).
   - Propone `med_acetaminofen_500_tab` (`acetaminofen`, distinto principio activo y sin alergia ni interacción) con `EstF = alternativa_recomendada` y regla `r_farm_alt_acetaminofen`.
4. **Cálculo académico de dosis (`#45` / `#106`):** sobre el medicamento seleccionado, `dosis:calcular_dosis_detalle(med_acetaminofen_500_tab, paciente(28, 72, no_aplica, [penicilina], [], [loratadina]), EstD, Val, Uni, Frec, RegD, MotD, Pob, MaxTxt, Url)` devuelve:
   - `EstD = calculada`, `Val = 1000`, `Uni = mg`, `Frec = 6` h (`MaxTxt = '3000 mg'`), regla `r_dosis_estandar_adulto` y URL oficial de DailyMed (`setid=60b17fc3...`).

**Reproducción directa en terminal (desde la raíz del repositorio):**

```bash
swipl \
  -s backend/prolog/diagnostico.pl \
  -s backend/prolog/farmacia.pl \
  -s backend/prolog/dosis.pl \
  -g "diagnostico:evaluar_diagnostico(caso_fiebre_01, s1, [ev(ev_fiebre_alta,positivo), ev(ev_dolor_retroocular,positivo), ev(ev_mialgias_artralgias,positivo), ev(ev_ns1_dengue,positivo), ev(ev_prueba_rapida_influenza,negativo), ev(ev_prueba_rapida_covid,negativo), ev(ev_radt_estreptococo,negativo)], [ant(ant_viaje_zona_endemica,positivo)], Diag, EstD, Niv, _, _), farmacia:recomendar_tratamiento(caso_fiebre_01, s1, Diag, paciente(28,72,no_aplica,[penicilina],[],[loratadina]), [], EstF, Recs, Descs, Alts), dosis:calcular_dosis_detalle(med_acetaminofen_500_tab, paciente(28,72,no_aplica,[penicilina],[],[loratadina]), ED, Val, Uni, Frec, RegD, _Mot, _Pob, MaxT, _Url), writeln(defensa(Diag, EstD, Niv, EstF, Recs, Descs, Alts, ED, Val, Uni, Frec, MaxT, RegD))" \
  -t halt
```
