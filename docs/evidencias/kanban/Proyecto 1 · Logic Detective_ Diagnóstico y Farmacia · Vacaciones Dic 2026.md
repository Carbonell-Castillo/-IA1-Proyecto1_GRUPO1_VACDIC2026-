Universidad San Carlos de Guatemala

Facultad de ingeniería. Ingeniería en ciencias y sistemas Título del Proyecto: Logic Detective: Diagnóstico y Farmacia Laboratorio de Inteligencia Artificial 1 · Escuela de Vacaciones Diciembre 2026 PONDERACIÓN: 30 pts

## Índice


| 9.1 Requisitos para optar a la calificación | 12 |
| --- | --- |
| 9.2 Resumen de Puntuaciones | 13 |
| 9.3 Rúbrica analítica | 14 |
| 9.4 Calificación individual | 16 |
| 9.5 Penalizaciones | 16 |
| 9.6 Comentarios Generales | 17 |

## 1. MARCO FORMATIVO

## 1.1. Valor

| Nombre del valor | ¿Cómo se aplica en tu laboratorio? |
| --- | --- |
| Nombre del valor | Pensamiento crítico y perseverancia |
| ¿Cómo se aplica en | Los estudiantes deberán analizar síntomas, signos y resultados de pruebas, |
| el laboratorio? | comparar lo que declara el paciente con la evidencia clínica, identificar |
|   | contradicciones y construir diagnósticos fundamentados mediante reglas |
|   | lógicas. La perseverancia se aplicará al depurar hechos, consultas y |
|   | predicados en Prolog, revisando los resultados hasta obtener inferencias |
|   | coherentes y verificables. Además, deberán evitar diagnósticos basados en |
|   | un solo síntoma y justificar cada conclusión y cada medicamento |
|   | recomendado mediante el razonamiento implementado en el sistema. |

## 1.2. Competencia(s)

| Tipo de Competencia |   |
| --- | --- |
| Competencia general del | Aplica principios básicos de ingeniería, ciencias de la computación y |
| curso | sistemas de información y comunicación en la formulación y |
|   | resolución adecuada de problemas complejos. |
| Competencia específica | Desarrolla hechos, reglas, expresiones y predicados recursivos |


| del curso | mediante el uso de cláusulas, ciclos, listas, unificación, negación y |
| --- | --- |
|   | cortes en Prolog para modelar bases de conocimiento y resolver |
|   | problemas de inferencia lógica. |

## 1.3. Objetivo SMART

| SMART | Definición | Objetivo redactado |
| --- | --- | --- |
| Específico | El objetivo es | Los estudiantes serán capaces de diseñar e implementar |
| (¿Qué?) | concreto y tangible. | un sistema experto de diagnóstico denominado Logic |
|   |   | Detective: Diagnóstico y Farmacia, en el que |
|   |   | representarán pacientes, enfermedades, síntomas, |
|   |   | signos, pruebas, antecedentes, declaraciones y |
|   |   | medicamentos mediante hechos y reglas de Prolog, para |
|   |   | inferir un diagnóstico y recomendar un tratamiento |
|   | seguro. |   |
| Medible | El objetivo tiene una | El sistema deberá incluir al menos tres casos clínicos, |
| (¿Cuánto?) | medida objetiva de | cuatro enfermedades candidatas por caso, diez |
|   | éxito. | evidencias clínicas, diez reglas de inferencia, un |
|   |   | catálogo de al menos quince medicamentos y un |
|   |   | conjunto mínimo de diez casos de prueba, resolviendo |
|   |   | correctamente al menos el 80 % de las consultas |
|   |   | evaluadas. El trabajo de los cuatro integrantes deberá |
|   |   | quedar registrado en issues, pull requests revisados y |
|   |   | los milestones definidos por el propio equipo. |
| Alcanzable | El objetivo debe ser | El proyecto será desarrollado utilizando SWI-Prolog, |
| (¿Cómo?) | posible con los | Python y PySwip, aplicando los contenidos trabajados en |
|   | recursos disponibles. | clase: hechos, reglas, consultas, variables, predicados, |
|   |   | listas, recursividad, unificación, negación y cortes. |
| Realista | El objetivo contribuye | El proyecto permitirá fortalecer el pensamiento lógico, el |
| (¿Para qué?) | a metas más amplias. | análisis de información, la detección de contradicciones |
|   |   | y la toma de decisiones fundamentadas, competencias |
|   |   | necesarias para desarrollar posteriormente sistemas |
|   |   | inteligentes más complejos, como los sistemas de apoyo |


