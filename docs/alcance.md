# Alcance, EDT y Arquitectura Empresarial — Logic Detective (Grupo 1)

Este documento formaliza el alcance obligatorio y opcional, la Estructura de Desglose de Trabajo (EDT), el stack tecnológico acordado, el flujo general del sistema y la arquitectura general empresarial para **Logic Detective: Diagnóstico y Farmacia** (Laboratorio de Inteligencia Artificial 1, Escuela de Vacaciones Diciembre 2026).

La matriz de trazabilidad completa entre requisitos, issues, responsables y criterios de aceptación verificables se encuentra en [matriz-aceptacion.md](matriz-aceptacion.md).

---

## 1. Objetivo Académico y Propósito del Sistema

**Logic Detective: Diagnóstico y Farmacia** es un sistema experto basado en lógica computacional e inferencia simbólica orientado a fines exclusivamente académicos (no sustituye el criterio de un profesional de la salud ni debe usarse con pacientes reales).

**Objetivo SMART:**
- Diseñar e implementar un sistema experto capaz de representar pacientes, enfermedades, síntomas, signos, resultados de pruebas, antecedentes, declaraciones y medicamentos mediante hechos y reglas en **Prolog**, integrado con una aplicación web y API en **Python**.
- Incluir al menos **3 casos clínicos** (con 4 enfermedades candidatas, 10 evidencias, 5 antecedentes/factores de riesgo, 5 declaraciones y 10 reglas de inferencia por caso), un catálogo de al menos **15 medicamentos** y un conjunto mínimo de **10 casos de prueba** resolviendo correctamente al menos el **80 %** de las consultas evaluadas.
- Completar la elaboración entre el **3 y el 11 de diciembre de 2026**, con entrega individual en UEDI el **12 de diciembre** y calificación el **13 de diciembre**.

---

## 2. Stack Tecnológico Acordado

> **Confirmación de alcance tecnológico:** El auxiliar del curso confirmó el uso de **Next.js** para la interfaz web conectada a la API en Python. Los **11 extras** y la totalidad del alcance obligatorio permanecen recogidos en el backlog del proyecto.

| Capa | Tecnología acordada | Responsabilidad |
|---|---|---|
| **Interfaz web** | **Next.js (App Router)**, **TypeScript** y **Tailwind CSS** | Pantallas de inicio, módulo de consulta investigativa y módulo administrativo. |
| **API y orquestación** | **FastAPI** sobre **Python 3.11** | Coordinación de sesiones de consulta, bitácora, endpoints administrativos y comunicación con Prolog. |
| **Motor de inferencia** | **SWI-Prolog 9** vía **PySwip** | Evaluación lógica de compatibilidad, descartes, contradicciones, probabilidad, diagnóstico, tratamiento seguro y explicaciones. |
| **Persistencia** | **PostgreSQL** con **SQLAlchemy** y **Alembic** | Almacenamiento editable de casos, pacientes, catálogo farmacéutico, sesiones, bitácora e informes finales. |
| **Despliegue y calidad** | **Docker**, **Docker Compose**, **GitHub Actions (CI)** y **GCP Compute Engine** | Contenerización, pruebas automatizadas en cada PR y despliegue en máquina virtual en la nube. |

---

## 3. Alcance Obligatorio

### 3.1 Tres casos clínicos mínimos

Cada caso incluye un paciente ficticio completo (edad, peso, embarazo cuando aplique, alergias, enfermedades crónicas y medicamentos actuales), 4 enfermedades candidatas, >= 10 evidencias (síntomas, signos y pruebas), >= 5 antecedentes/factores de riesgo, >= 5 declaraciones y >= 10 reglas de inferencia:

| Caso | Enfermedades candidatas | Particularidad clínica / farmacéutica | Issues | Responsable |
|---|---|---|---|---|
| **1. Fiebre y dolor de cuerpo** | Dengue, influenza, COVID-19, faringitis bacteriana | Descartar dengue antes de recomendar un AINE (como ibuprofeno), por contraindicación. | `#9`, `#10` | Diego (`@DiegoUConstanza`) |
| **2. Malestar digestivo** | Gastroenteritis viral, intoxicación alimentaria, amebiasis, gastritis | Se apoya en tiempo de evolución, alimentos consumidos y resultados de laboratorio. | `#23` | Bruce (`@Carbonell-Castillo`) |
| **3. Problema respiratorio** | Resfriado común, rinitis alérgica, sinusitis, bronquitis | El paciente presenta alergia o tratamiento previo que limita los medicamentos posibles. | `#16` | David (`@DavidVelasquez77`) |

