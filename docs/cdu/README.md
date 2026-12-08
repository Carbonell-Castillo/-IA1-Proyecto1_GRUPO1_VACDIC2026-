# Casos de Uso — Logic Detective: Diagnóstico y Farmacia

Este documento centraliza el índice y la especificación de Casos de Uso (CDU) de toda la aplicación **Logic Detective: Diagnóstico y Farmacia** (Grupo 1, IA 1), cubriendo tanto el módulo de investigación clínica y farmacia como el módulo administrativo, incluidos los requisitos obligatorios y los 11 alcances opcionales registrados en [alcance.md](../alcance.md) y [matriz-aceptacion.md](../matriz-aceptacion.md).

---

## Índice Maestro y Trazabilidad

| Código | Caso de Uso | Módulo | Actores | Issues Asociados | Diagrama | Flujos |
|---|---|---|---|---|---|---|
| **General** | Diagrama de Alto Nivel (Contexto del Sistema) | Global | Médico Investigador, Administrador | `#2`, `#3`, `#12` | [CDUAltoNivel.jpeg](diagramas/CDUAltoNivel.jpeg) | [Flujo general (#2)](../diagramas/01-flujo-general-sistema.png) |
| **Descomposición** | Descomposición General por Subsistemas (`CDU001`–`CDU006`) | Global | Médico Investigador, Administrador | `#3`, `#4`, `#12`–`#29`, `#39`–`#49` | [CDUDescomposicion.jpeg](diagramas/CDUDescomposicion.jpeg) | [Flujo general (#2)](../diagramas/01-flujo-general-sistema.png) |
| [**CDU001**](#cdu001-gestionar-casos-y-sesiones) | Gestionar Casos y Sesiones | Inicio y Navegación | Médico Investigador, Administrador | `#12`, `#13`, `#39`, `#41`, `#42`, `#49` | [CDU001.jpeg](diagramas/CDU001.jpeg) | [Médico](flujos/CDU001Medico.png) · [Admin](flujos/CDU001Admin.png) |
| [**CDU002**](#cdu002-investigar-caso-clínico) | Investigar Caso Clínico | Investigación (Consulta) | Médico Investigador | `#13`, `#14`, `#18`, `#25`, `#40`, `#43`, `#44` | [CDU002.jpeg](diagramas/CDU002.jpeg) | [Médico](flujos/CDU002Medico.png) |
| [**CDU003**](#cdu003-evaluar-inferencias-y-diagnósticos) | Evaluar Inferencias y Diagnósticos | Investigación y Motor Prolog | Médico Investigador | `#10`, `#14`, `#17`, `#18`, `#20`, `#21`, `#22`, `#24`, `#29`, `#45` | [CDU003.jpeg](diagramas/CDU003.jpeg) | [Médico](flujos/CDU003Medico.png) |
| [**CDU004**](#cdu004-consultar-informes-finales) | Consultar Informes Finales | Investigación e Historial | Médico Investigador | `#29`, `#46`, `#47`, `#49` | [CDU004.jpeg](diagramas/CDU004.jpeg) | [Médico](flujos/CDU004Medico.png) |
| [**CDU005**](#cdu005-administrar-casos-clínicos-y-pacientes) | Administrar Casos Clínicos y Pacientes | Administración | Administrador | `#11`, `#26`, `#28`, `#48` | [CDU005.jpeg](diagramas/CDU005.jpeg) | [Admin](flujos/CDU005Admin.png) |
| [**CDU006**](#cdu006-administrar-catálogo-farmacéutico) | Administrar Catálogo Farmacéutico | Administración y Base de Conocimiento | Administrador | `#11`, `#19`, `#21`, `#27`, `#28` | [CDU006.jpeg](diagramas/CDU006.jpeg) | [Admin](flujos/CDU006Admin.png) |

> **Referencia al flujo macro del sistema (`#2`):** El recorrido general de entrada entre Administración e Investigación y el ciclo base de consulta se enlazan desde [01-flujo-general-sistema.png](../diagramas/01-flujo-general-sistema.png), mientras que cada CDU detallado cuenta con su flujo específico por actor en [`flujos/`](flujos/).

---

## Diagrama de Alto Nivel

La arquitectura funcional de **Logic Detective: Diagnóstico y Farmacia** interactúa con dos actores primarios humanos (**Médico Investigador** y **Administrador**) y un actor secundario automatizado (**Sistema: FastAPI + PostgreSQL + SWI-Prolog**), los cuales operan a través de la aplicación web en **Next.js** comunicada con la API en **FastAPI**, la base de datos **PostgreSQL** y el motor de inferencia **SWI-Prolog** vía **PySwip**. Esta separación delimita claramente la frontera entre la investigación clínica progresiva y la administración del conocimiento, evitando exponer evidencias ocultas durante la resolución de un caso.

![Diagrama de Alto Nivel del Sistema Logic Detective](diagramas/CDUAltoNivel.jpeg)

### Actores del Sistema

| Actor | Tipo | Descripción | Casos de Uso Principales |
|---|---|---|---|
| **Médico Investigador** | Primario / Externo | Usuario principal de la interfaz web (Next.js) en rol clínico académico. Consulta los casos disponibles, selecciona casos de forma manual o aleatoria (`O01`), configura la dificultad (`O04`), abre sesiones individuales o rondas multicaso (`O11`), investiga progresivamente revelando evidencias, solicita pistas (`O05`), consulta la gráfica de relaciones (`O06`), evalúa inferencias de Prolog, emite el diagnóstico final con tratamiento seguro y dosis (`O07`), exporta informes en PDF (`O08`) y revisa su historial (`O09`). | `CDU001` (`CDU001.1`–`CDU001.5`), `CDU002` (`CDU002.1`–`CDU002.6`), `CDU003` (`CDU003.1`–`CDU003.7`), `CDU004` (`CDU004.1`–`CDU004.4`) |
| **Administrador** | Primario / Interno | Encargado de mantener actualizada la base clínica y farmacéutica del sistema. Accede desde la pantalla principal al módulo administrativo, crea y edita casos clínicos y pacientes (`#26`), importa casos desde archivos JSON o CSV (`O10`), administra el catálogo de al menos 15 medicamentos (`#21`, `#27`) e inspecciona los hechos activos cargados en el motor Prolog (`#19`, `#28`). | `CDU001` (`CDU001.1`, `CDU001.6`), `CDU005` (`CDU005.1`–`CDU005.3`), `CDU006` (`CDU006.1`–`CDU006.3`) |
| **Sistema (FastAPI + PostgreSQL + SWI-Prolog)** | Secundario / Interno | Componente automatizado backend (Python 3.11, FastAPI, SQLAlchemy/Alembic, PostgreSQL 17.12, PySwip, SWI-Prolog 9 y generador PDF). Gestiona el aislamiento estricto de sesiones, controla la idempotencia en bitácora y puntuación (`O02`), sincroniza hechos persistidos, ejecuta toda la inferencia simbólica en Prolog (compatibilidad, exclusiones, contradicciones, alarmas, probabilidades, pistas, filtros farmacéuticos y cálculo de dosis) y persiste informes finales inmutables. | Participa transversalmente en `CDU001`–`CDU006` garantizando aislamiento de sesiones, persistencia relacional e inferencia exclusiva en Prolog. |

---

## Diagrama de Descomposición General

![Diagrama de Descomposición General](diagramas/CDUDescomposicion.jpeg)

El sistema **Logic Detective** se descompone en **6 subsistemas funcionales principales** (`CDU001` a `CDU006`), cubriendo tanto el flujo de inicio, investigación clínica y farmacia como el módulo administrativo y los 11 extras:

1. **CDU001 — Gestionar Casos y Sesiones:** Pantalla principal, estado de casos disponibles/iniciados/completados, selección manual o aleatoria (`O01`), configuración de dificultad (`O04`), creación de sesión aislada con temporizador (`O03`), rondas en modo multicaso (`O11`) y acceso al módulo administrativo.
2. **CDU002 — Investigar Caso Clínico:** Visualización inicial del paciente y candidatas sin exponer datos ocultos, revelado progresivo de evidencias (interrogatorio, antecedentes, síntomas/signos y pruebas), línea temporal, bitácora con puntuación (`O02`), pistas progresivas (`O05`) y gráfica de relaciones (`O06`).
3. **CDU003 — Evaluar Inferencias y Diagnósticos:** Evaluación en SWI-Prolog de compatibilidad y criterios mínimos (`#10`), exclusiones (`#20`), contradicciones (`#17`), síntomas de alarma y complicaciones (`#24`), probabilidad y explicación por reglas (`#18`, `#20`), emisión del diagnóstico final con cierre de sesión (`#29`), recomendación farmacéutica segura con descartes y alternativas (`#22`) y cálculo académico de dosis por peso y edad (`O07`).
4. **CDU004 — Consultar Informes Finales:** Generación y consulta del informe final del caso (`#29`), exportación en formato PDF (`O08`), historial de casos resueltos (`O09`) y estadísticas agregadas de rondas multicaso (`O11`).
5. **CDU005 — Administrar Casos Clínicos y Pacientes:** Creación y edición transaccional de casos clínicos, pacientes, candidatas, evidencias, antecedentes y declaraciones (`#26`), importación desde JSON y CSV (`O10`), validación de esquema contra el contrato (`#3`) y sincronización de hechos hacia Prolog (`#11`, `#28`).
6. **CDU006 — Administrar Catálogo Farmacéutico:** Gestión CRUD del catálogo de medicamentos (≥15 fármacos con principio activo, presentación, vía, indicaciones, contraindicaciones, interacciones, dosis y fuentes; `#21`, `#27`), sincronización de catálogo con hechos de Prolog (`#11`, `#28`) y visualización administrativa restringida de las bases de conocimiento activas (`#19`).

---

## CDU001: Gestionar Casos y Sesiones

![CDU001 - Gestionar Casos y Sesiones](diagramas/CDU001.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Gestionar Casos y Sesiones |
| **Código** | CDU001 |
| **Actores** | Médico Investigador, Administrador |
| **Descomposición** | `CDU001.1` Gestionar Sesión y Estado de Casos · `CDU001.2` Gestionar Caso Clínico (`<<include>>` `CDU001.3`, `CDU001.4`) · `CDU001.3` Configurar Nivel de Dificultad · `CDU001.4` Iniciar Sesión Aislada con Temporizador · `CDU001.5` Iniciar Ronda en Modo Multicaso (`<<include>>` `CDU001.4`) · `CDU001.6` Acceder al Módulo Administrativo |
| **Descripción** | Centraliza el punto de entrada de la plataforma web en Next.js. Presenta el nombre, propósito académico y estado de los casos disponibles, permite navegar hacia el módulo administrativo (`CDU001.6`) o seleccionar un caso clínico de forma manual o aleatoria (`CDU001.2` / `O01`) ajustando el nivel de dificultad (`CDU001.3` / `O04`). Crea sesiones aisladas en PostgreSQL con temporizador persistido (`CDU001.4` / `O03`) y habilita rondas en modo multicaso (`CDU001.5` / `O11`). Ver flujo macro en [01-flujo-general-sistema.png](../diagramas/01-flujo-general-sistema.png). |
| **Precondiciones** | Los servicios de Next.js, FastAPI y PostgreSQL están operativos con migraciones Alembic aplicadas y los casos iniciales cargados en base de datos. |
| **Post Condiciones** | El usuario ingresa al módulo administrativo o inicia una sesión aislada (individual o vinculada a una ronda multicaso) en PostgreSQL con `started_at`, dificultad, presupuesto de pistas y todas las evidencias ocultas por defecto. |
| **Flujo Principal** | 1. El Médico Investigador accede a la pantalla principal de Logic Detective (`CDU001.1`).<br>2. Next.js solicita a FastAPI el listado de casos disponibles y el estado de sesiones iniciadas o completadas.<br>3. El Médico Investigador elige el caso clínico de forma manual o mediante selección aleatoria (`CDU001.2`), incluyendo obligatoriamente la configuración de nivel de dificultad (`CDU001.3`) y la creación de la sesión aislada (`CDU001.4`).<br>4. FastAPI crea la sesión en PostgreSQL registrando la hora oficial del servidor para el temporizador y el presupuesto de pistas correspondiente a la dificultad.<br>5. La interfaz redirige a la vista de investigación clínica del caso (`CDU002`). |
| **Flujos Alternos** | **FA1: Selección Aleatoria de Caso (`CDU001.2` — O01/#39)**<br>1. El Médico Investigador solicita iniciar un caso al azar (opcionalmente filtrando por dificultad).<br>2. El sistema selecciona un caso elegible y ejecuta `CDU001.4`; si la lista está vacía, muestra un estado informativo sin fallos.<br><br>**FA2: Configurar Nivel de Dificultad (`CDU001.3` — O04/#42)**<br>1. El usuario selecciona el nivel de dificultad antes de confirmar la sesión.<br>2. El sistema fija el presupuesto de pistas asociado y lo persiste en PostgreSQL para conservarlo tras recargar el navegador.<br><br>**FA3: Iniciar Ronda en Modo Multicaso (`CDU001.5` — O11/#49)**<br>1. El Médico Investigador inicia una ronda multicaso para encadenar varios casos.<br>2. FastAPI crea el registro de la ronda e invoca `CDU001.4` para abrir la primera sesión.<br><br>**FA4: Acceder al Módulo Administrativo (`CDU001.6` — #12)**<br>1. El Administrador consulta el estado general en `CDU001.1` y selecciona el acceso al Módulo Administrativo.<br>2. Next.js navega al panel de gestión de casos (`CDU005`) y catálogo farmacéutico (`CDU006`).<br><br>**FA5: Error de Conexión o Lista Vacía**<br>1. Si FastAPI no responde o no hay casos cargados, Next.js muestra estado vacío o mensaje de error con opción de reintento. |
| **Reglas de Negocio** | RN1: Cada sesión recibe un identificador único; sus evidencias reveladas jamás se mezclan con las de otra sesión.<br>RN2: La hora de inicio del temporizador proviene del servidor backend para mantener consistencia al recargar.<br>RN3: El nivel de dificultad queda fijo al crear la sesión y regula el límite máximo de pistas permitidas.<br>RN4: La selección aleatoria solo elige casos activos disponibles dentro del filtro seleccionado. |
| **Reglas de Calidad** | RC1: La pantalla de inicio maneja explícitamente estados de carga, catálogo vacío y error con reintento.<br>RC2: La creación de sesión debe responder en menos de 500 ms en operación normal. |

### Diagramas de Flujo — CDU001

**Descripción Narrativa del Flujo — Actor Médico Investigador (`CDU001`):**
El flujo inicia al abrir la pantalla principal de la aplicación, donde el sistema consulta los casos clínicos disponibles y su estado. Si existen casos disponibles, el Médico Investigador visualiza la lista con su estado actual, elige el nivel de dificultad y el modo (un caso o varios seguidos en ronda multicaso) y decide entre selección al azar o manual. A continuación el sistema solicita el inicio del caso, crea una sesión independiente, guarda la dificultad, fija el límite de pistas, inicia el cronómetro y abre la pantalla de investigación del caso como resultado final (flujo macro complementario en [01-flujo-general-sistema.png](../diagramas/01-flujo-general-sistema.png)). Como camino alterno, si no hay casos disponibles, se muestra el aviso correspondiente con opción para reintentar la carga y finaliza el flujo.

![Diagrama de Flujo CDU001 - Actor Médico Investigador](flujos/CDU001Medico.png)

**Descripción Narrativa del Flujo — Actor Administrador (`CDU001`):**
El flujo inicia al ingresar a la pantalla principal de la aplicación, donde el sistema verifica el estado general y carga el resumen de casos registrados. Si la plataforma está disponible, el Administrador visualiza el resumen, selecciona el acceso al Módulo Administrativo y como resultado se abre el panel de gestión de casos y medicamentos. Como camino alterno ante indisponibilidad del servicio, la pantalla muestra un mensaje de error con opción para reintentar y termina el flujo.

![Diagrama de Flujo CDU001 - Actor Administrador](flujos/CDU001Admin.png)

---

## CDU002: Investigar Caso Clínico

![CDU002 - Investigar Caso Clínico](diagramas/CDU002.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Investigar Caso Clínico |
| **Código** | CDU002 |
| **Actores** | Médico Investigador |
| **Descomposición** | `CDU002.1` Visualizar el Caso Clínico · `CDU002.2` Gestionar Evidencias Progresivamente (`<<include>>` `CDU002.4`) · `CDU002.3` Consultar Línea Temporal de Síntomas · `CDU002.4` Registrar Acción en Bitácora · `CDU002.5` Solicitar Pista Progresiva (`<<include>>` `CDU002.4`) · `CDU002.6` Visualizar Gráfica de Relaciones |
| **Descripción** | Permite investigar progresivamente un caso clínico abierto sin revelar toda la información al inicio. El usuario revisa motivo de consulta, datos del paciente y candidatas (`CDU002.1`), descubre evidencias por medio de acciones específicas de interrogatorio, antecedentes, signos físicos y pruebas (`CDU002.2`), revisa la cronología de síntomas (`CDU002.3`), solicita pistas graduadas (`CDU002.5` / `O05`) y visualiza la gráfica interactiva de relaciones visibles (`CDU002.6` / `O06`). Cada acción de revelado o pista incluye el registro en la bitácora y actualización de puntuación (`CDU002.4` / `O02`). El ciclo iterativo de consulta se refleja en [01-flujo-general-sistema.png](../diagramas/01-flujo-general-sistema.png). |
| **Precondiciones** | Existe una sesión abierta en PostgreSQL creada mediante `CDU001`. |
| **Post Condiciones** | Las evidencias consultadas quedan reveladas exclusivamente para la sesión actual, persistidas en orden cronológico en la bitácora, con puntuación y contexto Prolog actualizados. |
| **Flujo Principal** | 1. El Médico Investigador visualiza el motivo de consulta, datos iniciales del paciente (edad, peso, embarazo, alergias, condiciones crónicas, medicación actual), lista de 4 candidatas y temporizador (`CDU002.1`).<br>2. Ejecuta acciones de investigación progresiva (`CDU002.2`): interrogar declaraciones del paciente, consultar antecedentes/factores de riesgo, examinar síntomas/signos o solicitar pruebas.<br>3. FastAPI verifica que la sesión esté abierta y registra obligatoriamente la acción en bitácora recalculando la puntuación (`CDU002.4`).<br>4. FastAPI entrega a SWI-Prolog únicamente las evidencias reveladas de esa sesión y devuelve el hallazgo descubierto.<br>5. El usuario consulta la línea temporal de síntomas revelados (`CDU002.3`), solicita una pista progresiva si requiere orientación (`CDU002.5`) o explora la gráfica enfermedad–síntoma–medicamento (`CDU002.6`). |
| **Flujos Alternos** | **FA1: Acción Repetida / Reintento Idempotente (`CDU002.4` — #14, O02/#40)**<br>1. El usuario o el navegador reintenta una acción ya revelada en la misma sesión.<br>2. FastAPI reconoce la acción previa en bitácora, devuelve el estado consistente y evita duplicar el registro o penalizar dos veces el puntaje.<br><br>**FA2: Solicitar Pista Progresiva (`CDU002.5` — #18, O05/#43)**<br>1. El usuario solicita una pista y se registra la solicitud en bitácora (`CDU002.4`).<br>2. Si queda presupuesto según la dificultad, Prolog sugiere una acción basada únicamente en evidencia revelada; si el presupuesto se agotó, devuelve aviso explícito.<br><br>**FA3: Visualizar Gráfica de Relaciones (`CDU002.6` — O06/#44)**<br>1. El usuario abre la vista gráfica de relaciones.<br>2. El sistema construye nodos y aristas únicamente sobre el subconjunto revelado en la sesión; si aún no hay relaciones visibles, muestra un estado vacío informativo.<br><br>**FA4: Acción sobre Sesión Cerrada**<br>1. Si la sesión ya fue cerrada en `CDU003.5`, FastAPI bloquea nuevas acciones de revelado o pista y redirige al informe final (`CDU004`). |
| **Reglas de Negocio** | RN1: Ninguna evidencia oculta puede filtrarse en respuestas JSON, pistas, línea temporal ni nodos de la gráfica.<br>RN2: El avance en una sesión jamás afecta otras sesiones paralelas del mismo caso.<br>RN3: El consumo de pistas no puede exceder el presupuesto fijado por la dificultad.<br>RN4: Toda acción registrada conserva orden secuencial, tipo de acción y marca de tiempo del servidor. |
| **Reglas de Calidad** | RC1: Aislamiento del 100 % entre sesiones verificado mediante pruebas automatizadas en Prolog y API.<br>RC2: El temporizador y la bitácora conservan su estado al recargar la página. |

### Diagramas de Flujo — CDU002

**Descripción Narrativa del Flujo — Actor Médico Investigador (`CDU002`):**
El flujo inicia mostrando el motivo de consulta, los datos del paciente y las enfermedades candidatas, tras lo cual el usuario elige una acción (preguntar, revisar síntomas, pedir prueba, pista o gráfica). El sistema verifica que la sesión siga abierta y distingue si solicitó una pista o una acción de investigación: en el flujo principal registra la acción en la bitácora sin duplicados, actualiza el puntaje y el motor actualiza hallazgos, línea de tiempo y gráfica de relaciones, mostrando el resultado en pantalla en ciclo iterativo hasta que el usuario decide pasar a evaluar el diagnóstico final (ver también el bucle general en [01-flujo-general-sistema.png](../diagramas/01-flujo-general-sistema.png)). Como caminos alternos: si la sesión ya fue cerrada se muestra un aviso y termina; si solicitó pista y aún tiene cupo disponible, se registra la solicitud y el motor genera la pista sin revelar pruebas ocultas; y si se agotaron las pistas de la dificultad elegida, se informa explícitamente al usuario.

![Diagrama de Flujo CDU002 - Actor Médico Investigador](flujos/CDU002Medico.png)

---

## CDU003: Evaluar Inferencias y Diagnósticos

![CDU003 - Evaluar Inferencias y Diagnósticos](diagramas/CDU003.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Evaluar Inferencias y Diagnósticos |
| **Código** | CDU003 |
| **Actores** | Médico Investigador |
| **Descomposición** | `CDU003.1` Evaluar Criterios Mínimos y Exclusiones · `CDU003.2` Detectar Contradicciones Clínicas · `CDU003.3` Identificar Síntomas de Alarma y Complicaciones · `CDU003.4` Consultar Probabilidad y Explicación por Reglas · `CDU003.5` Emitir Diagnóstico Final y Cerrar Sesión (`<<include>>` `CDU003.4`, `CDU003.6`) · `CDU003.6` Recomendar Tratamiento Seguro · `CDU003.7` Calcular Dosis Académica por Peso y Edad (`<<include>>` `CDU003.6`) |
| **Descripción** | Encapsula toda la lógica de inferencia simbólica ejecutada exclusivamente en SWI-Prolog sobre el contexto revelado de la sesión. Permite consultar compatibilidad, criterios mínimos cumplidos/faltantes y exclusiones (`CDU003.1`), detectar contradicciones entre declaraciones y evidencias (`CDU003.2`), identificar signos de alarma que exigen referencia médica y complicaciones asociadas (`CDU003.3`), y revisar la clasificación académica de probabilidad junto con su explicación por reglas (`CDU003.4`). Al emitir el diagnóstico final y cerrar la sesión (`CDU003.5`), incluye obligatoriamente la explicación por reglas (`CDU003.4`) y la recomendación farmacéutica segura con descartes y alternativas (`CDU003.6`), junto con el cálculo académico de dosis por peso y edad (`CDU003.7`). |
| **Precondiciones** | Existe una sesión abierta con contexto válido en PostgreSQL y base de conocimiento y catálogo de ≥15 medicamentos cargados en SWI-Prolog. |
| **Post Condiciones** | Durante la consulta se devuelven inferencias trazables con IDs estables; al emitir el diagnóstico final, la sesión se cierra, se detiene el temporizador y el resultado completo queda persistido para el informe (`CDU004`). |
| **Flujo Principal** | 1. El Médico Investigador solicita análisis lógico de compatibilidad y exclusiones (`CDU003.1`), contradicciones (`CDU003.2`), alarmas/complicaciones (`CDU003.3`) o probabilidad y explicación (`CDU003.4`).<br>2. FastAPI construye el contexto de la sesión (datos del paciente, catálogo vigente y exclusivamente evidencias reveladas) y llama a SWI-Prolog vía PySwip.<br>3. Prolog ejecuta las reglas simbólicas y devuelve para cada candidata su estado (`compatible`, `descartada` o `evidencia_insuficiente`), motivos, evidencias de respaldo e IDs de regla.<br>4. Cuando el usuario concluye la investigación, selecciona su diagnóstico y cierra la sesión (`CDU003.5`).<br>5. El cierre incluye generar la explicación final por reglas (`CDU003.4`) y evaluar el catálogo farmacéutico (`CDU003.6`) filtrando alergias, contraindicaciones, edad, embarazo e interacciones.<br>6. Cuando corresponde recomendar una presentación dosificable, el cálculo académico de dosis por peso y edad (`CDU003.7`) complementa la recomendación segura (`CDU003.6`) contrastando la ficha documentada.<br>7. FastAPI cierra la sesión, detiene el temporizador, fija la puntuación y guarda el resultado final. |
| **Flujos Alternos** | **FA1: Evidencia Insuficiente o Empate Diagnóstico (`CDU003.1`, `CDU003.4` — #10, #20)**<br>1. Las evidencias reveladas no completan los criterios mínimos o mantienen empate entre candidatas.<br>2. Prolog retorna `evidencia_insuficiente` o estado indeterminado indicando los criterios faltantes sin forzar un diagnóstico.<br><br>**FA2: Contradicción Detectada (`CDU003.2` — #17)**<br>1. Prolog detecta incompatibilidad entre dos declaraciones o entre una declaración y una evidencia revelada considerando cronología.<br>2. Devuelve ambos IDs, tipo de contradicción, motivo e ID de regla.<br><br>**FA3: Síntomas de Alarma o Sin Medicamento Seguro (`CDU003.3`, `CDU003.6` — #22, #24)**<br>1. Prolog detecta un signo de alarma o descarta todas las opciones aplicables (por ejemplo AINEs en sospecha de dengue).<br>2. Emite indicación prioritaria de referencia médica y lista cada medicamento descartado con su motivo, dato del paciente y regla; si hay opción segura con otro principio activo, la propone como alternativa.<br><br>**FA4: Dato Faltante o Fuera de Alcance en Dosis (`CDU003.7` — O07/#45)**<br>1. El peso o la edad son desconocidos o quedan fuera del rango de la ficha de referencia.<br>2. Prolog devuelve un estado explícito con el motivo sin extrapolar una dosis no documentada. |
| **Reglas de Negocio** | RN1: Toda inferencia (diagnóstico, contradicción, alarma, descarte farmacéutico y dosis) debe ejecutarse en SWI-Prolog, nunca reemplazarse por condicionales en Python.<br>RN2: Las reglas en Prolog deben emplear hechos, reglas, consultas, variables, predicados, listas, recursividad, unificación, negación y cortes.<br>RN3: Toda alternativa farmacéutica debe usar un principio activo distinto al descartado y superar los mismos filtros de seguridad.<br>RN4: Los resultados tienen propósito exclusivamente académico y no sustituyen el criterio de un profesional de la salud. |
| **Reglas de Calidad** | RC1: Cobertura mínima de ≥10 casos de prueba automatizados con ≥80 % de consultas resueltas correctamente.<br>RC2: Toda conclusión devuelve identificadores estables de reglas, evidencias y fuentes para trazabilidad completa. |

### Diagramas de Flujo — CDU003

**Descripción Narrativa del Flujo — Actor Médico Investigador (`CDU003`):**
El flujo inicia al consultar el análisis del caso o seleccionar el diagnóstico final. El sistema reúne los datos del paciente, el catálogo de medicamentos y exclusivamente las evidencias ya descubiertas en esa sesión; el motor de diagnóstico evalúa enfermedades compatibles, descartes, contradicciones, señales de alarma, complicaciones y nivel de probabilidad. Cuando el usuario envió su diagnóstico final, el motor confirma el diagnóstico más probable y revisa medicamentos seguros: si no hay alarma ni bloqueo total, recomienda un medicamento seguro o alternativa de otro principio activo y calcula la dosis por peso y edad, tras lo cual el sistema detiene el cronómetro, cierra la sesión, guarda el informe final y lo muestra en pantalla. Como caminos alternos: si aún no se emitió diagnóstico final, el motor prepara la explicación con las reglas activadas o indica qué datos faltan y los muestra en pantalla; y si existe una señal de alarma o ningún medicamento resulta seguro, se indica la referencia prioritaria a un médico y se explican los medicamentos descartados antes de cerrar y guardar el informe.

![Diagrama de Flujo CDU003 - Actor Médico Investigador](flujos/CDU003Medico.png)

---

## CDU004: Consultar Informes Finales

![CDU004 - Consultar Informes Finales](diagramas/CDU004.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Consultar Informes Finales |
| **Código** | CDU004 |
| **Actores** | Médico Investigador |
| **Descomposición** | `CDU004.1` Exportar Informe Final a PDF (`<<include>>` `CDU004.3`) · `CDU004.2` Consultar Historial de Casos Resueltos (`<<include>>` `CDU004.3`) · `CDU004.3` Generar Informe Final del Caso · `CDU004.4` Consultar Estadísticas de Rondas Multicaso |
| **Descripción** | Permite generar y consultar el informe consolidado al cerrar una sesión (`CDU004.3`), exportarlo en formato PDF descargable (`CDU004.1` / `O08`), explorar el historial de casos resueltos para reabrir sus informes (`CDU004.2` / `O09`) y revisar las estadísticas agregadas de rondas en modo multicaso (`CDU004.4` / `O11`). |
| **Precondiciones** | Existe al menos una sesión finalizada con su informe persistido en PostgreSQL (en ausencia de sesiones cerradas, el historial y las estadísticas muestran un estado vacío informativo). |
| **Post Condiciones** | El usuario visualiza el informe final inmutable, su historial de casos cerrados o las estadísticas de la ronda multicaso, y descarga opcionalmente el documento PDF. |
| **Flujo Principal** | 1. Al finalizar una sesión en `CDU003.5` o al seleccionarla desde el historial (`CDU004.2`), el sistema invoca la generación/recuperación del informe final del caso (`CDU004.3`).<br>2. Next.js presenta el diagnóstico emitido por el investigador, el diagnóstico inferido por Prolog, reglas activadas, evidencias reveladas, tratamiento recomendado, dosis académica, descartes con motivo, alarmas, duración y puntuación.<br>3. Si el usuario solicita descargar el documento (`CDU004.1`), el backend genera el archivo PDF a partir del informe cerrado (`CDU004.3`) y lo entrega al navegador.<br>4. Desde el panel multicaso (`CDU004.4`), el usuario revisa casos resueltos, puntaje acumulado y tiempo total de las sesiones cerradas de la ronda. |
| **Flujos Alternos** | **FA1: Exportar PDF en Sesión Aún Abierta (`CDU004.1` — O08/#46)**<br>1. El usuario intenta descargar el PDF de una sesión que no ha cerrado.<br>2. FastAPI rechaza la descarga indicando que primero debe emitir el diagnóstico final y generar el informe (`CDU004.3`).<br><br>**FA2: Historial de Casos Vacío (`CDU004.2` — O09/#47)**<br>1. No existen sesiones cerradas en la base de datos.<br>2. La interfaz muestra estado vacío y excluye sesiones todavía abiertas.<br><br>**FA3: Ronda Multicaso con Sesiones Abiertas y Cerradas (`CDU004.4` — O11/#49)**<br>1. Una ronda tiene sesiones completadas y una sesión en curso.<br>2. Las estadísticas agregadas computan únicamente las sesiones cerradas y marcan la restante como pendiente. |
| **Reglas de Negocio** | RN1: Los informes finales son inmutables tras el cierre de sesión; ediciones administrativas posteriores no alteran informes históricos ya emitidos.<br>RN2: El historial (`CDU004.2`) y las métricas multicaso (`CDU004.4`) excluyen estrictamente sesiones abiertas.<br>RN3: El archivo PDF debe reflejar fielmente el contenido del informe mostrado en pantalla. |
| **Reglas de Calidad** | RC1: El PDF exportado soporta textos largos con paginación limpia y codificación UTF-8 completa (tildes y eñes).<br>RC2: La consulta de historial y descarga de PDF debe completarse en menos de 2 segundos. |

### Diagramas de Flujo — CDU004

**Descripción Narrativa del Flujo — Actor Médico Investigador (`CDU004`):**
El flujo inicia al entrar a Informes, Historial o Estadísticas de varios casos, bifurcando según la consulta elegida. En **Historial**, el sistema busca casos finalizados anteriormente, muestra el listado y permite elegir uno para abrir su informe; en **Estadísticas**, calcula totales de casos cerrados, tiempo y puntaje de la ronda y permite abrir un informe cerrado; en **Informe directo**, busca el informe guardado de la sesión y, si ya cerró, muestra diagnóstico, explicación, tratamiento, descartes y puntaje, dando la opción de generar y descargar el archivo PDF en el dispositivo como resultado. Como caminos alternos: si no existen casos resueltos en el historial se muestra un mensaje informativo; si el caso consultado de forma directa aún no tiene informe cerrado se avisa que primero debe finalizar el caso; y si el usuario no desea descargar el PDF ni abrir un informe desde estadísticas, el flujo concluye sin descargas adicionales.

![Diagrama de Flujo CDU004 - Actor Médico Investigador](flujos/CDU004Medico.png)

---

## CDU005: Administrar Casos Clínicos y Pacientes

![CDU005 - Administrar Casos Clínicos y Pacientes](diagramas/CDU005.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Administrar Casos Clínicos y Pacientes |
| **Código** | CDU005 |
| **Actores** | Administrador |
| **Descomposición** | `CDU005.1` Gestionar Casos Clínicos y Pacientes (`<<include>>` `CDU005.3`) · `CDU005.2` Importar Casos Clínicos (`<<include>>` `CDU005.3`) · `CDU005.3` Validar Esquema y Sincronizar Hechos |
| **Descripción** | Permite al Administrador crear y editar casos clínicos completos —paciente (edad, peso, embarazo, alergias, condiciones crónicas, medicación actual), candidatas, evidencias (síntomas, signos, pruebas), antecedentes, declaraciones y cronología— desde la interfaz web (`CDU005.1`) o mediante importación masiva desde archivos JSON y CSV (`CDU005.2` / `O10`). Ambas operaciones incluyen obligatoriamente la validación del esquema común (`#3`) y la sincronización de hechos vigentes para el motor Prolog (`CDU005.3`). |
| **Precondiciones** | El Administrador ingresó al Módulo Administrativo mediante `CDU001.6`. FastAPI y PostgreSQL están disponibles. |
| **Post Condiciones** | El caso nuevo o editado queda persistido atómicamente en PostgreSQL y disponible para traducirse en hechos vigentes en las siguientes consultas de SWI-Prolog. |
| **Flujo Principal** | 1. El Administrador abre la sección de Casos Clínicos en el Módulo Administrativo.<br>2. Selecciona crear un caso nuevo o editar uno existente (`CDU005.1`) completando paciente, candidatas, evidencias, antecedentes y declaraciones.<br>3. Envía los datos a FastAPI, que ejecuta obligatoriamente la validación de esquema, tipos, unidades e integridad referencial (`CDU005.3`).<br>4. Si la validación es exitosa, FastAPI persiste la operación en una transacción atómica de PostgreSQL y deja sincronizados los hechos disponibles para nuevas sesiones en Prolog.<br>5. Next.js confirma el guardado y actualiza el catálogo visible de casos. |
| **Flujos Alternos** | **FA1: Importar Casos desde JSON o CSV (`CDU005.2` — O10/#48)**<br>1. El Administrador carga un archivo `.json` o `.csv` en el importador.<br>2. FastAPI parsea los registros e invoca `CDU005.3` para validar el esquema común del contrato `#3`.<br>3. Si no hay errores ni duplicados inválidos, persiste el caso completo en una sola transacción.<br><br>**FA2: Error de Validación o Integridad (Rollback)**<br>1. Faltan campos obligatorios, se repite un identificador o una referencia apunta a un ID inexistente.<br>2. FastAPI revierte la transacción completa (rollback) sin dejar datos parciales y devuelve el detalle exacto por campo o número de fila.<br>3. La interfaz conserva los datos ingresados en el formulario para su corrección. |
| **Reglas de Negocio** | RN1: Toda edición debe conservar los identificadores estables existentes para mantener trazabilidad en reglas y evidencias.<br>RN2: Un archivo JSON/CSV inválido jamás puede dejar registros parciales en PostgreSQL.<br>RN3: Los cambios persistidos sobreviven reinicios de contenedores y se reflejan en consultas nuevas sin alterar informes cerrados previos. |
| **Reglas de Calidad** | RC1: Atomicidad transaccional del 100 % ante fallos de importación o edición.<br>RC2: Mensajes de error precisos indicando campo o fila afectada en archivos JSON/CSV. |

### Diagramas de Flujo — CDU005

**Descripción Narrativa del Flujo — Actor Administrador (`CDU005`):**
El flujo inicia al ingresar a la sección de Administración de Casos, donde el Administrador elige entre llenar el formulario manual (crear o editar paciente, enfermedades, síntomas y declaraciones) o subir un archivo externo de casos en formato JSON o CSV. Al enviar los datos al sistema, se verifica que todos los campos y relaciones estén completos y válidos; si la validación es exitosa, se guarda el caso completo en la base de datos, se actualizan los datos para futuras consultas del motor y como resultado se muestra la confirmación y la lista de casos actualizada. Como camino alterno, si la información es inválida o incompleta, el sistema cancela el guardado, detalla los errores por campo o fila y los muestra en pantalla sin borrar lo ingresado.

![Diagrama de Flujo CDU005 - Actor Administrador](flujos/CDU005Admin.png)

---

## CDU006: Administrar Catálogo Farmacéutico

![CDU006 - Administrar Catálogo Farmacéutico](diagramas/CDU006.jpeg)

| Campo | Descripción |
|---|---|
| **Nombre** | Administrar Catálogo Farmacéutico |
| **Código** | CDU006 |
| **Actores** | Administrador |
| **Descomposición** | `CDU006.1` Gestionar Catálogo de Medicamentos (`<<include>>` `CDU006.2`) · `CDU006.2` Sincronizar Catálogo con Hechos · `CDU006.3` Visualizar Bases de Conocimiento |
| **Descripción** | Administra el catálogo farmacéutico académico (mínimo 15 medicamentos distintos con principio activo, presentación, vía, indicaciones, contraindicaciones, interacciones, dosis de referencia y fuente; `#21`, `#27`) incluyendo automáticamente la sincronización con los hechos consultados por Prolog (`CDU006.2`). Adicionalmente ofrece la vista administrativa exclusiva de inspección de las bases de conocimiento activas cargadas en el motor (`CDU006.3` / `#19`). |
| **Precondiciones** | El Administrador se encuentra en el Módulo Administrativo. PostgreSQL y SWI-Prolog vía PySwip están operativos. |
| **Post Condiciones** | Los medicamentos creados o editados persisten en PostgreSQL, se reflejan de inmediato en las siguientes consultas de recomendación farmacéutica de Prolog y son verificables en la vista de base de conocimiento. |
| **Flujo Principal** | 1. El Administrador ingresa al apartado de Farmacia dentro del Módulo Administrativo (`CDU006.1`).<br>2. Crea un nuevo registro o edita uno existente definiendo principio activo, presentación, vía, indicaciones, contraindicaciones, interacciones, dosis de referencia y fuente documental.<br>3. FastAPI valida campos obligatorios y persiste el cambio en PostgreSQL, ejecutando obligatoriamente la sincronización de hechos del catálogo para Prolog (`CDU006.2`).<br>4. El Administrador abre la vista de Bases de Conocimiento (`CDU006.3`) para inspeccionar los hechos activos (casos, pacientes, evidencias y medicamentos) que utiliza el motor de inferencia y confirmar que el cambio ya está vigente. |
| **Flujos Alternos** | **FA1: Error de Validación en Medicamento (`CDU006.1` — #27)**<br>1. El formulario contiene un identificador duplicado, principio activo vacío o unidad de dosis inconsistente.<br>2. FastAPI rechaza el guardado y devuelve los errores por campo sin afectar el catálogo vigente.<br><br>**FA2: Consulta Directa de Bases de Conocimiento (`CDU006.3` — #19)**<br>1. El Administrador accede directamente a visualizar las bases de conocimiento activas sin editar previamente un fármaco.<br>2. FastAPI expone los hechos activos cargados por categoría sin permitir acceso a esa vista desde el flujo normal de investigación (`CDU002`). |
| **Reglas de Negocio** | RN1: La vista de bases de conocimiento (`CDU006.3`) es exclusiva del Módulo Administrativo y nunca debe ser accesible desde el módulo de investigación.<br>RN2: El catálogo base debe mantener al menos 15 medicamentos distintos con trazabilidad documental.<br>RN3: Todo cambio guardado en PostgreSQL debe reflejarse inmediatamente en la siguiente consulta ejecutada en SWI-Prolog (`#28`). |
| **Reglas de Calidad** | RC1: Consistencia del 100 % entre los registros guardados en PostgreSQL, los hechos mostrados en la vista administrativa y la inferencia ejecutada por SWI-Prolog. |

### Diagramas de Flujo — CDU006

**Descripción Narrativa del Flujo — Actor Administrador (`CDU006`):**
El flujo inicia al ingresar a Farmacia o Base de Conocimiento dentro de Administración y elegir la operación deseada. Si opta por **Gestionar medicamentos**, agrega o edita medicamento, usos, restricciones y dosis, envía los cambios para validar completitud y ausencia de duplicados y, si es válido, guarda el medicamento, actualiza la información del motor y muestra confirmación, dando opción de pasar a revisar la base de conocimiento activa. Si selecciona **Ver base de conocimiento** (directamente o tras guardar), el sistema solicita la vista de información cargada en el motor, obtiene la lista actual de casos, evidencias y medicamentos activos y la muestra actualizada en pantalla como resultado. Como camino alterno, si el medicamento no es válido, se indican los campos por corregir en el formulario y finaliza sin alterar el catálogo; y si tras guardar decide no inspeccionar la base de conocimiento, el flujo concluye inmediatamente.

![Diagrama de Flujo CDU006 - Actor Administrador](flujos/CDU006Admin.png)