| SMART | Definición | Objetivo redactado |
| --- | --- | --- |
|   |   | a la decisión clínica. |
| A Tiempo | El objetivo tiene fecha | El sistema deberá completarse en un plazo máximo de |
| (¿Cuándo?) | límite o mejor aún un | nueve días (del 3 al 11 de diciembre de 2026), |
|   | cronograma de hitos | realizando entregas progresivas de análisis, base de |
|   | de progreso. | conocimiento, motor de inferencia, integración, pruebas |
|   |   | y documentación. |

## 2. Resumen Ejecutivo

El proyecto Logic Detective: Diagnóstico y Farmacia consiste en el diseño e implementación de un sistema experto basado en lógica computacional e inferencia utilizando Prolog como motor principal de razonamiento, integrado con una aplicación desarrollada en Python. El problema que se busca resolver es la dificultad para analizar de manera objetiva múltiples síntomas, signos, resultados de pruebas, antecedentes y declaraciones de un paciente, y para elegir después un medicamento que no esté contraindicado ni interactúe con su tratamiento actual, simulando el razonamiento de un médico que investiga un caso como un detective. Como solución, se desarrollará un sistema capaz de representar hechos, reglas y relaciones lógicas para analizar casos clínicos, descartar diagnósticos, detectar contradicciones, determinar el diagnóstico más probable, recomendar medicamentos seguros y justificar cada conclusión mediante inferencia lógica. A través de este proyecto, los estudiantes fortalecerán competencias en programación lógica, modelado de bases de conocimiento, desarrollo de sistemas expertos, integración entre Python y Prolog, resolución de problemas complejos y documentación técnica, aplicando conceptos como hechos, reglas, listas, recursividad, unificación, negación y cortes.

## 3. Enunciado del Proyecto

El proyecto Logic Detective: Diagnóstico y Farmacia tiene como finalidad desarrollar un sistema experto capaz de analizar casos clínicos mediante técnicas de lógica e inferencia. El sistema permitirá representar pacientes, enfermedades, síntomas, signos, resultados de pruebas, antecedentes, declaraciones del paciente y medicamentos, utilizando una base de conocimiento implementada en Prolog.

A partir de la información registrada, el sistema realizará inferencias para identificar enfermedades compatibles, descartar diagnósticos, detectar contradicciones entre lo que declara el paciente y la evidencia clínica, establecer el nivel de probabilidad de cada diagnóstico, determinar el diagnóstico más probable y recomendar medicamentos que no estén contraindicados para ese paciente, justificando cada conclusión mediante reglas lógicas. El proyecto busca simular el razonamiento de un médico que


investiga un caso, demostrando cómo la inteligencia artificial simbólica puede emplearse para apoyar la toma de decisiones basada en conocimiento.

Nota: el sistema tiene fines exclusivamente académicos. Los casos y medicamentos pueden basarse en información médica general, pero el sistema no sustituye el criterio de un profesional de la salud y no debe usarse con pacientes

reales.

- 3.1 Descripción del problema a resolver

En una consulta médica o en el mostrador de una farmacia es común encontrar una gran cantidad de información proveniente de diferentes fuentes: lo que el paciente cuenta, los signos que se observan, los resultados de laboratorio, los antecedentes, las alergias y los medicamentos que ya toma. Además, varias enfermedades comparten síntomas, y el paciente puede omitir u olvidar datos o contradecirse. Analizar toda esta información de forma manual puede ser un proceso lento, propenso a errores y susceptible a interpretaciones subjetivas, y una mala elección del medicamento puede causar una reacción adversa.

El objetivo de este proyecto es diseñar e implementar un sistema experto denominado Logic Detective: Diagnóstico y Farmacia, capaz de representar un caso clínico mediante una base de conocimiento en Prolog, donde cada hecho y regla contribuya al razonamiento lógico del sistema. A partir de las evidencias ingresadas, el motor de inferencia deberá determinar qué enfermedades son compatibles con los síntomas, los factores de riesgo y la evolución del caso, identificar inconsistencias entre declaraciones y evidencias, descartar diagnósticos que no cumplen sus criterios, concluir el diagnóstico más probable y recomendar un tratamiento seguro, generando una explicación del razonamiento seguido.

