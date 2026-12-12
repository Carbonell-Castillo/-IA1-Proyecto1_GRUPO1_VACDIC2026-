# Informe de participación y evidencias — Logic Detective, Grupo 1

- **Corte de revisión:** 11 de diciembre de 2026
- **Rama de este informe:** `docs/36-evidencias-informe-participacion`
- **Base local revisada:** `origin/main` en `54a8690440ce24e309288a895940301a12fac6f7`.

**Actualización B38 (12 de diciembre de 2026):** se agregó la captura final del tablero M4 sin reemplazar las siete imágenes originales. El [registro cronológico](evidencias/kanban/evolucion-milestones.md) reúne esas siete capturas del ZIP, la captura final M4, una captura de tablero M1 adicional y una vista de la página Milestones; distingue la imagen final del Kanban de la vista de configuración de hitos. La revisión B38 usa como base `origin/main` `b33639e786642c3a637f508e1f0fe22f0bf267a4`, registrado en [la validación B38](qa/validacion-paquete-entrega.md). Los porcentajes continúan como propuesta, sin acuerdo documentado del equipo.

## Fuentes y criterio de atribución

Contrasté el historial de Git disponible en `origin/main`, las cuatro bitácoras del repositorio, [la planificación y rotación de revisiones](planificacion.md), y la API pública de GitHub para issues y pull requests. Al corte histórico de este informe, la issue [#36](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/36) figuraba abierta y asignada a David; la consulta B38 del 12 de diciembre la encontró cerrada por PR #99, aunque su checklist remoto de aceptación seguía sin marcar. La consulta de issues #1–#49 muestra a David Velásquez (`@DavidVelasquez77`) como autor de apertura; eso no se toma como evidencia de implementación.

Para atribuir trabajo funcional uso los commits que aparecen en las bitácoras y en el historial de Git, además de la autoría del PR. Los responsables asignados, autores de PR, revisores y autores de commits de merge se reportan por separado. Un commit de merge integra una rama y no acredita por sí solo quién implementó sus cambios. Los enlaces a revisiones abren la revisión cuando el repositorio guardó un ancla directa; en los demás casos abren el PR cuya aprobación también está registrada en la bitácora enlazada.

Las funciones se describen según la tabla de equipo en [docs/planificacion.md](planificacion.md): David, Product Owner y desarrollador; Diego, ingeniero de conocimiento Prolog; Gahel, desarrollador de aplicación; Bruce, DevOps y calidad.

## Capturas del tablero Kanban

Las siete imágenes originales se copiaron del archivo `MIlestones.zip` a [docs/evidencias/kanban/](evidencias/kanban/), sin alterar su formato JPEG; el ZIP original permanece en su ubicación de entrega. La octava imagen es la captura PNG de cierre M4 recibida para B38. El repositorio también conserva una captura de tablero M1 de procedencia previa, con distribución distinta entre Por hacer y En progreso; se incluye como evidencia adicional sin asignarle orden temporal exacto. Los nombres originales y el estado visible de las columnas permiten distinguir los cortes. M3 al cierre y M4 al inicio muestran ambos 42 tarjetas en **Hecho** y 7 en **Por hacer**, coherente con el relevo entre milestones. La descripción completa, incluidas las fechas que no aparecen en las imágenes, está en el [registro visual cronológico](evidencias/kanban/evolucion-milestones.md).

| Milestone | Inicio | Cierre |
|---|---|---|
| **M1 · Diseño e integración inicial** | [m1-inicio.jpeg](evidencias/kanban/m1-inicio.jpeg) — tablero con 41 en Backlog, 8 en Por hacer y 0 en Hecho. | [m1-cierre.jpeg](evidencias/kanban/m1-cierre.jpeg) — 8 en Hecho y 0 en Por hacer, cierre de los entregables iniciales. |
| **M2 · Primer caso de principio a fin** | [m2-inicio.jpeg](evidencias/kanban/m2-inicio.jpeg) — 8 en Hecho y 7 en Por hacer para el ciclo del primer caso. | [m2-cierre.jpeg](evidencias/kanban/m2-cierre.jpeg) — 15 en Hecho y 0 en Por hacer; se completan las 7 tarjetas de M2. |
| **M3 · Alcance obligatorio y primeros extras** | [m3-inicio.jpeg](evidencias/kanban/m3-inicio.jpeg) — 15 en Hecho y 18 en Por hacer al abrir el trabajo de M3. | [m3-cierre.jpeg](evidencias/kanban/m3-cierre.jpeg) — 42 en Hecho y 7 en Por hacer, con los pendientes de M4 visibles. |
| **M4 · Extras restantes y defensa** | [m4-inicio.jpeg](evidencias/kanban/m4-inicio.jpeg) — 42 en Hecho y 7 tarjetas de M4 en Por hacer. | [m4-final.png](evidencias/kanban/m4-final.png) — 63 en Hecho; Backlog, Por hacer, En progreso y En revisión están en 0. |

**Captura adicional de M1, sin orden cronológico verificable:** [tablero](evidencias/kanban_m1_inicio.png) — 41 en Backlog, 1 en Por hacer, 7 en En progreso, 0 en En revisión y 0 en Hecho.

![Tablero Kanban al cierre de M4: 63 tarjetas en Hecho y las otras cuatro columnas vacías](evidencias/kanban/m4-final.png)

La captura respalda el cierre global del tablero: muestra las cinco columnas, 63 tarjetas en **Hecho** y ninguna en las otras cuatro. Las tarjetas visibles al inicio de la lista son de M1; la imagen no filtra ni identifica por sí sola las tarjetas M4 individualmente.

### Capturas de inicio y cierre

![Inicio M1: 41 en Backlog y 8 en Por hacer](evidencias/kanban/m1-inicio.jpeg)

![Cierre M1: 8 en Hecho](evidencias/kanban/m1-cierre.jpeg)

![Inicio M2: 8 en Hecho y 7 en Por hacer](evidencias/kanban/m2-inicio.jpeg)

![Cierre M2: 15 en Hecho y 0 en Por hacer](evidencias/kanban/m2-cierre.jpeg)

![Inicio M3: 15 en Hecho y 18 en Por hacer](evidencias/kanban/m3-inicio.jpeg)

![Cierre M3: 42 en Hecho y 7 tareas M4 en Backlog](evidencias/kanban/m3-cierre.jpeg)

![Inicio M4: 42 en Hecho y 7 en Por hacer](evidencias/kanban/m4-inicio.jpeg)

![Captura adicional de tablero M1: 41 en Backlog, 1 en Por hacer y 7 en En progreso](evidencias/kanban_m1_inicio.png)

![Vista de Milestones al inicio de M1: cuatro hitos abiertos con objetivos, fechas y conteos](evidencias/milestones_m1_inicio.png)

La imagen anterior registra la página Milestones, no las columnas del tablero. Se incluye como contexto de la planificación y no se usa para probar el estado de Kanban.

## Aportes por integrante

Los enlaces a issues identifican el alcance; los enlaces a commits muestran cambios atribuibles a la persona; los PR muestran la integración. La aprobación y el merge se registran aparte para no atribuirlos al implementador.

### David Velásquez — `@DavidVelasquez77`

**Rol:** Product Owner (capitán) y desarrollador. Abrió las issues del backlog según la API de GitHub; la implementación se acredita por sus propios commits y PR, no por la autoría de apertura.

- **Planificación y alcance:** B01/[#1](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/1) y B02/[#2](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/2); commits [`6b4f063`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6b4f063) y [`48de753`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/48de753), integrados por [PR #50](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/50) y [PR #51](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/51).
- **Lógica y consulta:** B16/[#16](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/16), B17/[#17](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/17) y B18/[#18](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/18); commits [`33a9556`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/33a9556), [`cf4ea30`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/cf4ea30) y [`3b0e692`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/3b0e692); PR [#68](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/68), [#70](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/70) y [#72](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/72).
- **Vista de la base de conocimiento:** B19/[#19](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/19), vista administrativa protegida; commit [`284ba40`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/284ba40) y [PR #74](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/74).
- **Extras de consulta:** O01/[#39](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/39), O04/[#42](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/42) y O05/[#43](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/43); commits [`a18ce93`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/a18ce93) y [`d627455`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/d627455); PR [#81](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/81), [#84](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/84) y [#85](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/85).
- **Historial y validación web:** O09/[#47](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/47) por [PR #92](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/92); commit [`d327345`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/d327345). En B33/[#33](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/33) validó en la web la interfaz administrativa de importación de O10/[#48](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/48); commit [`d112d56`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/d112d56) y [PR #98](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/98).
- **Revisión cruzada:** revisó trabajo de Gahel en [PR #64](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/64) (la bitácora de Gahel registra la aprobación de David) y trabajo de Bruce en [PR #93](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/93) (registro en [bitácora de Bruce](bitacoras/bruce.md)).
- **Merge separado de autoría:** el historial registra a Bruce como autor del commit de merge [`808b618`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/808b618) de PR #50; David no es el autor de ese merge commit.

### Diego Constanza — `@DiegoUConstanza`

**Rol:** Ingeniero de conocimiento, responsable de modelado y reglas Prolog.

- **Contrato y prueba del motor:** B03/[#3](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3); commits [`b305515`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/b305515) y [`13d8013`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/13d8013), integrados por [PR #55](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/55).
- **Casos y reglas de inferencia:** B09/[#9](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/9) y B10/[#10](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/10), con commits [`bd7927b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/bd7927b) y [`92d6bf0`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/92d6bf0), PR [#61](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/61) y [#62](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/62).
- **Diagnóstico y farmacia:** B20–B22 ([#20](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/20), [#21](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/21) y [#22](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22)), incluyendo exclusiones, probabilidad, catálogo y alternativas; commits [`97b22ad`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/97b22ad) y [`4debb18`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/4debb18); PR [#69](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/69), [#71](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/71) y [#73](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/73).
- **Revisión cruzada:** aprobó el trabajo de Bruce en [PR #53](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/53#pullrequestreview-6215788460) y PR #83 (registro en [bitácora de Bruce](bitacoras/bruce.md)).
- **Merge separado de autoría:** el autor registrado del merge commit [`8f81f2f`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/8f81f2f) de PR #55 es HHelado (Gahel); los commits de implementación de PR #55 son de Diego.

### Gahel — `@HHelado`

**Rol:** Desarrollador de aplicación (Next.js, FastAPI y PySwip).

- **Arquitectura e integración web/API:** B04/[#4](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/4), B05/[#5](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/5) y B11–B14 ([#11](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/11), [#12](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/12), [#13](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/13), [#14](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/14)); commits [`c7b4cab`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/c7b4cab), [`14583eb`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/14583eb) y [`1a5053a`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/1a5053a); PR [#58](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/58), [#60](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/60), [#63](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/63), [#64](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/64), [#65](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/65) y [#66](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/66).
- **Consulta, administración y persistencia:** B25–B30 ([#25](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/25), [#26](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/26), [#27](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/27), [#28](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/28), [#29](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/29), [#30](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/30)), y O08/[#46](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/46); commits [`4c2a60e`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/4c2a60e), [`929ae95`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/929ae95), [`f27fc8f`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f27fc8f) y [`21e1560`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/21e1560); PR [#77](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/77), [#78](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/78), [#79](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/79), [#86](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/86), [#87](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/87) y [#89](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/89).
- **O03 · Temporizador:** O03/[#41](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/41), API y sincronización web; commits [`184de07`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/184de07) y [`31983fc`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/31983fc), integrados por [PR #88](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/88).
- **Revisión cruzada:** aprobó aportes de Diego en [PR #55](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/55), [PR #61](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/61) y [PR #69](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/69), como consta en [bitácora de Diego](bitacoras/diego.md).
- **Merge separado de autoría:** el autor registrado del merge commit [`92ef6ff`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/92ef6ff) de PR #64 es David; los commits de implementación de ese PR están registrados bajo Gahel.

### Bruce Carbonell Castillo Cifuentes — `@Carbonell-Castillo`

**Rol:** DevOps y calidad (QA, Docker, CI y despliegue).

- **Entorno e integración continua:** B06–B08 ([#6](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/6), [#7](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/7), [#8](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/8)); commits [`db1cd70`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/db1cd70), [`5af531b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/5af531b) y [`4c48d99`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/4c48d99); PR [#53](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/53), [#54](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/54) y [#57](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/57).
- **Pruebas y despliegue:** B15/[#15](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/15), B31/[#31](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/31) y B32/[#32](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/32); commits [`2e169c9`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/2e169c9), [`16c6265`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/16c6265) y [`fdef8b3`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/fdef8b3); PR [#67](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/67), [#83](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/83), [#91](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/91) y [#94](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/94).
- **Caso digestivo:** B23/[#23](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/23), modelado, reglas Prolog y pruebas; commits [`7746b21`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/7746b21), [`49b29ec`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/49b29ec) y [`5d2bb29`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/5d2bb29), integrados por [PR #75](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/75).
- **Extras y QA:** O02/[#40](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/40), O10/[#48](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/48) y O11/[#49](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/49); para O10 valida y persiste las importaciones JSON/CSV en [`dbea5ab`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/dbea5ab), [PR #95](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/95); commits [`0621452`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/0621452) y [`1454685`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/1454685), PR [#82](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/82) y [#96](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/96).
- **Revisión cruzada:** aprobó la planificación de David en [PR #50](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/50#pullrequestreview-6214711476) y [PR #51](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/51#pullrequestreview-6214748890).
- **Merge separado de autoría:** el autor registrado del merge commit [`10f0014`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/10f0014) de PR #53 es Diego; los commits de Docker y Compose de ese PR se acreditan a Bruce.

## Propuesta de porcentajes

No encontré un acuerdo previo del equipo sobre porcentajes, por lo que estos valores son **una propuesta para revisión y acuerdo**, no un resultado aprobado. La rúbrica común asigna 100 puntos entre cinco factores: alcance y complejidad (55), responsabilidad de entrega (15), documentación (10), QA (15) y revisión cruzada (5). La distribución refleja el peso técnico de las entregas verificables, las funciones documentadas y la evidencia de pruebas y revisiones; no usa el número bruto de issues como sustituto de esfuerzo.

| Integrante | Alcance / complejidad (55) | Responsabilidad (15) | Documentación (10) | QA (15) | Revisión (5) | Total propuesto |
|---|---:|---:|---:|---:|---:|---:|
| David | 14 | 4 | 4 | 2 | 1.25 | **25.25 %** |
| Diego | 13 | 2 | 2 | 4 | 1.25 | **22.25 %** |
| Gahel | 16 | 4 | 2 | 5 | 1.25 | **28.25 %** |
| Bruce | 12 | 5 | 2 | 4 | 1.25 | **24.25 %** |
| **Total** | **55** | **15** | **10** | **15** | **5** | **100 %** |

La asignación reconoce el trabajo transversal de David en planificación, la vista protegida de conocimiento (B19) y la validación web de la interfaz administrativa de O10; la profundidad de las reglas y el modelo Prolog de Diego; el volumen de módulos web/API e integración de Gahel, incluido el temporizador O03 en API y web; y la responsabilidad de Bruce sobre CI, contenedores, QA, despliegue, modelado del caso digestivo y persistencia de importaciones O10. Se deja revisión con una distribución uniforme porque cada integrante tiene actividad de revisión cruzada documentada. El equipo puede modificar la propuesta si acuerda otro método o ponderación.

## Evidencia pendiente

- Faltan los comprobantes individuales de envío a UEDI para David, Diego, Gahel y Bruce; no se consultaron cuentas privadas ni se infirió la entrega.
- Las asignaciones de porcentajes no están acordadas en una fuente del equipo al corte; los cuatro porcentajes anteriores se mantienen como propuesta.
- La identificación de autores y estados fue corroborada en Git local y API pública de GitHub. Las revisiones sin permalink individual se enlazan al PR y a la bitácora que registra quién aprobó; los ejemplos con permalink directo están enlazados a la revisión específica.
- La exposición del Product Owner de máximo cinco minutos durante la calificación no se registra como realizada; la evidencia se agregará después de que ocurra. El ensayo grupal no es un requisito del enunciado.
