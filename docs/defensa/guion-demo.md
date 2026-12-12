# Guion de demo y ensayo — B37

## Objetivo y fuentes

La issue [#37](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/37) pide una presentación de hasta cinco minutos con problema, usuario, valor y demo, y que cada integrante explique su aporte y un PR que revisó.

Fuentes usadas: [README](../../README.md), [manual web](../manual-web.md), [matriz de aceptación](../matriz-aceptacion.md), [bitácoras](../bitacoras/), [recorrido E01 del caso de fiebre](../qa/recorrido-caso-fiebre.md) y el [informe de participación B36](../informe-participacion.md). El informe quedó integrado por el [PR #99](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/99), merge `77677cb`; se usa como fuente de roles y aportes.

## Qué está integrado y qué se comprobó en la VM

- **Base de este ensayo:** rama `docs/37-preparar-defensa`, actualizada y rebasada sobre `origin/main` `77677cb3848f3071a251eb1e84b5122c8bfa6839`, que integra el PR #99 de B36.
- **VM:** su último SHA registrado sigue siendo `6361726` en el registro de despliegue. En la preparación técnica de esta defensa, una comprobación de solo lectura consultó la portada, `/api/cases`, `/historial`, `/api/demo-prolog` y la recuperación del informe persistido; devolvieron HTTP 200. `/api/demo-prolog` informó `health.ok=true`; una consulta sin evidencia devolvió `evidencia_insuficiente` y otra con dos hallazgos devolvió `compatible`. La API pública no expone el SHA activo para compararlo independientemente.
- **Estado previo de la demo VM:** `caso_fiebre_01` está resuelto, no tiene sesión activa y tiene un informe persistido. La lista consultada tenía dos sesiones cerradas y ninguna abierta. La tarjeta ofrece iniciar una nueva sesión; el flujo probado en E01 usa **Configurar e Iniciar** y el selector puede mostrar **Nuevo** para un caso resuelto.
- **Límite del despliegue:** `6361726` es anterior a la integración de O09/#47 en PR #92. La página desplegada de Historial consulta el listado general y puede mostrar sesiones abiertas. La demo corta deja abierta la sesión recién creada y selecciona una fila cerrada previa de Fiebre por su estado. No se afirmará que la VM excluye automáticamente sesiones abiertas. La versión en `origin/main` sí implementa el filtro de cerradas.
- **Fuera del recorrido principal:** temporizador O03, PDF, importación, multicaso y los demás extras. No hacen falta para explicar el flujo y algunas funciones no están en el SHA desplegado.
- **Evidencia local:** el E2E de fiebre documenta las ocho revelaciones, la regla `r_comp_dengue_clinica`, el cierre y el informe recuperado. El recorrido E01 registra 4/4 pruebas en CI en PR #67, ejecución [48239903722](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48239903722). Es evidencia local/CI anterior, no una ejecución del flujo completo en la VM para B37.

## Preparación técnica de la demo

**Duración objetivo:** 4:40; margen restante: 0:20 hasta el máximo de cinco minutos.

**Entorno en vivo:** abre `https://logic-detective.34-132-73-175.sslip.io` y ten preparada otra pestaña con `/casos`. No muestres credenciales ni información que no pertenezca a los casos ficticios.

Antes de presentar, confirma que el caso sigue sin sesión activa y que `/historial` contiene al menos una fila cerrada de Fiebre con informe. Si ese estado preparado cambió, usa las capturas de respaldo en lugar de abrir un informe de otra sesión o crear uno durante la demo.

**Estado inicial observado:** `caso_fiebre_01` sin sesión abierta; hay una resolución persistida de una sesión cerrada. La demo crea una sesión nueva para mostrar la consulta y después abre el informe de la sesión cerrada que ya estaba preparada. El informe que se abre no corresponde a la sesión que se acaba de iniciar. Así se muestra la recuperación persistida sin consumir el tiempo del cierre completo.

**Resultado esperado en la demo corta:** tras revelar `ev_fiebre_alta`, Dengue continúa en **Evidencia insuficiente** y el panel muestra el resultado y su explicación con el contexto revelado. En Historial se abre el informe de una sesión cerrada previa y la URL queda vinculada a su identificador. El recorrido local completo E01, con ocho hallazgos, cierre con Dengue y recuperación del mismo informe, está documentado aparte en el enlace de QA de arriba; no se atribuye esa ejecución previa a la VM ni a este ensayo.

### Acciones exactas

1. Abre `/casos`; en la tarjeta `caso_fiebre_01`, pulsa **Nuevo** (estado resuelto) o **Configurar e Iniciar** si esa es la etiqueta visible.
2. En **Configurar e Iniciar Sesión**, elige **Fácil** (la modalidad de la prueba E01) y pulsa **Iniciar Sesión**.
3. En **Signos**, pulsa **Consultar** para `ev_fiebre_alta`.
4. Muestra **Hipótesis y Explicación (SWI-Prolog)**. Señala que Dengue sigue en **Evidencia insuficiente** con un solo hallazgo y explica el resultado a partir de lo que el panel muestra. La evidencia oculta no se envía al motor.
5. Abre `/historial`, localiza una fila **Cerrada** del caso de fiebre y pulsa **Ver resolución**. Confirma que la URL `/consulta/<id>/informe` corresponde a la sesión cerrada y que se abre el informe persistido. Aclara que es la sesión preparada antes de la demo, no la sesión recién iniciada.

La sesión que se abrió para mostrar la consulta queda **En curso**. Al terminar el ensayo, reanúdala y ciérrala o restablece el estado de prueba por el procedimiento del entorno antes de repetir la demo. La VM desplegada puede listar también sesiones abiertas, así que el operador debe elegir la fila cerrada por estado.

## Guion cronometrado

Los tiempos son acumulados desde el inicio. Quien no opera la pantalla mantiene visible la diapositiva asignada; al cambiar de presentador, se hace una sola transición verbal.

### David · 0:00–0:45 · problema, usuario y valor

**Pantalla:** diapositiva 1. No navegar todavía.

**Diálogo:** “En un caso clínico los datos llegan poco a poco. Quien aprende a razonar con ellos necesita ver qué sabemos, qué falta y por qué cambia una hipótesis. Logic Detective está pensado para estudiantes que exploran casos ficticios: revela los hallazgos bajo una acción explícita, relaciona resultados con reglas y conserva la resolución de la sesión. El motor ayuda a explicar el razonamiento; no sustituye atención profesional.”

“Yo coordiné el backlog y contribuí al caso respiratorio, a las explicaciones y pistas básicas de consulta y a la vista protegida de la base de conocimiento. Al revisar el PR #64 de Gahel, revisé el selector, los estados de los casos y la navegación a sesión; la bitácora registra también filtros, recuperación ante error, typecheck y build. Gahel, muéstranos ese flujo.”

**Referencia:** [PR #64](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/64) y [bitácora de Gahel](../bitacoras/gahel.md). La bitácora documenta la aprobación de David y los resultados de validación; no hay que afirmar que David ejecutó personalmente cada comando.

### Gahel · 0:45–2:25 · consulta web y persistencia

**Pantalla y diálogo:**

- **0:45, transición de diapositiva 2 a la demo:** cambia a la diapositiva 3 y di: “Veamos estas ideas en un caso concreto: Fiebre.” Luego abre `/casos`.
- **0:45–0:58:** encuentra `caso_fiebre_01` y pulsa **Nuevo** o **Configurar e Iniciar**. “La interfaz conserva el flujo habitual para abrir la sesión del caso.”
- **0:58–1:10:** elige **Fácil** y pulsa **Iniciar Sesión**. “FastAPI crea la sesión y la consulta queda asociada a su identificador.”
- **1:10–1:28:** en **Signos**, pulsa **Consultar** para `ev_fiebre_alta`. “El hallazgo se muestra tras una acción explícita y queda registrado en esta sesión.”
- **1:28–1:43:** señala **Hipótesis y Explicación (SWI-Prolog)**. “Con un solo hallazgo Dengue sigue en evidencia insuficiente. El motor razona con lo revelado; todavía hacen falta datos.”
- **1:43–1:57:** abre `/historial`, localiza la sesión cerrada previa de Fiebre y pulsa **Ver resolución**. “Ahora recuperamos un informe que ya estaba guardado.”
- **1:57–2:12:** muestra la identificación de sesión y el diagnóstico del informe. “Es el informe persistido de la sesión cerrada anterior, no de la consulta que acabamos de iniciar.”
- **2:12–2:25:** resume su aporte y revisión en una frase: “Integré el flujo web con FastAPI y PySwip, y en el PR #55 revisé el contrato Python–Prolog y su prueba reproducible.”

**Referencia:** [PR #55](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/55) y [bitácora de Diego](../bitacoras/diego.md). La aprobación de Gahel está registrada allí; el contrato, los nueve casos plunit y la consulta PySwip son el alcance/evidencia de ese PR.

### Diego · 2:25–3:30 · hechos y reglas

**Pantalla:** el informe persistido de la sesión cerrada preparada o la diapositiva 4; no cambiar datos.

**Diálogo:** “Prolog recibe hechos con identificadores estables y distingue los estados de cada hallazgo. La sesión aporta solo lo que se consultó; una descripción oculta no participa. Las reglas combinan signos, síntomas, antecedentes y pruebas para producir el estado y su explicación. Aquí la combinación clínica y el viaje sostienen la regla de compatibilidad de Dengue. Las pruebas negativas explican por qué se descartan las otras candidatas.”

“Yo modelé el contrato de casos y las reglas Prolog. Al revisar el PR #53 de Bruce comprobé el entorno que permite reproducir esa cadena: Docker y Compose, el chequeo PySwip y las instrucciones para levantar PostgreSQL, API y web. La revisión y las pruebas de contenedores están registradas en la bitácora. Bruce, cuéntanos cómo se verificó el despliegue.”

**Referencia:** [revisión de Diego en PR #53](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/53#pullrequestreview-6215788460) y [bitácora de Bruce](../bitacoras/bruce.md). La evidencia del PR incluye configuración Compose, prueba `PySwip OK` y servicios saludables.

### Bruce · 3:30–4:25 · calidad y despliegue

**Pantalla:** diapositiva 4. Muestra el resultado resumido del smoke test, sin tokens ni variables secretas.

**Diálogo:** “El pipeline valida los componentes y el despliegue publica la versión aprobada por SHA. La preparación técnica de esta defensa consultó la portada, el catálogo, Prolog y un informe guardado: las rutas consultadas respondieron 200; Prolog informó salud correcta, evidencia insuficiente sin hallazgos y compatibilidad con dos hechos. El último SHA de despliegue registrado es `6361726`.”

“Mi aporte cubre Docker, Compose, CI, QA y el despliegue HTTPS. En el PR #50 revisé la planificación: las issues y milestones enlazados y la evidencia del tablero de cinco columnas. Mi aprobación quedó en el historial del PR. Para esta defensa, la base revisada es `origin/main` `77677cb`; el último SHA de la VM sigue registrado como `6361726`. El filtro cerrado del O09 todavía no está en esa versión de la VM.”

**Referencia:** [PR #50 y aprobación de Bruce](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/pull/50#pullrequestreview-6214711476), [bitácora de David](../bitacoras/david.md) y [registro de despliegue](../deploy/operacion-vm.md#registro-de-despliegues). La revisión registra aprobación del PR; las comprobaciones de backlog y tablero constan en el cambio y la bitácora.

### David · 4:25–4:40 · cierre

**Pantalla:** diapositiva 5.

**Diálogo:** “El usuario puede consultar hallazgos, entender cómo cambian las hipótesis, cerrar el caso y recuperar la resolución. Dejamos la bitácora y el informe como evidencia. Es una herramienta académica basada en casos ficticios, no un sistema de diagnóstico para pacientes. Gracias.”

## Plan alterno si la demo se atrasa o falla la VM

**Si la VM responde pero el cierre consume tiempo:** termina de explicar la hipótesis y abre en Historial el informe cerrado que ya está preparado. La sesión nueva quedará como **En curso** en la VM desplegada; señala la fila cerrada del caso previo y no afirmes que el filtro de O09 oculta sesiones abiertas. Antes de otro ensayo desde cero, reanuda y cierra esa sesión o usa una base aislada.

**Si falla la conexión:** pasa a las capturas locales siguientes. Di explícitamente que es respaldo estático de una ejecución local, no la VM en vivo.

1. [Portada y navegación](../evidencias/manual-web/01-inicio.png)
2. [Catálogo de casos](../evidencias/manual-web/02-catalogo.png)
3. [Consulta inicial](../evidencias/manual-web/04-consulta-inicial.png)
4. [Hallazgos y bitácora](../evidencias/manual-web/05-consulta-y-bitacora.png)
5. [Informe final](../evidencias/manual-web/07-informe-final.png)
6. [Historial](../evidencias/manual-web/08-historial.png)
7. [Informe recuperado desde Historial](../evidencias/manual-web/08-informe-recuperado-desde-historial.png)

## Ensayo grupal

El ensayo de los cuatro integrantes queda pendiente. En el ensayo, cada integrante explica su aporte y el PR que revisó. La presentación completa debe durar como máximo cinco minutos.

## Registro de verificación técnica de preparación

Comprobación de solo lectura hecha al preparar B37:

| Entorno | SHA asociado | Resultado observado |
|---|---|---|
| VM HTTPS `logic-detective.34-132-73-175.sslip.io` | Último SHA registrado: `6361726`; la ruta pública no expone el SHA activo para verificarlo independientemente. | Portada, `/api/cases`, `/historial`, `/api/demo-prolog` y el endpoint del último informe de `caso_fiebre_01` respondieron 200. El caso figura resuelto y sin sesión activa. `demo-prolog` dio salud correcta, `evidencia_insuficiente` sin hallazgos y `compatible` con dos hechos. No se creó ni modificó una sesión en esta comprobación. |
| Código revisado localmente | `origin/main` `77677cb3848f3071a251eb1e84b5122c8bfa6839` | La base incluye el informe B36 integrado. Se comparó el Historial actual con el código del SHA de VM registrado; O09 integrado filtra sesiones cerradas, mientras que el desplegado lista sesiones generales. No se ejecutó la demo interactiva en esta preparación. |
| Evidencia local versionada | CI de PR #67 sobre `ee05fd4` | E01 de Playwright: 4/4 pruebas en la ejecución 48239903722. Este resultado acredita la ejecución local/CI indicada, no una prueba del mismo recorrido contra la VM. |

La inspección visual interactiva del navegador no estuvo disponible durante la preparación. El smoke test HTTP sí confirmó que la VM y sus endpoints de consulta están accesibles. La secuencia completa y el ensayo grupal deben confirmarse en la presentación real.