De esta manera, el proyecto permitirá aplicar técnicas de inteligencia artificial simbólica para modelar conocimiento, realizar inferencias y apoyar la toma de decisiones, simulando el comportamiento de un

sistema experto de diagnóstico como los que dieron origen a esta rama de la IA.

- 3.2 Alcance del proyecto

El sistema inteligente Logic Detective: Diagnóstico y Farmacia estará compuesto por tres componentes principales: un módulo de consulta, destinado al usuario que resolverá los casos clínicos; un módulo administrativo, encargado de gestionar los casos clínicos y el catálogo de medicamentos; y un motor de inferencia desarrollado en Prolog, responsable de analizar hechos, aplicar reglas y generar conclusiones lógicas.

La aplicación deberá desarrollarse bajo una arquitectura web, contenerizarse mediante Docker y Docker Compose, incluir pruebas automatizadas, incorporar un proceso básico de CI/CD y desplegarse en una máquina virtual en la nube utilizando AWS o Google Cloud Platform.

La lógica relacionada con la identificación de enfermedades compatibles, el descarte de diagnósticos, la

detección de contradicciones, la determinación del diagnóstico y la recomendación de medicamentos


deberá implementarse en Prolog. Python se utilizará para la API, la integración con Prolog, la administración de datos y la comunicación con la interfaz.

## Casos clínicos

El sistema deberá modelar al menos tres casos clínicos. Se proponen los siguientes; el grupo podrá sustituir alguno por otro caso de complejidad equivalente, previa autorización del tutor:

- 1. Fiebre y dolor de cuerpo: dengue, influenza, COVID-19 o faringitis bacteriana. Importa descartar dengue antes de recomendar un antiinflamatorio, porque los AINE como el ibuprofeno están contraindicados en ese caso.

- 2. Malestar digestivo: gastroenteritis viral, intoxicación alimentaria, amebiasis o gastritis. Se apoya en el tiempo de evolución, los alimentos consumidos y los resultados de laboratorio.

- 3. Problema respiratorio: resfriado común, rinitis alérgica, sinusitis o bronquitis. El paciente tiene una alergia o un tratamiento previo que limita los medicamentos posibles.

Cada caso debe tener un paciente con datos completos (edad, peso, embarazo, alergias, enfermedades crónicas y medicamentos que ya toma), porque esa información determina qué medicamentos se pueden recomendar.

## Elementos de cada caso clínico

| Elemento | Descripción |
| --- | --- |
| Enfermedad candidata | Cada uno de los diagnósticos posibles que el sistema evalúa |
|   | (diagnóstico diferencial). |
| Evidencia | Síntoma, signo o resultado de prueba del paciente. |
| Antecedente o factor de | Viaje, exposición, alimentos consumidos, contacto con enfermos, |
| riesgo | enfermedades crónicas. |
| Declaración | Lo que dice el paciente o un familiar; puede omitir datos o contradecir |
|   | la evidencia. |
| Criterio de diagnóstico | Síntomas cardinales, factores de riesgo y evolución que hacen |
|   | compatible una enfermedad. |
| Criterio de exclusión | Hallazgo que descarta, o no permite descartar, un diagnóstico. |


| Elemento | Descripción |
| --- | --- |
| Enfermedad asociada | Complicación o enfermedad que suele acompañar al diagnóstico. |
| Diagnóstico más probable | Conclusión final del sistema, justificada por las reglas activadas. |
| Tratamiento recomendado Medicamentos seguros para ese paciente, con dosis de referencia, o |   |
|   | la indicación de referirlo a un médico. |

## Inicio

Al ingresar a la aplicación, el usuario visualizará una pantalla principal con:

- Nombre y descripción de Logic Detective: Diagnóstico y Farmacia.

- Propósito del sistema.

- Casos clínicos disponibles.

- Opción para iniciar una consulta.

- Opción para acceder al módulo administrativo.

- Estado de los casos iniciados o completados.

El usuario podrá seleccionar un caso disponible e iniciar el proceso de diagnóstico. Los casos podrán presentarse de manera directa o clasificarse según su nivel de dificultad.

## Módulo de Consulta

Este módulo permitirá al usuario asumir el rol de médico investigador y resolver casos clínicos mediante la consulta de síntomas, signos, pruebas, antecedentes y declaraciones del paciente.

