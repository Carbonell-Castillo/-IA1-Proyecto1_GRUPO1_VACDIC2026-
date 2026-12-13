# Revisión Independiente y Último Filtro de QA (`#34` — Fase 2)

**Auditor:** Diego Constanza (`@DiegoUConstanza`) · **Issue:** [#34](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/34) (`B34`) · **Fecha:** `2026-12-12` (hora de Guatemala, GMT-6)  
**Entorno auditado:** [https://logic-detective.34-132-73-175.sslip.io](https://logic-detective.34-132-73-175.sslip.io) (`logic-detective-vm`, proyecto `logic-detective-grupo1`, zona `us-central1-a`) y código base de `origin/main` en [`3b83ac0`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/3b83ac0).

---

## Bloque A — Verificación de SHA, Entorno y Cruce con `#35` y `#38`

### A.1 Coincidencia de versión y estado CI/Deploy

| Evidencia | Referencia exacta | Estado comprobado |
|---|---|---|
| **Último commit integrado en `origin/main`** (previo a `docs/34-arquitectura-conocimiento`) | [`3b83ac0`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/3b83ac0) (`Merge pull request #108 from Carbonell-Castillo/docs/38-verificar-paquete-entrega`) | Base real auditada en local y verificada funcionalmente en producción. |
| **Pipeline CI sobre `3b83ac0`** | [CI `49023784814`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/49023784814) | `completed` / **`success`** (`detect`, `compose`, `prolog`, `backend`, `frontend`, `e2e`, `verify`). |
| **Despliegue automático sobre `3b83ac0`** | [Deploy `49024175499`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/49024175499) | `completed` / **`success`** (`2026-12-12 14:45` GT). |
| **Contraste con [operacion-vm.md](../deploy/operacion-vm.md)** | La tabla manual de despliegues en `operacion-vm.md` llega hasta `f4f83bd` (`PR #106`). | La API de Actions (`49024175499`) y los dos comportamientos nuevos introducidos en `PR #108` (barrera B22 en informe respiratorio sin hallazgos y puerta de acceso `/admin`) **se comprobaron activos en vivo en la VM**. *(La ruta pública no expone un campo con el SHA por HTTP.)* |

### A.2 Cruce con `#35` (`validacion-final-vm.md`) y catálogo `Q01–Q12` (`resultados-pruebas.md`)

- **Extras `O01`–`O11` en [validacion-final-vm.md](validacion-final-vm.md):** los **11 extras** figuran con evidencia verificable, enlaces a PR/pruebas y recorridos reales en VM (`f177100` `28/28`, `6dd207b` `2/2`, `f4f83bd` `3/3` confirmando **O07** con dosis calculada en informe y PDF).
- **Consultas `Q01–Q12` en [resultados-pruebas.md](resultados-pruebas.md):** mantiene **`12/12` (`100 % >= 80 %` exigido)** en `consultas_catalogo.plt`; la observación histórica de `Q09` en `55b439d` ya fue resuelta por `PR #98` y su regresión (`q09_alergia_descarta_y_propone_otro_principio_activo`) forma parte de la suite `prolog-test` ejecutada hoy sobre `3b83ac0`.

### A.3 Resolución de los hallazgos señalados en `#38` ([validacion-paquete-entrega.md](validacion-paquete-entrega.md))

| Hallazgo en `#38` (sobre `b33639e`) | Qué ocurrió tras `#38` | Verificación independiente en `3b83ac0` / VM |
|---|---|---|
| **Defecto B22 en informe respiratorio sin hallazgos** (`58eaf8cc-505d-4dd5-bd3b-beb68560e309` mostraba 5 medicamentos seguros con `evidencia_insuficiente`) | David incluyó la barrera `diagnostico_prolog.estado_diagnostico == "confirmado_probable"` dentro de `b8792f3` / `PR #108` (`3b83ac0`), aunque `validacion-paquete-entrega.md` quedó redactado antes del despliegue. | **RESUELTO EN VIVO EN LA VM:** una nueva sesión respiratoria cerrada con `0` revelaciones ([`39ab2f87-.../informe`](https://logic-detective.34-132-73-175.sslip.io/consulta/39ab2f87-943c-452e-9d4c-503a716f8b91/informe)) muestra `Evidencia insuficiente en SWI-Prolog` y **`0` medicamentos recomendados**. El informe histórico `58eaf8cc-...` conserva su *snapshot* inmutable. |
| **Autenticación administrativa pendiente de despliegue** | `AdminAccessGate`, cookie HMAC `HttpOnly` y `/api/admin/session` integrados en `3b83ac0`. | **ACTIVO EN VIVO EN LA VM:** `/admin` bloquea accesos sin sesión mediante `Acceso administrativo`, acepta inicio de sesión validado en servidor y vuelve a bloquear tras pulsar **Cerrar sesión**. |
| **Pendientes no bloqueantes de código** (recibos UEDI, acuerdo porcentajes `#36`, exposición PO `#37`, actualización menor de tabla en `operacion-vm.md`) | — | Se mantienen documentados en el Bloque C para seguimiento del equipo antes de la calificación del domingo. |

---

## Bloque B — Verificación Completa (Local `3b83ac0` + Navegador Chrome en Vivo sobre la VM)

### B.1 Reejecución íntegra de pruebas automatizadas sobre `3b83ac0`

| Suite / Entorno | Comando / Referencia | Resultado observado |
|---|---|---|
| **Compose (`ci.yml`)** | `docker compose config --quiet` (base y `docker-compose.vm.yml`) | **OK** (`COMPOSE_BOTH_OK`). |
| **Prolog (`prolog-test`)** | `docker build --target prolog-test` + `docker run --rm` | **14/14 suites `.plt` (`147/147` aserciones, `0` fallos)**: `alarmas` (19), `caso_digestivo` (18), `caso_fiebre` (9), `caso_respiratorio` (7), `catalogo_farmacia` (8), `compatibilidad` (8), `consultas_catalogo` (25), `contradicciones` (15), `contrato` (9), `diagnostico` (5), `dosis` (5), `explicacion_pistas` (10), `farmacia` (6) y `grafo` (3). |
| **Consulta de defensa en `swipl`** | Cadena `diagnostico.pl` + `farmacia.pl` + `dosis.pl` en [arquitectura-conocimiento.md §5](../arquitectura-conocimiento.md#5-consulta-breve-lista-para-la-defensa-37--1-minuto) | **OK**: `dengue`, `confirmado_probable`, `alto`, `alternativa_recomendada`, `med_acetaminofen_500_tab`, `calculada`, `1000 mg`, c/`6 h`, máx. `3000 mg`, `r_dosis_estandar_adulto`. |
| **Backend + PostgreSQL 17.12** | `alembic upgrade head` (`0001`–`0005`) + `pytest -q` en `backend:test` | **`171 passed`**, 2 avisos de deprecación Starlette, `0` fallos (`78.21 s`). |
| **Frontend + Playwright E2E** | Stack limpio `docker compose up -d --build --wait` + `npm run typecheck` + `npx playwright test` (`mcr.microsoft.com/playwright:v1.65.2-noble`) | `typecheck` y build **OK**; **`42 passed`** en `1.5 m` (los 16 archivos `.spec.ts`, incluyendo `admin-auth`, `pharmacy-evidence`, `dosis-informe`, `b33-m3-validation`, `b35-validacion-final`, `clinical-graph` y `multicaso`). |

### B.2 Los 6 recorridos ejecutados en Chrome real sobre `https://logic-detective.34-132-73-175.sslip.io`

1. **Inicio, dificultad y selección aleatoria (`/`, `/casos`):**
   - Portada mostró `Motor lógico listo`, `Expedientes activos: 3` y advertencia académica (`Sistema experto académico. No sustituye criterio médico real.`).
   - `/casos` listó `caso_digestivo_01` (`Difícil`), `caso_fiebre_01` (`Fácil / Básico`) y `caso_respiratorio_01` (`Normal / Intermedio`), filtros de dificultad/estado, botón **Caso al azar** y acceso a **Administración**.
2. **Validación en vivo de B22 y aislamiento de sesión (`caso_respiratorio_01`):**
   - Sesión [`39ab2f87-943c-452e-9d4c-503a716f8b91`](https://logic-detective.34-132-73-175.sslip.io/consulta/39ab2f87-943c-452e-9d4c-503a716f8b91/informe) iniciada en `Normal`: `0 / 27` hallazgos, bitácora y línea temporal vacías, cero datos ocultos visibles y estado Prolog `Evidencia insuficiente` (`r_prob_evidencia_insuficiente`).
   - Cerrada con `0` revelaciones → Informe `75ebf652-2f3a-41b6-ba1c-4a382d8a9588`: muestra `No se emite recomendación terapéutica` y **`0` medicamentos recomendados**. Confirmado también que [`58eaf8cc-505d-4dd5-bd3b-beb68560e309`](https://logic-detective.34-132-73-175.sslip.io/consulta/58eaf8cc-505d-4dd5-bd3b-beb68560e309/informe) mantiene intacto su *snapshot* histórico previo a `3b83ac0`.
   - Evidencia visual: [01-vm-b22-respiratorio-corregido.png](../evidencias/qa-final/01-vm-b22-respiratorio-corregido.png).
3. **Consulta progresiva, pista, contradicciones, cierre, dosis O07, grafo, PDF e historial (`caso_fiebre_01`):**
   - Sesión [`82bf7272-36f2-4051-9fa5-6f41b6cb1a50`](https://logic-detective.34-132-73-175.sslip.io/consulta/82bf7272-36f2-4051-9fa5-6f41b6cb1a50/informe) en `Fácil` (`5` pistas, `100` pts, `0 / 27` inicial; *nota: se retomó la sesión abierta existente en esa tarjeta para dejar la VM sin sesiones pendientes*):
     - **Pista 1 (`Pedir pista`):** mostró orientación clínica (`1/5 usadas · 4 pistas restantes`, puntaje `90`) manteniendo `0/27` revelados (sin auto-revelar datos ocultos).
     - **Revelado progresivo (`13` acciones):** signos/síntomas/pruebas/antecedente de dengue y pruebas diferenciales negativas + declaraciones (`dec_familiar_viaje`, `dec_niega_viaje`, `dec_niega_fiebre_actual`, `dec_niega_odinofagia`), dejando sin revelar la alarma para verificar el cálculo posológico O07 de acetaminofén.
     - **Línea temporal y contradicciones:** `Línea temporal` agrupó hallazgos en `Día 1` y `Día 2`; `Contradicciones` detectó `2`: `declaracion_vs_declaracion` (`r_contr_dec_vs_dec`) y `declaracion_vs_evidencia` (`r_contr_dec_vs_ev`).
     - **Persistencia ante recarga:** tras recargar el navegador se conservaron el temporizador (`04:58`), pistas (`1/5`), puntaje (`52`), bitácora (`13`) e hipótesis Prolog (`Dengue 89/100 Compatible`, `r_comp_dengue_clinica`, `r_comp_dengue_ns1`, con `COVID-19`, `Influenza` y `Faringitis` descartadas).
     - **Informe final (`f876e907-b9db-4106-b11f-5780a8224561`, `05:10` congelado, `Acierto diagnóstico`):** mostró `Acetaminofen 500 mg (tableta recubierta)` con **`Dosis por peso y edad: 1000 mg cada 6 h (máx. 3000 mg en 24 h)`** (`r_dosis_estandar_adulto`), `4` descartes (`med_acetaminofen_160_susp` por edad; `med_ibuprofeno_400_tab`, `med_naproxeno_220_tab` y `med_subsalicilato_bismuto_262_tab` por `r_farm_desc_aine_dengue`), alternativa `med_acetaminofen_500_tab` (`r_farm_alt_acetaminofen`), grafo **Cytoscape** (`16` nodos, `20` enlaces) y descarga PDF real (`GET .../report/pdf` → `200 OK`, `application/pdf`, `informe-caso_fiebre_01-82bf7272.pdf`).
   - **`/historial`:** listó las `32 sesiones` cerradas con el nuevo informe de fiebre y el de respiratorio arriba, reabriendo `/informe` intacto.
   - Evidencias: [02-vm-fiebre-informe-dosis-grafo.png](../evidencias/qa-final/02-vm-fiebre-informe-dosis-grafo.png) y [03-vm-historial.png](../evidencias/qa-final/03-vm-historial.png).
4. **Modo multicaso y estadísticas (`/multicaso`):**
   - Inspección en vivo en VM (`No hay una ronda multicaso abierta`, `2` rondas históricas cerradas `6c44992b` y `3ad8c3e7` con estadística `Solo cuentan los casos cerrados`). La ejecución E2E completa de creación, resolución y cierre de ronda quedó verificada en `42/42` (`multicaso.spec.ts` y `b35-validacion-final.spec.ts`).
   - Evidencia: [04-vm-multicaso.png](../evidencias/qa-final/04-vm-multicaso.png).
5. **Administración protegida, recarga en Prolog, inmutabilidad y reversión (`/admin`):**
   - Pre-login mostró `Acceso administrativo` bloqueando el panel sin sesión (`05-vm-admin-protegido.png`).
   - Tras iniciar sesión con la cuenta de demostración autorizada (sin exponer credenciales en archivos ni capturas), `/admin/knowledge-base` mostró `Motor: SWI-Prolog`, `3 caso(s) cargado(s)` y `21` medicamentos activos (`06-vm-admin-knowledge-base.png`).
   - Edición controlada de `med_loratadina_10_tab` (`Presentación`: `Tableta oral 10 mg` → `Tableta oral 10 mg QA`): confirmó guardado en PostgreSQL y sincronización Prolog visible en `/admin/knowledge-base`, **sin alterar** el informe cerrado `82bf7272-...`. Inmediatamente después se **revirtió** a `Tableta oral 10 mg`, confirmando su restauración exacta en `/admin/knowledge-base`.
   - En `/admin/casos` se verificó que únicamente los `3` casos oficiales siguen activos (los `caso_b35_*` previos están inactivos). Al pulsar **Cerrar sesión**, `/admin` retornó a la puerta de acceso protegido.
6. **Importación JSON/CSV (`/admin/casos/importar`):**
   - En la VM se validó la pantalla y bloqueo de envío vacío (`Máximo 1 MB`, validación transaccional sin casos parciales); para mantener intactos los datos públicos de la VM para la defensa, la prueba destructiva de archivo inválido HTTP `422` y creación JSON/CSV se respalda con los tests integrados `b33-m3-validation.spec.ts`, `b35-validacion-final.spec.ts` y `test_importacion_api.py` (todos pasando en la corrida `42/42` y `171/171` sobre `3b83ac0`).

**Limpieza posterior comprobada:** `/casos` ([07-vm-catalogo-limpio.png](../evidencias/qa-final/07-vm-catalogo-limpio.png)) muestra `3 activo(s)`, `0 Sin iniciar`, **`0 En progreso`** y `3 Resueltos`, y `GET /api/sessions?status=open` devolvió `total: 0`. Consola del navegador sin errores (`0` errores; únicamente 1 advertencia benigna de sensibilidad de rueda de Cytoscape).

---

## Bloque C — Auditoría contra los 7 Requisitos de la Rúbrica (Sección 9.1)

| # | Requisito de Rúbrica (`9.1`) | Verificación en esta auditoría | Estado |
|---|---|---|---|
| 1 | **Documentación** | Manual técnico ([arquitectura-tecnica.md](../arquitectura-tecnica.md), [arquitectura-conocimiento.md](../arquitectura-conocimiento.md)), manual web ([manual-web.md](../manual-web.md)), contrato ([contrato-python-prolog.md](../contrato-python-prolog.md)), fuentes ([fuentes-clinicas.md](../fuentes-clinicas.md)) y diagramas/CDU/flujos/ER/secuencias/CI/despliegue existen con enlaces verificados (`broken=0` en los docs revisados). | **Cumple** |
| 2 | **Repositorio y CI/CD** | Historial con commits de los 4 integrantes, `main` protegida por ruleset (`PR + aprobación ajena + verify obligatorio`) y CI `49023784814` + `Deploy 49024175499` en verde sobre `3b83ac0`. | **Cumple** |
| 3 | **Planificación del trabajo** | Issues `#1`–`#49`, milestones `M1`–`M4` y capturas de tablero de 5 columnas versionadas en [evolucion-milestones.md](../evidencias/kanban/evolucion-milestones.md) (`m4-final.png`: `63` en Hecho, `0` en el resto). | **Cumple** *(con nota histórica de que la lista visible de `m4-final.png` inicia en tarjetas M1)* |
| 4 | **Motor de Inferencia Prolog** | 3 casos completos (`4` candidatas, `15/16` evidencias, `6` antecedentes, `6` declaraciones y `12–14` reglas), `21` medicamentos (`>=15`), `14/14` suites `plunit` (`147/147`) y los 10 conceptos localizables en [arquitectura-conocimiento.md §4](../arquitectura-conocimiento.md#4-mapa-de-los-10-conceptos-obligatorios-de-prolog-rúbrica-91). | **Cumple** |
| 5 | **App e integración Python** | Consulta progresiva, contradicciones, pistas, alarmas, dosis, grafo, PDF, historial, multicaso, importación y `/admin` autenticado operativos con inferencia vía PySwip (`171/171` `pytest` + `42/42` Playwright + VM en vivo). *(Acuerdo de arquitectura web Next.js + API Python ya confirmado por el auxiliar según [alcance.md](../alcance.md)).* | **Cumple** |
| 6 | **Docker y despliegue VM** | `docker-compose.yml` + `docker-compose.vm.yml` validados; stack local probado de extremo a extremo; URL pública HTTPS [https://logic-detective.34-132-73-175.sslip.io](https://logic-detective.34-132-73-175.sslip.io) respondiendo `200 OK`. | **Cumple** |
| 7 | **Informe de participación** | [informe-participacion.md](../informe-participacion.md) suma `100 %` como propuesta respaldada con commits, PRs y revisiones cruzadas; bitácoras individuales actualizadas. | **Parcial documental** *(pendiente acuerdo explícito de porcentajes en equipo, recibos UEDI individuales y exposición oral en calificación)* |

---

## Bloque D — Dictamen Final del Filtro QA (`#34`)

- **Dictamen técnico:** **APROBADO** sobre el código en `main` (`3b83ac0`) y el despliegue vigente en [https://logic-detective.34-132-73-175.sslip.io](https://logic-detective.34-132-73-175.sslip.io). El defecto crítico **B22** quedó resuelto y verificado en vivo en la VM, **O07** calcula dosis en el informe y PDF, `/admin` protege escritura y base de conocimiento tras sesión `HttpOnly`, las pruebas `plunit` (`147/147`), `pytest` (`171/171`) y Playwright (`42/42`) pasan sin fallos, y la VM queda limpia con **`0` sesiones abiertas** lista para la defensa.
- **Recordatorios administrativos previos a la calificación (no bloqueantes de código):**
  1. Recoger los 4 comprobantes de entrega individual en UEDI (`#36`).
  2. Ratificar el acuerdo de porcentajes del equipo (`#36`).
  3. Ejecutar la presentación oral (`#37`, máx. 5 min) y actualizar la fila `3b83ac0` en `docs/deploy/operacion-vm.md` si se desea reflejar manualmente ese último despliegue automático.

---

## Actualización posterior al rediseño visual y de informes PDF (rama `docs/34-arquitectura-conocimiento`)

Tras el filtro inicial sobre `3b83ac0`, se integraron en esta rama el rediseño visual de la portada, vistas médicas y portal administrativo (`8933f45`–`32896e1`), el nuevo diseño editorial del reporte PDF (`backend/app/services/pdf_report.py`), ajustes de selectores/accesibilidad en pruebas E2E (`frontend/e2e/admin-auth.spec.ts`, `AdminAccessGate.tsx`, `ConsultationWorkspace.tsx`, `informe/page.tsx`, `admin/knowledge-base/page.tsx`, `(landing)/page.tsx`) y la actualización completa del manual de usuario ([manual-web.md](../manual-web.md)) con `26` capturas regeneradas en `docs/evidencias/manual-web/`.

| Verificación local en entorno Docker aislado (post-rediseño) | Resultado observado |
|---|---|
| `docker compose config --quiet` | `COMPOSE_OK` (código `0`) |
| `prolog-test` (`docker build --target prolog-test ./backend && docker run --rm ...`) | Salida `0` |
| Backend `pytest -q` sobre PostgreSQL 17 + migraciones `alembic upgrade head` | `171 passed` (código `0`) |
| Frontend producción (`docker build ./frontend` con `npm ci && npm run build`) | Salida `0` |
| Suite E2E completa (`npx playwright test --reporter=list` en stack Compose aislado) | `42 passed` en `16` archivos `.spec.ts` (código `0`) |