### 3.2 Módulos obligatorios

| Módulo / Componente | Capacidades principales | Issues clave | Responsable principal |
|---|---|---|---|
| **Inicio** | Nombre y propósito del sistema, listado de casos disponibles, estado de casos iniciados/completados y acceso a consulta o administración. | `#12` | Gahel (`@HHelado`) |
| **Módulo de Consulta** | Investigación progresiva (sin revelar todo al inicio): datos del paciente, candidatas, interrogatorio, antecedentes, síntomas/signos, pruebas, criterios de diagnóstico/exclusión, línea temporal, contradicciones, pistas, probabilidad, diagnóstico final, tratamiento seguro/descartes, explicación lógica y bitácora de acciones. | `#13`, `#14`, `#25`, `#29` | Gahel (`@HHelado`) |
| **Módulo Administrativo** | Crear y editar casos clínicos, pacientes, evidencias, declaraciones y catálogo de medicamentos; visualizar hechos activos cargados en Prolog y reflejar cambios de PostgreSQL en el motor. | `#19`, `#26`, `#27`, `#28` | Gahel (`@HHelado`) y David (`@DavidVelasquez77`) |
| **Motor de Inferencia (Prolog)** | Toda la deducción lógica en Prolog (sin reemplazarse por condicionales en Python): compatibilidad, criterios mínimos, exclusiones, contradicciones, alarmas, probabilidad, diagnóstico más probable, recomendación/descarte farmacéutico y explicación con uso demostrable de hechos, reglas, consultas, variables, predicados, listas, recursividad, unificación, negación y cortes. | `#3`, `#10`, `#17`, `#18`, `#20`, `#21`, `#22`, `#24` | Diego (`@DiegoUConstanza`), David (`@DavidVelasquez77`) y Bruce (`@Carbonell-Castillo`) |
| **Catálogo Farmacéutico** | Mínimo 15 medicamentos con principio activo, indicaciones, contraindicaciones, interacciones y dosis de referencia. | `#21`, `#22` | Diego (`@DiegoUConstanza`) |

---

## 4. Alcance Opcional (11 Extras)

Los 11 extras del enunciado están registrados e incluidos en el backlog (`#39`–`#49`):

| Código | Funcionalidad adicional | Issue | Responsable | Milestone |
|---|---|---|---|---|
| **O01** | Selección aleatoria de caso al iniciar | `#39` | David (`@DavidVelasquez77`) | M3 |
| **O02** | Sistema de puntuación por preguntas y pruebas | `#40` | Bruce (`@Carbonell-Castillo`) | M3 |
| **O03** | Temporizador para resolver el caso | `#41` | Gahel (`@HHelado`) | M3 |
| **O04** | Niveles de dificultad | `#42` | David (`@DavidVelasquez77`) | M3 |
| **O05** | Sistema de pistas progresivas | `#43` | David (`@DavidVelasquez77`) | M3 |
| **O06** | Visualización gráfica de relación enfermedad–síntoma–medicamento | `#44` | Gahel (`@HHelado`) | M4 |
| **O07** | Cálculo de dosis según peso y edad del paciente | `#45` | Diego (`@DiegoUConstanza`) | M4 |
| **O08** | Exportación del informe final en formato PDF | `#46` | Gahel (`@HHelado`) | M3 |
| **O09** | Historial de casos resueltos | `#47` | David (`@DavidVelasquez77`) | M3 |
| **O10** | Importación / generación de casos desde JSON y CSV | `#48` | Bruce (`@Carbonell-Castillo`) | M4 |
| **O11** | Modo multicaso con estadísticas de resolución | `#49` | Bruce (`@Carbonell-Castillo`) | M4 |

---

## 5. Estructura de Desglose de Trabajo (EDT) y Responsabilidades

![EDT y responsabilidades de Logic Detective](diagramas/02-edt-responsabilidades.jpg)