El usuario no recibirá toda la información desde el inicio. Deberá realizar acciones de investigación para descubrir progresivamente los elementos del caso.

Como mínimo, el sistema deberá permitir:

- Seleccionar un caso clínico.

- Visualizar el motivo de consulta y los datos del paciente.

- Consultar la lista de enfermedades candidatas.

- Interrogar al paciente y a sus familiares.

- Revisar antecedentes y factores de riesgo.

- Examinar síntomas y signos.

- Solicitar pruebas y ver sus resultados.


- Analizar qué criterios cumple cada enfermedad.

- Revisar criterios de exclusión.

- Consultar la línea temporal de los síntomas.

- Detectar posibles contradicciones.

Solicitar una pista al sistema.

- Consultar el nivel de probabilidad de cada diagnóstico.

- Emitir un diagnóstico final.

- Visualizar el tratamiento recomendado y los medicamentos descartados para ese paciente.

- Consultar la explicación lógica generada por el sistema.

Cada acción realizada por el usuario deberá quedar registrada en una bitácora de consulta.

## Módulo Administrativo

Este módulo permitirá gestionar la información de cada caso y del catálogo farmacéutico: crear y editar casos clínicos, registrar pacientes, enfermedades, síntomas, pruebas, antecedentes y declaraciones, y administrar medicamentos con su principio activo, indicaciones, contraindicaciones, interacciones y dosis de referencia. También permitirá visualizar la base de conocimiento cargada en Prolog. Los cambios realizados deberán reflejarse en los hechos que utiliza el motor de inferencia.

## Motor de Inferencia

El motor de inferencia será el componente principal de inteligencia artificial del proyecto. Deberá utilizar una base de conocimiento formada por hechos, reglas, predicados y relaciones lógicas.

Toda deducción relacionada con la resolución de los casos deberá ejecutarse en Prolog y no podrá sustituirse por condiciones programadas directamente en Python.

El motor lógico deberá ser capaz de inferir, como mínimo:

- Enfermedades compatibles con los síntomas presentes.

- Enfermedades compatibles con los antecedentes y factores de riesgo.

- Enfermedades compatibles con la evolución temporal del caso.

- Enfermedades que cumplen los criterios mínimos de diagnóstico.

- Diagnósticos descartados por un criterio de exclusión.

- Diagnósticos que no pueden descartarse.

- Declaraciones del paciente que contradicen otras declaraciones.

- Declaraciones que contradicen una evidencia clínica.

- Síntomas de alarma que requieren referir al paciente a un médico.

- Evidencias relacionadas con cada enfermedad.


- Enfermedades asociadas o complicaciones posibles.

- Nivel de probabilidad de cada diagnóstico.

- Diagnóstico más probable.

- Medicamentos indicados para el diagnóstico.

- Medicamentos descartados para ese paciente por alergia, contraindicación, edad, embarazo o interacción con su tratamiento actual, y alternativa con otro principio activo.

- Explicación de las reglas utilizadas para obtener el diagnóstico y la recomendación.

La base de conocimiento deberá demostrar el uso de:

- Hechos.

- Reglas.

- Consultas.

- Variables.

- Predicados.

- Listas.

- Recursividad.

- Unificación.

- Negación.

- Cortes.

## Alcance obligatorio

El proyecto deberá cumplir, como mínimo, con los siguientes requerimientos:

- Desarrollar una interfaz funcional en Python (web).

- Implementar toda la lógica de inferencia utilizando Prolog.

- Modelar al menos tres casos clínicos.

- Cada caso deberá incluir como mínimo:

- 4 enfermedades candidatas.

- 10 evidencias (síntomas, signos y resultados de pruebas).

- 5 antecedentes o factores de riesgo.

- 5 declaraciones del paciente.

- 10 reglas de inferencia.

- Un catálogo de al menos 15 medicamentos con principio activo, indicaciones, contraindicaciones e interacciones.

- Implementar consultas relacionadas con enfermedades, evidencias, criterios de exclusión, factores de riesgo, diagnósticos y medicamentos.


- Detectar contradicciones entre evidencias y declaraciones.

- Recomendar al menos un medicamento seguro para el diagnóstico, o indicar que el paciente debe ser referido a un médico.

- Justificar cada conclusión indicando las reglas activadas.

- Generar un informe final del caso, con diagnóstico, tratamiento y medicamentos descartados.

## Organización del equipo

