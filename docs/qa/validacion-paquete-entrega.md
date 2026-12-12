# Validación del paquete de entrega — B38

**Issue:** [#38 · Verificar el paquete de entrega](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/38)
**Fecha de corte:** 2026-12-12
**Propósito:** reunir estado, enlaces y evidencia versionada para que Diego pueda usarla al revisar B34 (#34).

**Fuente oficial:** [enunciado completo](<../evidencias/kanban/Proyecto 1 · Logic Detective_ Diagnóstico y Farmacia · Vacaciones Dic 2026.md>), leído íntegramente. La copia versionada conserva el SHA-256 `A14421225857A3455497B684CA9442AD133085983F97E608A8CB5CC136BC6F55` del archivo recibido. Se cotejaron también [alcance](../alcance.md), [arquitectura](../arquitectura-tecnica.md), [contrato](../contrato-python-prolog.md), [plan QA](plan-de-pruebas.md), [resultados QA](resultados-pruebas.md), [manual](../manual-web.md), [operación VM](../deploy/operacion-vm.md), [participación](../informe-participacion.md) y los [documentos de defensa](../defensa/).

El criterio original de B38 fijaba el 11 de diciembre. Esta consolidación se preparó el 12 de diciembre. La issue #38 sigue abierta hasta la revisión humana. La auditoría de la VM fue visual y de solo lectura; no se iniciaron sesiones, no se importaron casos y no se hicieron escrituras administrativas.

## SHA, despliegue y resultados por versión

| Capa de evidencia | SHA y ejecución | Resultado comprobado |
|---|---|---|
| Rama base de B38 / `origin/main` | `b33639e786642c3a637f508e1f0fe22f0bf267a4` | SHA actualizado al crear `docs/38-verificar-paquete-entrega`; integra B36 (#99), B35 (#105), B37 y los extras mencionados abajo. |
| CI más reciente del SHA base | [`b33639e`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/b33639e786642c3a637f508e1f0fe22f0bf267a4), [CI 48989237162](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48989237162) | API de Actions: `detect`, build frontend, pytest, Compose, plunit, Playwright y `verify` en `success`. Es la suite asociada a `b33639e`; no es una corrida manual contra la VM. |
| Último despliegue confirmado | `b33639e786642c3a637f508e1f0fe22f0bf267a4`, [Deploy 48989596671](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48989596671) | El API público de Actions confirma que los jobs **verificar SHA aprobado**, **publicar imágenes** y **desplegar en la VM** finalizaron en `success`. Es posterior al SHA probado `f4f83bd`. El diff `f4f83bd..b33639e` solo contiene cambios de documentación; el despliegue posterior no tiene una suite E2E completa asociada. |
| Dosis efectiva y recorrido B35 en VM | `f4f83bd973cce2a101f3ba35014a6816cceb6d70`, [Deploy 48986998833](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48986998833) | `dosis-informe.spec.ts` + `b35-validacion-final.spec.ts`: **3/3** en 17,4 s; después quedaron 0 sesiones abiertas. El informe mostró dosis según peso/edad con regla Prolog para el paciente de prueba. Estas 3 pruebas pertenecen a `f4f83bd`, no a la corrida de deploy posterior. |
| Regresión local B22 en esta rama | `HEAD b33639e` + cambios locales sin commit; no corresponde a un SHA publicado | Reejecutado en esta rama: pytest **171 passed** (2 avisos deprecados), plunit **147 passed**, Playwright **5/5** y repetición de `pharmacy-evidence.spec.ts` **1/1**; `npm run typecheck` y `npm run build` aprobados. pytest y Playwright usaron volúmenes PostgreSQL distintos. No atribuir estos resultados al CI ni al despliegue de `b33639e`. El alcance y los comandos están abajo. |
| Login y protección administrativa local | `HEAD b33639e` + cambios locales sin commit; no corresponde a un SHA publicado | Playwright de autenticación y flujos administrativos: **12/12**; `npm run typecheck` y `npm run build` aprobados; búsqueda en `.next/static` confirmó que el usuario y contraseña demo no aparecen en los assets del navegador. Esta autenticación no está en la VM. |
| Grafo y primera pasada de extras en VM | `f177100af6c204679bd266a5d19b3385e8634c51`, [Deploy 48935623389](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389) | Playwright completo en VM: **28/28**, con grafo, caso de fiebre, selección aleatoria, dificultad, pistas, temporizador, PDF, historial e importación. |
| Pantalla de multicaso en VM | `6dd207b0b24152a101d96184c0e08d5c970a50d4`, [Deploy 48946422611](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611) | `b35-validacion-final.spec.ts`: **2/2**, incluye sesión cerrada, informe, PDF, historial y estadísticas de la ronda. |
| B33, registro histórico | Base local `8d4d9b1bd8588c3fc56e7ade286150b1f1705c0e` más cambios locales sin commit | Se mantienen los resultados históricos de [la matriz, sección 6](../matriz-aceptacion.md#6-resultado-observado-de-la-validación-b33): Playwright **32/32**, pytest **160/160**, plunit **139/139**, build y typecheck aprobados. El árbol local tenía cambios sin commit y no existe un único SHA de commit que represente ese resultado completo. No se reemplaza por los SHAs actuales de `main` o de VM. |

La [tabla de despliegues](../deploy/operacion-vm.md#registro-de-despliegues) termina en `f4f83bd`; la ejecución posterior `48989596671` se enlaza directamente desde Actions aquí. `b33639e` es el SHA desplegado más reciente confirmado, y la inspección visual de la app se hizo después de ese despliegue; la URL no publica el SHA para validarlo independientemente. `f4f83bd` es el SHA de la prueba VM 3/3 más reciente detallada. El workflow posterior confirma el deploy, pero no vuelve a atribuirle esas pruebas. El CI `48989237162` de `b33639e` sí pasó la suite completa del repositorio.

### Autenticación administrativa local

El código verificado está en `docs/38-verificar-paquete-entrega`, sobre `b33639e` con cambios locales sin commit; no hay un SHA único de commit para este árbol. El login compara las credenciales en el servidor, firma una cookie HMAC `HttpOnly` de ocho horas y valida firma/vencimiento tanto en el layout `/admin` como en cada API administrativa de Next.js. El proxy añade el Bearer de FastAPI solo después de validar la cookie. Casos, consulta, historial e informes permanecen públicos. El logout expira la cookie nueva y la cookie heredada con alcance `/api/admin` de B19.

Comando final ejecutado contra la aplicación local en `http://localhost:13050` y una base PostgreSQL aislada de Docker Compose:

```powershell
$env:E2E_BASE_URL='http://localhost:13050'
$env:E2E_ADMIN_TOKEN='<secreto de prueba local, no versionado>'
npx playwright test e2e/admin-auth.spec.ts e2e/admin-knowledge-base.spec.ts e2e/b33-m3-validation.spec.ts e2e/b35-validacion-final.spec.ts --reporter=list
```

Resultado final: **12 passed**. La prueba de autenticación cubre los flujos públicos de consulta, informe e historial; rechazo de credenciales incorrectas, cookies inválidas y vencidas; cookie `HttpOnly`; acceso autenticado a las APIs administrativas y bloqueo después del logout. Las pruebas B33/B35 verifican operaciones administrativas con sesión válida. `npm run typecheck` y `npm run build` terminaron correctamente. Dos corridas intermedias dieron 11/12: una por un test antiguo que fijaba el catálogo en 21 medicamentos y otra por un selector ambiguo ante sesiones de pruebas previas. Se ajustaron las aserciones para derivar el conteo de la API y localizar el informe por ID; la repetición final pasó 12/12. La búsqueda de credenciales dentro de `.next/static` no encontró coincidencias. Nada de estos resultados corresponde a la VM: el despliegue confirmado sigue en `b33639e`, sin esta autenticación local.

Pruebas ejecutadas: [autenticación](../../frontend/e2e/admin-auth.spec.ts), [base de conocimiento](../../frontend/e2e/admin-knowledge-base.spec.ts), [recorridos B33](../../frontend/e2e/b33-m3-validation.spec.ts) y [recorridos B35](../../frontend/e2e/b35-validacion-final.spec.ts).

### Reejecución local de B22 en esta rama

La base Git de esta rama es `b33639e786642c3a637f508e1f0fe22f0bf267a4`. La corrección de B22 y su regresión son cambios **sin commit**, por lo que no existe todavía un SHA de commit que represente el código probado. Los comandos se ejecutaron sobre las imágenes de prueba construidas desde ese árbol de trabajo; las imágenes no convierten los resultados en evidencia de CI ni de GCP.

| Comando/alcance | Resultado real |
|---|---|
| `docker run --rm --network logic-detective-b38-pharmacy_data --env DATABASE_URL=postgresql+psycopg://logic_detective:config-only@logic-detective-b38-pharmacy-db-1:5432/logic_detective_b38_test logic-detective/backend:test-b38 pytest -q` | **171 passed**, 2 avisos deprecados, 55,42 s. Todos los tests de `backend/tests/` contra PostgreSQL exclusivo de pytest (`logic-detective-b38-pharmacy-pgdata`). |
| `docker run --rm logic-detective/backend:prolog-b38` | **147 passed** en todos los archivos `backend/prolog/tests/*.pl` y `*.plt`. |
| `$env:E2E_BASE_URL='http://localhost:13039'; npx playwright test e2e/pharmacy-evidence.spec.ts e2e/caso-fiebre.spec.ts e2e/dosis-informe.spec.ts e2e/report-pdf.spec.ts --reporter=list` | **5 passed** en Chromium; la aplicación usa el PostgreSQL exclusivo de Playwright (`logic-detective-b38-playwright-pgdata`). Comprueba el informe persistido sin recomendación respiratoria vacía/parcial, persistencia tras recargar y PDF. |
| `$env:E2E_BASE_URL='http://localhost:13039'; npx playwright test e2e/pharmacy-evidence.spec.ts --reporter=list` | **1 passed**, repetición directa de la regresión de cero recomendaciones y cero tarjetas de medicamento. |
| `npm run typecheck` | Aprobado (`tsc --noEmit`). |
| `npm run build` | Aprobado; Next.js compiló las rutas actuales de consulta, informe, historial, administración y API. |

La primera invocación de Playwright no arrancó porque el árbol tenía `node_modules` incompleto; `npm ci` descargó las dependencias y después los comandos anteriores pasaron. La base de pytest se verificó como `logic_detective_b38_test` y la de Playwright como `logic_detective_b38_playwright`; sus volúmenes Docker son distintos. La corrección sigue pendiente de despliegue y repetición en VM.

## Estado actual de GitHub

Consultas públicas sin autenticación a la API de GitHub, realizadas el 2026-12-12:

- El inventario ordenado por creación contiene 49 issues #1–#49. Todas tienen responsable, etiqueta y milestone; 47 aparecen cerradas y #34 y #38 abiertas.
- El ruleset [Proteger main (#28899234)](https://api.github.com/repos/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/rulesets/28899234) está `active`: exige PR, una aprobación, aprobación del último push, resolución de conversaciones y check requerido `verify`. El [JSON versionado](../evidencias/ruleset-proteger-main.json) y [protección de main](../ci/proteccion-main.md) son evidencia histórica complementaria, no la comprobación actual.
- Se revisaron por API los PR referenciados en B36/B38 y las integraciones más recientes:

| PR | Merge SHA | Autor | Revisión aprobadora registrada |
|---|---|---|---|
| [#95](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/95) | `73ce0a7` | Bruce | Diego |
| [#96](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/96) | `8d4d9b1` | Bruce | Diego |
| [#98](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/98) | `54a8690` | David | Bruce |
| [#99](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/99) | `77677cb` | David | Bruce |
| [#100](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/100) | `d312bd7` | Diego | Gahel |
| [#102](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/102) | `6cd01ac` | Gahel | David |
| [#103](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/103) | `f177100` | Bruce | Diego |
| [#104](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/104) | `6dd207b` | Bruce | Gahel |
| [#105](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/105) | `18143eb` | Bruce | Diego |
| [#106](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/106) | `f4f83bd` | Bruce | Diego |
| [#107](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/107) | `b33639e` | Bruce | David |

Los autores y aprobadores se comprobaron por separado. La tabla cubre los PR citados en las evidencias B36/B38, no el historial completo de todos los PR del repositorio.

| Requisito | Estado consultado | Integración / referencia |
|---|---|---|
| B33 · #33 | Cerrada | [PR #98](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/98) |
| B35 · #35 | Cerrada | [PR #105](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/105) |
| O06 · #44 | Cerrada | [PR #102](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/102) |
| O07 · #45 | Cerrada | [PR #106](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/106) |
| O11 · #49 | Cerrada | [API #96](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/96) y [pantalla #104](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/104) |
| B36 · #36 | Cerrada; su checklist de aceptación remoto sigue sin marcar | [Issue #36](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/36), [PR #99](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/99); imagen final M4 agregada a la copia local de B38. |
| B37 · #37 | Cerrada; el issue tiene marcada la presentación, pero no se observó la exposición requerida | [Issue #37](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/37); existen presentación y guion. El ensayo grupal no es requisito del enunciado. |
| B34 · #34 | Abierta | [Issue #34](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/34); revisión de Diego pendiente |
| B38 · #38 | Abierta | [Issue #38](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/38) |

## Registro manual observado en Brave

Este bloque separa lo observado manualmente en Brave de los resultados de CI y Playwright. Se comprobó después del deploy de `b33639e`, aunque la aplicación no expone su SHA por HTTP; no se atribuye a un commit descargado por el navegador ni a una ejecución de Actions.

| Pantalla / flujo observado | Resultado y límite |
|---|---|
| [Inicio](https://logic-detective.34-132-73-175.sslip.io/) y [catálogo](https://logic-detective.34-132-73-175.sslip.io/casos) | Inicio mostró “Sistema listo” y 3 expedientes. El catálogo mostró los tres casos, sus tarjetas, filtros de dificultad/estado y **Caso al azar**; no se pulsó para no abrir ni reanudar sesiones ajenas. |
| Consulta e informe de fiebre | Una sesión Normal solicitó dos pistas, reveló manualmente dos hallazgos y se cerró con tiempo `02:23` y puntaje `38`. El informe persistido se pudo recuperar. [Informe de fiebre](https://logic-detective.34-132-73-175.sslip.io/consulta/cde18bd9-c8b5-400b-b4ac-f9d60d0f86e5/informe). |
| Grafo, PDF e Historial | Se abrió la sección de grafo del informe, se descargó su PDF y se volvió a consultar el informe desde Historial. |
| [Administración](https://logic-detective.34-132-73-175.sslip.io/admin) | Se observaron los módulos Casos, Medicamentos y Base de conocimiento. No se autenticó ni se accedió a páginas protegidas (incluida la base de conocimiento); no se hicieron escrituras. Para CRUD y sincronización se usan E2E/pytest del repositorio. |
| Multicaso | Se vieron estadísticas de una ronda ya registrada; no se creó ni alteró una ronda. |
| Informe digestivo | El reporte muestra 4 candidatas, diferencia entre resultado de usuario y `evidencia_insuficiente`, `hints_used=2/3` y un campo de ondansetrón con verificación parcial pendiente. El dato no se presenta como dosis calculada. |
| Informe respiratorio | [Informe observado](https://logic-detective.34-132-73-175.sslip.io/consulta/58eaf8cc-505d-4dd5-bd3b-beb68560e309/informe): cero acciones/evidencias en bitácora y `evidencia_insuficiente` en Prolog, pero cinco medicamentos aparecen como seguros, incluidos azitromicina y doxiciclina. Se registra como defecto en la sección [Defecto observado en tratamiento respiratorio](#defecto-observado-en-tratamiento-respiratorio). |

La inspección manual no verificó envío JSON/CSV, cambio administrativo, protección de página tras autenticación ni creación de sesión nueva. Esos escenarios se atribuyen a sus pruebas automatizadas, no a Brave.

## Resultado por secciones del enunciado

La [sección 8 de la matriz](../matriz-aceptacion.md#8-auditoría-requisito-por-requisito-del-enunciado-oficial-b38) contiene el cotejo requisito por requisito, incluidos resultados y enlaces a pruebas/archivos. Este resumen separa el resultado de cada bloque del enunciado:

| Apartado oficial | Estado | Resultado / evidencia |
|---|---|---|
| Problema, objetivo y alcance | Verificado | Propósito académico, casos ficticios, stack y límites en [alcance](../alcance.md); Inicio observado en la VM. |
| Marco formativo (valor, competencias y objetivo SMART) | Parcial | Las pruebas demuestran razonamiento sobre evidencia, contradicciones y estructuras Prolog; el dominio individual de pensamiento crítico/perseverancia se debe observar durante la calificación. Las mediciones del objetivo SMART aparecen en la matriz; el 12/12 histórico de consultas pertenece a `55b439d`, y no hay medición actual explícita del porcentaje ≥80 %. [Matriz §8](../matriz-aceptacion.md#8-auditoría-requisito-por-requisito-del-enunciado-oficial-b38), [consultas Prolog](../../backend/prolog/tests/consultas_catalogo.plt). |
| Metodología, investigación preliminar y fuentes | Parcial | Casos con referencias CDC/MedlinePlus, catálogo con DailyMed, desarrollo por fases y pruebas tienen evidencia en código. No se encontró una fuente verificable sobre MYCIN/Buchanan ni una bibliografía consolidada que pruebe esa investigación específica; queda documentarlo con referencia académica o declarar la brecha. [Casos](../../backend/data/casos/), [catálogo](../../backend/data/medicamentos/catalogo_medicamentos.json). |
| Recursos, habilidades blandas y cronograma | Parcial | Python, SWI-Prolog, PySwip, Compose, Actions y GCP son verificables; recibos UEDI siguen pendientes. La planificación y las capturas muestran hitos, pero la mayoría carece de marca temporal legible y no acredita individualmente la puntualidad. Las habilidades interpersonales y explicación personal deben observarse en la calificación. [Planificación](../planificacion.md), [cronología](../evidencias/kanban/evolucion-milestones.md), [pendientes](#pendientes-que-requieren-acción-del-equipo). |
| Módulos web de consulta y administración | Verificado funcionalmente, con salvedad de tecnología | Inicio, catálogo, consulta e informes visibles en VM. E2E B33 de línea temporal, edición caso/medicamento y carga en Prolog; no se escribieron datos en GCP. El frontend real es Next.js/TypeScript y la API Python es FastAPI; el requisito literal “interfaz en Python (web)” no queda demostrado por la arquitectura y requiere aclaración del tutor o adaptación. [B33 E2E](../../frontend/e2e/b33-m3-validation.spec.ts), [arquitectura](../arquitectura-tecnica.md). |
| Tres casos, paciente y datos farmacéuticos | Verificado por tests | Cada ficha supera mínimos y prueba el contrato en [plunit fiebre](../../backend/prolog/tests/caso_fiebre.plt), [digestivo](../../backend/prolog/tests/caso_digestivo.plt) y [respiratorio](../../backend/prolog/tests/caso_respiratorio.plt). El catálogo global tiene 21 activos según la prueba de Base de conocimiento. |
| Motor Prolog y PySwip | Verificado con la brecha de tratamiento registrada | Compatibilidad, exclusiones, contradicciones, alarmas, complicaciones, probabilidad, explicación y construcciones lógicas están probadas; `prolog (plunit)` y `backend (pytest)` pasaron en el CI de `b33639e`. El informe respiratorio evidencia una falla del resultado terapéutico en insuficiencia. [Contrato](../contrato-python-prolog.md), [CI](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48989237162). |
| Bitácora, cierre e informe persistido | Verificado | Session report de fiebre se abre desde URL persistida; B35 VM verifica cierre y lectura del informe; E2E cubre PDF/Historial. [VM `6dd207b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611). |
| Organización del equipo, GitHub, PR, CI y cloud | Verificado con límites y pendientes | API confirmó 49 issues con asignación/label/milestone, 47 cerrados, #34 y #38 abiertos; ruleset activo y seis aprobaciones recientes revisadas. No se revisaron uno por uno los cuerpos de issues ni todo el historial de PR. CI y deploy de `b33639e` exitosos; UEDI y acuerdo de porcentajes siguen pendientes. |
| Entregables documentales y evidencia de Kanban | Verificado con límite de la captura | Manual web/técnico, contrato, QA, flujos, defensa y participación están versionados; el registro incrusta nueve capturas del tablero y separa una imagen de Milestones. La captura final M4 muestra 63 en Hecho, pero la lista visible empieza en M1 y no identifica tarjetas M4 por separado. |
| Entrega individual UEDI y actuación del Product Owner | Pendiente / parcial | No se consultaron cuentas UEDI ni hay recibos individuales; porcentajes del informe suman 100 % como propuesta sin acuerdo del equipo; no se verificó evidencia de comunicación al tutor ni la exposición oral requerida del Product Owner. El ensayo grupal no es requisito. |
| Rúbrica de calificación | Parcial | Repositorio, CI, planning, Prolog, interfaz, despliegue y reporte tienen evidencia. Quedan el defecto B22 pendiente de despliegue, los comprobantes UEDI, el acuerdo de porcentajes y la exposición del Product Owner; consultar matriz §8. |
| Secciones 9.2–9.6 anunciadas en el índice del enunciado | Pendiente de fuente oficial completa | El archivo disponible termina tras 9.1 y las responsabilidades del PO; no incluye el resumen de puntuaciones, rúbrica analítica, calificación individual, penalizaciones ni comentarios generales que anuncia el índice. No se reconstruyen criterios ausentes. Solicitar el documento completo y volver a evaluar contra él. [Enunciado](<../evidencias/kanban/Proyecto 1 · Logic Detective_ Diagnóstico y Farmacia · Vacaciones Dic 2026.md>), [matriz §8](../matriz-aceptacion.md#8-auditoría-requisito-por-requisito-del-enunciado-oficial-b38). |

## O01–O11, revisión individual de extras

Las corridas automatizadas se vinculan al SHA indicado; “VM” identifica Playwright contra la aplicación desplegada en aquella versión. El recorrido manual actual se describe en la sección previa y no se confunde con CI.

| Extra | Estado | Resultado y evidencia |
|---|---|---|
| O01 · Selección aleatoria | Verificado | Botón visible en Inicio y catálogo; `random-case.spec.ts` pasó en la suite VM `f177100` (28/28, run `48935623389`). No se abrió una sesión aleatoria durante esta auditoría. [Spec](../../frontend/e2e/random-case.spec.ts), [run](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389). |
| O02 · Puntaje | Verificado | Informe manual cerró con puntaje 38; tests cubren cálculo/persistencia. [pytest](../../backend/tests/unit/test_puntuacion.py), [VM B35 `6dd207b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611). |
| O03 · Temporizador | Verificado | El spec de timer y pruebas de API pasaron en la suite VM `f177100` (28/28). [Playwright](../../frontend/e2e/timer.spec.ts), [API](../../backend/tests/test_session_timer_api.py), [run](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389). |
| O04 · Dificultad | Verificado | Consulta Normal observada; el spec comprueba dificultad/cupo y persistencia en VM `f177100` (28/28). [Playwright](../../frontend/e2e/difficulty.spec.ts), [run](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389). |
| O05 · Pistas | Verificado | Normal: se solicitaron dos pistas y se revelaron manualmente dos hallazgos. El spec y pytest cubren progresión, cupo/idempotencia; VM `f177100` (28/28). [Playwright](../../frontend/e2e/progressive-hints.spec.ts), [pytest](../../backend/tests/test_session_hints.py). |
| O06 · Grafo | Verificado | Sección de grafo observada en informe; plunit de grafo, API y Playwright VM `f177100` (28/28). [Playwright](../../frontend/e2e/clinical-graph.spec.ts), [plunit](../../backend/prolog/tests/grafo.plt). |
| O07 · Dosis | Verificado en los casos/fichas verificadas | VM `f4f83bd`, run `48986998833`, pasó `dosis-informe.spec.ts` + B35: 3/3. Ejemplo adulto 28 años/72 kg: 1000 mg cada 6 h, máximo 3000 mg/día, regla `r_dosis_estandar_adulto`. Ondansetrón sigue identificado como ficha parcial y no calculada en un informe manual. [Playwright](../../frontend/e2e/dosis-informe.spec.ts), [plunit](../../backend/prolog/tests/dosis.plt). |
| O08 · PDF | Verificado | Descarga observada; `report-pdf.spec.ts` pasó en VM `f177100` (28/28). [Playwright](../../frontend/e2e/report-pdf.spec.ts), [API](../../backend/tests/test_report_pdf_api.py). |
| O09 · Historial | Verificado con límite de la suite | Informe cerrado recuperado manualmente y en el primer recorrido del spec; los estados vacío/error/reintento usan respuestas simuladas en la UI. VM `f177100` pasó 28/28. [Playwright](../../frontend/e2e/history.spec.ts). |
| O10 · Importación JSON/CSV | Verificado por CI/repositorio | E2E B33 importa ambos formatos desde la UI y confirma el catálogo; pytest cubre validación/transacción. VM B35 `f4f83bd` prueba JSON, edición y reconsulta; no se importó CSV en VM para conservar datos. [B33](../../frontend/e2e/b33-m3-validation.spec.ts#L309), [pytest](../../backend/tests/integration/test_importacion_api.py), [B35](../../frontend/e2e/b35-validacion-final.spec.ts). |
| O11 · Multicaso y estadísticas | Verificado | Estadísticas visibles en la VM auditada; B35 VM `6dd207b` pasó 2/2 y verifica sesión cerrada, informe, PDF, historial y ronda. [Playwright](../../frontend/e2e/multicaso.spec.ts), [API](../../backend/tests/integration/test_multicaso_api.py), [run](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611). |

## Tablero Kanban y milestones

![Tablero de Logic Detective al cierre de M4: 63 tarjetas en Hecho y ninguna en las cuatro columnas restantes](../evidencias/kanban/m4-final.png)

La inspección visual confirma cinco columnas: Backlog 0, Por hacer 0, En progreso 0, En revisión 0 y Hecho 63. El listado visible empieza con B01/M1 y continúa por tarjetas M1; la captura es evidencia del cierre global al final de M4, pero no filtra ni enumera las tarjetas M4 individualmente. Se agregó sin alterar los siete JPEG existentes al [informe de participación](../informe-participacion.md).

El [Drive de grabaciones](https://drive.google.com/drive/folders/1R3SIi4wSFmDJbRJPHwljaPs-q2t90FlX) contiene cuatro videos: `M0-IA1-Proyecto1_GRUPO1_VACDIC2026-.mp4` (83.7 MB), `M1-IA1-Proyecto1_08-12_GRUPO1_VACDIC2026-.mp4` (29 MB), `M2-IA1-Proyecto1_09-12_GRUPO1_VACDIC2026-.mp4` (32.7 MB) y `M3-IA1-Proyecto1_11-12_GRUPO1_VACDIC2026-.mp4` (177 MB). No se encontró una grabación de M4. El README enlaza la carpeta; no se infiere el contenido de las grabaciones por el nombre del archivo.

## Defecto observado en tratamiento respiratorio

**Requisito:** tratamiento seguro o referencia médica, calculados por Prolog con el contexto pertinente; véase la fila B22 en la [matriz de aceptación](../matriz-aceptacion.md).

**Reproducción de solo lectura:** abrir el [informe respiratorio persistido](https://logic-detective.34-132-73-175.sslip.io/consulta/58eaf8cc-505d-4dd5-bd3b-beb68560e309/informe). La bitácora muestra cero acciones/hallazgos revelados; Prolog queda en `evidencia_insuficiente`, pero el informe presenta cinco medicamentos como seguros, incluidos azitromicina y doxiciclina.

**Causa:** `recomendar_tratamiento/9` recibe el diagnóstico y el perfil de seguridad del paciente, pero no los hallazgos revelados de la sesión. En `_evaluate_pharmacy_recommendation`, el backend reemplazaba el resultado no sustentado de Prolog con el diagnóstico escrito por el usuario. Prolog entonces filtraba el catálogo para ese diagnóstico; las cinco opciones indicaban que pasaban filtros de seguridad del perfil, no que el expediente sustentara esa terapia.

**Corrección local:** la API solo llama al evaluador de farmacia para recomendar tratamiento cuando `diagnostico_prolog.estado_diagnostico` es `confirmado_probable` y la candidata pertenece al caso. Si no, persiste `estado_farmacia=evidencia_insuficiente`, una explicación explícita y listas vacías de recomendados, descartados y alternativas. Las alarmas conservan la ruta existente de referencia prioritaria. No se alteraron el catálogo ni las reglas farmacológicas; los casos con diagnóstico sustentado siguen usando los mismos filtros de alergia, contraindicación, edad, embarazo e interacción. La pantalla y el PDF explican que la evidencia revelada no permite seleccionar tratamiento. El informe continúa guardando el estado Prolog y la respuesta farmacéutica para recuperarlos sin volver a ejecutar Prolog.

**Regresiones locales aprobadas:** `test_finish_with_no_revelations_blocks_pharmacy_and_legacy_report_is_compatible` y `test_respiratory_report_needs_session_supported_diagnosis_for_therapy` cubren sesión vacía y parcial y comparan POST de cierre con GET del informe persistido; la prueba del caso personalizado confirma que una candidata sin diagnóstico confirmado tampoco produce medicamentos. `test_finish_and_report_persist_pharmacy_diagnosis_and_contradictions_all_cases` y `test_prolog_engine_recomendar_tratamiento_tres_casos_y_alarma` conservan diagnóstico suficiente, alergias, contraindicaciones, interacciones, alternativas y referencia por alarma. `test_pdf_preserves_insufficient_evidence_without_safe_medication_claim` comprueba el PDF persistido. El E2E [`pharmacy-evidence.spec.ts`](../../frontend/e2e/pharmacy-evidence.spec.ts) finaliza sesiones respiratorias sin hallazgos y parciales, lee el informe y lo recarga: no presenta opciones seguras; se reejecutó después de agregar la aserción de cero tarjetas de recomendación (**1/1**). Resultado en el árbol local de esta rama: pytest **171/171**, plunit **147/147**, Playwright combinado **5/5**, typecheck y build aprobados. [Pruebas API farmacia](../../backend/tests/test_session_report_pharmacy_api.py), [PDF](../../backend/tests/test_report_pdf_api.py), [Prolog farmacia](../../backend/prolog/tests/farmacia.plt).

**Estado de aceptación:** regresiones aprobadas contra la aplicación local construida desde `b33639e` más cambios sin commit. La VM sigue en `b33639e`, que antecede a esta corrección; la observación pública del informe aún no se ha vuelto a probar con una versión desplegada corregida. Por eso B22 permanece **Con defecto / despliegue pendiente de verificación**, y no se atribuye el resultado local a un SHA de GCP. Tras integrar y desplegar por el flujo establecido, volver a abrir el informe o crear sesiones respiratorias vacía y parcial, verificar el estado y ausencia de medicamentos, y registrar el SHA real del deploy. No se pudo desplegar este árbol sin commit/push/merge, que siguen fuera del alcance pedido.

## Funciones respaldadas por pruebas del repositorio

Estas pruebas son el respaldo reproducible para datos que no se atribuyen al recorrido manual en Brave:

| Función | Pruebas y resultado registrado |
|---|---|
| Cálculo de dosis efectiva por edad/peso | VM `f4f83bd`, run `48986998833`, 3/3. Las pruebas incluyen [Playwright dosis](../../frontend/e2e/dosis-informe.spec.ts) y [plunit dosis](../../backend/prolog/tests/dosis.plt). La validación final documenta `1000 mg cada 6 h` (máx. `3000 mg/24 h`) y `r_dosis_estandar_adulto` para la paciente de prueba de 28 años y 72 kg. |
| Importación JSON y CSV desde la web | [Spec B33, línea 309](../../frontend/e2e/b33-m3-validation.spec.ts#L309) importa los dos formatos por UI y verifica los casos en catálogo; también hay [unitarias](../../backend/tests/unit/test_importacion.py) e [integración API](../../backend/tests/integration/test_importacion_api.py). El spec B35 verifica importación JSON, edición y reconsulta. |
| Edición administrativa | [Spec B33, línea 141](../../frontend/e2e/b33-m3-validation.spec.ts#L141) crea/edita caso y verifica persistencia y reflejo en Prolog; [línea 231](../../frontend/e2e/b33-m3-validation.spec.ts#L231) edita medicamento. Las pruebas B33 locales quedaron dentro de su suite 32/32 histórica. |
| Recorrido multicaso de principio a fin | [Playwright multicaso](../../frontend/e2e/multicaso.spec.ts), [API](../../backend/tests/integration/test_multicaso_api.py) y [spec B35](../../frontend/e2e/b35-validacion-final.spec.ts). Validación local: 10/10; VM `6dd207b`: B35 2/2. Incluye cierre de sesión, informe, PDF, historial y estadísticas de ronda. |
| Grafo, PDF e historial | [Grafo](../../frontend/e2e/clinical-graph.spec.ts), [PDF](../../frontend/e2e/report-pdf.spec.ts) e [historial](../../frontend/e2e/history.spec.ts); el Playwright de VM en `f177100` pasó 28/28. |

## Q09: observación histórica y corrección integrada

`docs/qa/resultados-pruebas.md` conserva la observación de Q09 registrada para el SHA histórico `55b439d`: acetaminofén aparecía como alternativa de amoxicilina y la consulta figuraba como aprobada según el criterio anterior. La corrección se integró después en el [PR #98](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/98). La regresión [`q09_alergia_descarta_y_propone_otro_principio_activo`](../../backend/prolog/tests/consultas_catalogo.plt) verifica las alternativas antibióticas compatibles y que acetaminofén no sustituya a amoxicilina. La observación en `resultados-pruebas.md` es histórica, no un defecto actual.

## Entregables, acceso y pendientes

| Recurso | Enlace / acceso |
|---|---|
| Repositorio | [Logic Detective, Grupo 1](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-); lectura pública comprobada al consultar issues sin token. |
| Kanban | [Tablero del proyecto](https://github.com/users/Carbonell-Castillo/projects/2/views/2); [m4-final.png](../evidencias/kanban/m4-final.png) muestra cinco columnas, 63 en Hecho y 0 en las otras cuatro. La lista visible empieza por tarjetas M1. |
| VM | [Aplicación HTTPS](https://logic-detective.34-132-73-175.sslip.io); Deploy `48989596671` confirmó la ejecución del job de despliegue sobre `b33639e`. |
| Manuales, matriz y presentación | [Manual web](../manual-web.md), [manual técnico](../arquitectura-tecnica.md), [matriz de aceptación](../matriz-aceptacion.md), [presentación](../defensa/presentacion.md) y [guion](../defensa/guion-demo.md). |
| Participación y evolución del tablero | [Informe B36 integrado](../informe-participacion.md) y [registro visual cronológico](../evidencias/kanban/evolucion-milestones.md), con las siete capturas JPEG del ZIP, la captura final M4 en PNG, la captura adicional del tablero M1 y la vista separada de Milestones. |
| Grabaciones | [Drive](https://drive.google.com/drive/folders/1R3SIi4wSFmDJbRJPHwljaPs-q2t90FlX); se vieron archivos M0–M3, no M4. El README incluye este enlace. |
| Evidencia manual web | [Inicio](../evidencias/manual-web/01-inicio.png), [catálogo](../evidencias/manual-web/02-catalogo.png), [consulta](../evidencias/manual-web/05-consulta-y-bitacora.png), [cierre](../evidencias/manual-web/06-cierre-confirmado.png), [informe](../evidencias/manual-web/07-informe-final.png), [Historial](../evidencias/manual-web/08-historial.png) y [resolución recuperada](../evidencias/manual-web/08-informe-recuperado-desde-historial.png). |

## Pendientes que requieren acción del equipo

- **Comprobantes de UEDI:** falta una evidencia individual para David, Diego, Gahel y Bruce; no se accedió a cuentas privadas.
- **Porcentajes:** suman 100 % y tienen justificación en B36, pero siguen rotulados como propuesta hasta acuerdo documentado del equipo.
- **Despliegue y VM de B22:** después de integrar y desplegar por el flujo aprobado, registrar el SHA desplegado y repetir el escenario respiratorio sin hallazgos y parcial en la VM. Hasta entonces, el resultado local no cambia el estado del defecto observado en producción.
- **Exposición del Product Owner:** realizar y evidenciar la presentación de máximo cinco minutos durante la calificación. El ensayo grupal no es requisito.
- **Revisión independiente de Diego en B34:** #34 permanece abierta; este paquete queda como material para Diego y no como confirmación de que su revisión ya ocurrió.
- **Fuente completa de la rúbrica:** el índice del enunciado anuncia las secciones 9.2–9.6, ausentes del archivo recibido; solicitar una copia íntegra/oficial para cotejar puntuaciones, rúbrica individual, penalizaciones y comentarios.
- **Medición del objetivo SMART:** registrar la tasa actual de aciertos de las consultas con dataset, método, ejecución y SHA identificables para acreditar el umbral ≥80 %; el resultado 12/12 existente es histórico de `55b439d`.
- **Investigación MYCIN/Buchanan:** adjuntar la fuente académica realmente consultada o dejar constancia de que esa parte no se realizó; no inferirla de las referencias clínicas de casos.
- **Criterio de interfaz en Python:** el frontend actual es Next.js/TypeScript y FastAPI es el backend. Confirmar con el tutor si esta separación cumple el literal del enunciado; si no, adaptar la interfaz.
- **Cuerpos de issues:** comprobar formato de historia de usuario y criterios de aceptación en los 49 issues; la consulta actual solo confirmó asignación, etiqueta y milestone.
- **Comunicación del Product Owner al tutor:** no se encontró evidencia; confirmar con el equipo si hubo situaciones que requerían aviso y adjuntar registros si corresponde.
- **Explicación individual del sistema:** observar durante la calificación que David, Diego, Gahel y Bruce puedan explicar el sistema. No se requiere ni se reporta un ensayo grupal.
- **Issue B38:** #38 permanece abierta para revisión; no se cerró desde esta rama.

### Totales vigentes de la matriz

La matriz de trazabilidad de issues suma **45 verificados, 1 con defecto y 3 pendientes** sobre los 49 registros de trabajo; estos totales no sustituyen los límites de cumplimiento de la auditoría puntual del enunciado. B01/#1 cuenta con capturas de cierre M1–M3, inicio M4 y el estado final global; la revisión visual no filtra tarjetas M4. B22/#22 conserva `Con defecto` mientras la VM siga en `b33639e`: la corrección local pasó sus regresiones, pero requiere despliegue y comprobación del SHA desplegado. Permanecen pendientes B36/#36 (recibos UEDI y acuerdo explícito de porcentajes), B37/#37 (exposición del Product Owner aún no observada) y B38/#38 (revisión independiente de Diego en #34 y de este paquete). También requieren acción la aclaración del lenguaje de interfaz, el cotejo de textos/criterios de los issues, la evidencia de comunicación del PO si aplica y la observación de explicación individual. La exposición queda pendiente en la rúbrica; no se considera el ensayo grupal como requisito.