| Rama EDT | Integrante y rol | Paquetes de trabajo principales |
|---|---|---|
| **1. David** (`@DavidVelasquez77`) | Product Owner | `1.1` Backlog, milestones, issues y Kanban · `1.2` Caso respiratorio (hechos, reglas y pruebas) · `1.3` Contradicciones, explicaciones y pistas · `1.4` Visualización de conocimiento y diagrama de flujo · `1.5` Criterios de aceptación y validación funcional · `1.6` Evidencias, informe de participación y defensa. |
| **2. Diego** (`@DiegoUConstanza`) | Ingeniería de conocimiento | `2.1` Arquitectura lógica y contrato Prolog · `2.2` Caso de fiebre (hechos, reglas y pruebas) · `2.3` Compatibilidad, exclusión y diagnóstico · `2.4` Catálogo de al menos 15 medicamentos · `2.5` Reglas farmacéuticas en Prolog (recomendaciones, contraindicaciones e interacciones) · `2.6` Documentación de hechos, reglas y fuentes. |
| **3. Gahel** (`@HHelado`) | Desarrollo de aplicación | `3.1` API Python e integración PySwip · `3.2` Interfaz web (inicio y navegación) · `3.3` Módulo de consulta y revelado progresivo · `3.4` Módulo administrativo web · `3.5` Generación y recarga de hechos desde JSON · `3.6` Bitácora, presentación del diagnóstico e informe final · `3.7` Pruebas API y manual de usuario. |
| **4. Bruce** (`@Carbonell-Castillo`) | DevOps y QA | `4.1` Docker Compose y entorno de desarrollo · `4.2` GitHub Actions, CI/CD y protección de `main` · `4.3` Caso digestivo (hechos, reglas y pruebas) · `4.4` Alarmas, complicaciones y validación de casos · `4.5` Plan de pruebas, automatización y validación de los tres casos · `4.6` Despliegue en AWS/GCP y verificación VM · `4.7` Documentación técnica y evidencias QA. |

---

## 6. Flujo General del Sistema y Arquitectura Empresarial

### 6.1 Flujo general del sistema

![Flujo general del sistema Logic Detective](diagramas/01-flujo-general-sistema.png)

El flujo distingue dos caminos desde el inicio:
- **Administración:** permite gestionar casos clínicos, evidencias, reglas y catálogo de farmacia, guardando los cambios en la base de datos para su uso posterior.
- **Investigación (Consulta):** el usuario selecciona un caso y su dificultad, inicia la sesión de investigación e itera consultando el caso, revelando evidencias, pidiendo pistas o proponiendo un diagnóstico. En cada interacción el sistema valida la sesión considerando **únicamente la evidencia revelada**, evalúa la consulta con las reglas del caso y muestra la respuesta, explicación o pista hasta que la sesión se cierra con el resultado final.

### 6.2 Arquitectura general empresarial (vista orientada al cliente)

![Arquitectura general empresarial de Logic Detective](diagramas/03-arquitectura-general-empresarial.png)

Dentro de un **servidor de máquina virtual en la nube**, el sistema atiende a dos actores a través de una **Interfaz de Usuario** web única:
- **Investigador** (estudiante o evaluador en rol médico): interactúa con el **Módulo de Consulta**, el cual consulta los casos y evidencias disponibles en la **Base de datos del sistema**, envía la información revelada al **Motor de Inferencia** y recibe de vuelta el diagnóstico, las recomendaciones seguras y su explicación lógica para presentarlos de forma clara en pantalla.
- **Administrador**: utiliza el **Módulo Administrativo** para registrar, actualizar o consultar casos clínicos y el catálogo de medicamentos en la **Base de datos del sistema**, manteniendo actualizado el conocimiento que utiliza el motor en consultas posteriores.

---

## 7. Referencias de Diseño Relacionadas (Issues #3 y #4)

Para completar la revisión de diseño previa a la implementación de la consulta inicial en [`#5`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/5), este documento se complementa con:

- **CDU, flujos de casos y contrato Python–Prolog — Issue [`#3`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3)** (`B03 · Definir el modelo de casos y el contrato Python–Prolog`, responsable: `@DiegoUConstanza`).
  - *Estado al 06/12/2026:* **Abierta / Pendiente en `main`.** Aún no existen archivos de contrato ni CDU versionados en la rama principal; resta publicar el esquema común de casos, identificadores compartidos y casos de uso/flujos de consulta del motor Prolog.
- **Arquitectura técnica y modelo de sesión — Issue [`#4`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/4)** (`B04 · Documentar arquitectura y modelo de sesión`, responsable: `@HHelado`).
  - *Estado al 06/12/2026:* **Abierta / Pendiente en `main`.** Aún no existen archivos de arquitectura técnica, esquema de base de datos ni definición de endpoints/sesión en la rama principal; resta publicar la arquitectura técnica detallada y el modelo de sesión para alinear la implementación del `#5`.