El proyecto se realiza en grupos de 4 integrantes. Cada integrante asume uno de los siguientes roles. Todos programan, todos revisan pull requests de sus compañeros y todos deben poder explicar cualquier parte del sistema durante la calificación.

| Rol | Responsabilidades |
| --- | --- |
| Product Owner | Define la visión del producto y a qué usuario va dirigido. Redacta y |
| (capitán) | prioriza el backlog, define los milestones, organiza al equipo y da |
|   | seguimiento al tablero. Coordina la entrega y presenta y defiende el |
|   | producto en la calificación: qué problema resuelve, para quién y por |
|   | qué es mejor que la alternativa. Entrega el informe de participación. |
| Ingeniero(a) de | Investiga las fuentes médicas, redacta los casos clínicos y el catálogo |
| conocimiento | de medicamentos, y modela los hechos y las reglas de diagnóstico y |
|   | recomendación en Prolog. |
| Desarrollador(a) de | Construye la interfaz y la API en Python, la integración con Prolog |
| aplicación | mediante PySwip, la bitácora de consulta y el informe final del caso. |
| DevOps y calidad (QA) | Configura Docker y Docker Compose, el flujo de GitHub Actions, las |
|   | reglas de protección de la rama principal y el despliegue en la máquina |
|   | virtual. Mantiene las pruebas automatizadas y vela por que cada pull |
|   | request pase el CI. |

No se exige seguir una metodología formal ni existe el rol de scrum master. Lo que se evalúa es que el equipo planifique, se organice, deje evidencia de cómo trabajó y sepa presentar y vender su producto.

## Gestión del trabajo en GitHub

Todo el trabajo se planifica y se registra en GitHub. Como mínimo, el equipo deberá:

- Backlog: registrar cada funcionalidad o tarea como un issue, redactado como historia de usuario con criterios de aceptación, responsable asignado y etiqueta (prolog, python, devops, docs, bug). El


- backlog debe existir desde el inicio del proyecto y priorizarse por el Product Owner.

- Milestones: el equipo propone sus propios milestones en GitHub, cada uno con nombre, objetivo y fecha límite dentro del periodo de elaboración, y asigna cada issue a uno de ellos. La planificación del equipo debe coincidir con los milestones propuestos; un milestone se considera cumplido cuando sus issues están cerrados en la fecha que el equipo definió.

- Tablero kanban: usar GitHub Projects con al menos las columnas Backlog, Por hacer, En progreso, En revisión y Hecho, y tomar una captura del tablero al menos al cierre de cada milestone para documentar su evolución.

- Pull requests: cada issue se cierra únicamente mediante un pull request que lo referencie (por ejemplo, Closes #12). No se permiten push directos a la rama principal.

- Revisión cruzada: cada pull request debe ser aprobado por al menos un integrante distinto del autor de los commits antes de integrarse.

- CI como requisito para integrar: la rama principal debe tener reglas de protección que exijan el pull request, la aprobación de otro integrante y que el flujo de GitHub Actions (pruebas automatizadas) termine con éxito.

## Alcance opcional

Como funcionalidades adicionales, el estudiante podrá implementar una o más de las siguientes características:

- Selección aleatoria del caso al iniciar la aplicación.

- Sistema de puntuación basado en la cantidad de pruebas y preguntas realizadas.

- Temporizador para resolver el caso.

- Niveles de dificultad.

- Sistema de pistas.

- Visualización gráfica de la relación entre enfermedades, síntomas y medicamentos.

- Cálculo de dosis según el peso y la edad del paciente.

- Exportación del informe en formato PDF.

- Historial de casos resueltos.

- Motor para generar nuevos casos a partir de archivos JSON o CSV.

- Modo multicaso con estadísticas de resolución.

## 3.3 Entregables

| Tipo | Descripción |
| --- | --- |
| Código Fuente | Repositorio en GitHub que incluya la interfaz web/escritorio en Python, la |


| Tipo | Descripción |
| --- | --- |
|   | base de conocimiento estructurada en Prolog y los scripts de pruebas |
| automatizadas. |   |
| Archivos de Despliegue | Archivos Dockerfile y docker-compose.yml funcionales, junto con la |
|   | configuración del pipeline de CI/CD. |
| Manual de Usuario | Documento que explica cómo usar el sistema desarrollado, incluyendo |
|   | capturas de pantalla, pasos detallados y resolución de problemas |
| comunes. |   |
| Documentación Técnica | Incluye guías de instalación, diagramas y descripciones de la |
|   | arquitectura o flujo del sistema desarrollado, los roles del equipo, la |
|   | evolución del tablero kanban por milestone, así como la explicación de |
|   | los hechos y reglas de la base de conocimiento y las fuentes médicas |
| consultadas. |   |
| Backlog y tablero | Enlace al GitHub Project con el backlog de issues y los milestones |
| kanban | propuestos por el equipo, y capturas del tablero kanban al cierre de cada |
|   | milestone que muestren cómo avanzó el trabajo. |
| Informe de distribución | El Product Owner (capitán) deberá presentar un informe en el que |
| del trabajo grupal | detalle las actividades realizadas por cada integrante y asigne el |
|   | porcentaje de participación correspondiente, respaldado por los issues, |
|   | pull requests y revisiones de cada uno. La suma de los porcentajes |
|   | deberá ser igual al 100 %. El capitán será responsable de organizar al |
|   | equipo, verificar el cumplimiento de las tareas, consolidar los |
|   | entregables y comunicar cualquier incumplimiento o inconveniente |
|   | ocurrido durante el desarrollo del proyecto. |
| Diagrama de Flujo | Representación gráfica del flujo de trabajo o funcionamiento del sistema, |
|   | que permite comprender el recorrido de los datos o acciones dentro del |
| proyecto. |   |
| Presentación del | Presentación breve (máximo 5 minutos) a cargo del Product Owner al |


| Tipo | Descripción |
| --- | --- |
| producto | inicio de la calificación: problema, usuario, propuesta de valor y |
|   | demostración del sistema. |

## 4. Material de apoyo

- Documentación oficial de SWI-Prolog: https://www.swi-prolog.org/

- Guía de PySwip (Integración Python-Prolog): https://pypi.org/project/pyswip/

- Documentación oficial de Docker y Docker Compose: https://docs.docker.com/

- Introducción a GitHub Actions (CI/CD): https://docs.github.com/es/actions

## 5. Metodología

La metodología describe el proceso que los estudiantes deben seguir para llevar a cabo el proyecto, de modo que comprendan no solo qué deben entregar, sino también cómo llegar a ese resultado.

- 1. Investigación preliminar: los estudiantes deben investigar el funcionamiento de los sistemas expertos, la integración entre Python y Prolog mediante PySwip y los sistemas expertos médicos clásicos como MYCIN. Además, deben documentarse en fuentes médicas confiables sobre las enfermedades y los medicamentos de sus casos (síntomas, criterios, contraindicaciones e interacciones).

- 2. Diseño del sistema: redactar los tres casos clínicos, el catálogo de medicamentos y sus hechos, y crear diagramas de flujo o esquemas de la aplicación que representen cómo el usuario investiga el caso y cómo se consulta el motor de inferencia.

- 3. Desarrollo: los estudiantes deberán implementar su solución en fases (base de conocimiento, motor de inferencia, interfaz e integración, contenedorización y despliegue), asegurándose de cumplir con los requerimientos técnicos descritos.

- 4. Pruebas y ajustes: se realizarán pruebas automatizadas para verificar que el sistema funciona correctamente y que las consultas devuelven el diagnóstico y el tratamiento esperados. Se documentan las pruebas y sus resultados.

## 6. Recursos y herramientas a utilizar

Listado de materiales que los estudiantes deberán usar o investigar:

- Software: Python, SWI-Prolog, PySwip, Docker y Docker Compose.

- Plataformas: UEDI, GitHub (GitHub Actions), AWS o Google Cloud Platform.

- Lecturas recomendadas: manuales, artículos, documentación oficial; sobre MYCIN, Buchanan y


## 7. Desarrollo de Habilidades Blandas

- Pensamiento crítico y analítico: capacidad para analizar múltiples síntomas, declaraciones y evidencias, identificando inconsistencias para trasladarlas a reglas lógicas.

- Perseverancia y resolución de problemas: depuración iterativa de hechos, reglas, recursividad y cortes en Prolog hasta obtener inferencias coherentes y verificables.

- Trabajo en equipo: asignación de roles claros (Product Owner, conocimiento, aplicación, DevOps y calidad), revisión del código de los compañeros y resolución de conflictos técnicos mediante el consenso.

- Comunicación y presentación: capacidad para explicar el valor del producto, a quién va dirigido y por qué alguien lo usaría, defendiendo las decisiones técnicas ante el evaluador.

- Autogestión del tiempo: planificación adecuada para cumplir con el cronograma del proyecto y las entregas de integración continua.

## 8. Cronograma

El cronograma describe las etapas clave del proyecto, los plazos estimados para cada una, y el proceso de asignación, elaboración y calificación. Los estudiantes deberán seguir este plan para asegurar que el proyecto avance de manera organizada y cumpla con los plazos establecidos.

| Tipo | Fecha Inicio | Fecha Fin |
| --- | --- | --- |
| Asignación de Proyecto | 03/12/2026 | 03/12/2026 |
| Elaboración | 03/12/2026 | 12/12/2026 |
| Calificación (virtual) | 13/12/2026 | 13/12/2026 |

Dentro del periodo de elaboración, cada equipo define sus propios milestones y fechas internas (ver la sección 3.2, Gestión del trabajo en GitHub).

## 9. Rúbrica de Calificación

## 9.1 Requisitos para optar a la calificación

Antes de la evaluación del proyecto, los estudiantes deben cumplir con los requisitos que se indican en esta sección.


| Tema | Descripción | Cumple |
| --- | --- | --- |
|   |   | (Sí/No) |
| Documentación | Manual técnico, manual de usuario y diagramas |   |
|   | arquitectónicos redactados con claridad. |   |
| Gestión de | Uso correcto de Git, commits descriptivos de los 4 |   |
| Repositorio y | integrantes, integración continua básica configurada y |   |
| CI/CD | funcional, rama principal protegida e issues cerrados |   |
|   | mediante pull requests con revisión de otro integrante. |   |
| Planificación del | Backlog de issues, milestones propuestos por el equipo con |   |
| trabajo | sus fechas y capturas del tablero kanban al cierre de cada |   |
|   | milestone. |   |
| Motor de | Modelado correcto de los 3 casos clínicos mínimos |   |
| Inferencia en | (enfermedades, evidencias, declaraciones) y del catálogo de |   |
| Prolog | medicamentos. Uso comprobable de listas, recursividad, |   |
|   | unificación, negación y cortes. |   |
| Desarrollo e | Interfaz funcional (módulos de consulta y administración), |   |
| Integración en | comunicación exitosa con Prolog (PySwip) y manejo correcto |   |
| Python | del flujo de la aplicación. |   |
| Contenedorización | Sistema correctamente contenedorizado (Docker/Compose) y |   |
| y Despliegue en la | accesible desde una máquina virtual en la nube (AWS/GCP). |   |
| Nube |   |   |
| Informe de | El Product Owner (capitán) deberá entregar la distribución de |   |
| participación | actividades y el porcentaje de participación de cada |   |
| grupal | integrante. Los porcentajes deben sumar 100 % y estar |   |
|   | respaldados por los commits, documentos, tareas o |   |
|   | evidencias del proyecto. |   |

## Responsabilidades del capitán del grupo (Product Owner)

El capitán de cada grupo es responsable de:


Organizar al equipo y distribuir las actividades de manera equitativa. Definir responsables y fechas internas para cada tarea. Dar seguimiento al cumplimiento de las actividades asignadas. Verificar que los integrantes participen en el desarrollo, documentación, pruebas y presentación del proyecto. Mantener comunicación con todos los integrantes del grupo. Informar oportunamente al tutor sobre incumplimientos, falta de participación, abandono del grupo o conflictos que no puedan resolverse internamente. Verificar que el repositorio contenga los aportes de los integrantes mediante commits, issues, pull requests y revisiones identificables. Revisar que los entregables estén completos antes de realizar la entrega final. Presentar la distribución de actividades y el porcentaje de participación de cada integrante. Adjuntar evidencias que respalden los porcentajes asignados, como commits, documentos, tareas realizadas, bitácoras o registros de reuniones.

La suma de los porcentajes de participación deberá ser igual al 100 %. El capitán deberá procurar que la distribución reportada sea objetiva y esté respaldada por evidencias verificables.

GIT · ESCUELA DE VACACIONES DICIEMBRE 2026:

Tutor: JorgeBa3

Nombre del Repositorio

[IA1]Proyecto1_GRUPO#_VACDIC2026

Entregar el proyecto de forma individual en UEDI.
