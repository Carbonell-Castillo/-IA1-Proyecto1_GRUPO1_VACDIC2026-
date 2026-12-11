# Matriz de Trazabilidad y Criterios de Aceptación — Logic Detective (Grupo 1)

Esta matriz relaciona cada requisito del enunciado oficial (**alcance obligatorio**, **gestión/calidad** y **11 extras**) con su issue en el backlog, su responsable asignado y el criterio de aceptación verificable que permitirá validarlo en la entrega y en [`#33`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/33).

Documento de alcance y diagramas asociados: [alcance.md](alcance.md).

---

## 1. Planificación, Diseño, Contratos e Infraestructura Base (M1)

| Requisito | Issue asociada | Responsable | Criterio de aceptación verificable |
|---|---|---|---|
| Backlog de issues, milestones con fechas y tablero Kanban de 5 columnas | [`#1`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/1) (B01) | David (`@DavidVelasquez77`) | Los 49 issues tienen responsable, etiqueta y milestone; el tablero tiene Backlog, Por hacer, En progreso, En revisión y Hecho; existen capturas de cierre por milestone. *(Nota: permisos internos de escritura en Project v2 pendientes de confirmación por `@Carbonell-Castillo`).* |
| Alcance, EDT, stack acordado, diagramas empresariales y matriz inicial | [`#2`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/2) (B02) | David (`@DavidVelasquez77`) | `docs/alcance.md` y `docs/matriz-aceptacion.md` versionan los 3 casos, módulos obligatorios, 11 extras, stack con Next.js confirmado, EDT, flujo general y arquitectura empresarial con enlaces válidos. |
| Modelo común de casos, CDU/flujos y contrato Python–Prolog | [`#3`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3) (B03) | Diego (`@DiegoUConstanza`) | Documento de contrato versionado con esquema de caso, predicados, identificadores compartidos y CDU/flujos. *(Pendiente de entrega en `main`).* |
| Arquitectura técnica y modelo de sesión | [`#4`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/4) (B04) | Gahel (`@HHelado`) | Documento técnico versionado con arquitectura Next.js + FastAPI + PySwip + SWI-Prolog + PostgreSQL y modelo de sesión. *(Pendiente de entrega en `main`).* |
| Consulta inicial Python → Prolog vía PySwip | [`#5`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/5) (B05) | Gahel (`@HHelado`) | Una consulta ejecutada desde FastAPI con PySwip devuelve una inferencia real de SWI-Prolog dentro del entorno acordado. |
| Contenerización con Docker y Docker Compose | [`#6`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/6) (B06) | Bruce (`@Carbonell-Castillo`) | `Dockerfile` y `docker-compose.yml` levantan web, API/Prolog y PostgreSQL con guía de arranque reproducible. |
| Integración continua (GitHub Actions) y protección de `main` | [`#7`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/7) (B07) | Bruce (`@Carbonell-Castillo`) | Workflow de GitHub Actions ejecuta pruebas en cada PR y `main` exige PR, revisión cruzada y CI en verde. *(Pendiente de configurar).* |
| Plan de pruebas automatizadas (>= 10 casos, >= 80 % de consultas correctas) | [`#8`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/8) (B08) | Bruce (`@Carbonell-Castillo`) | Plan de pruebas versionado cubriendo pruebas unitarias, de integración, E2E y criterios de >= 10 casos y >= 80 % de acierto. |

---

## 2. Base de Conocimiento y Motor de Inferencia en Prolog (Alcance Obligatorio)

| Requisito | Issue asociada | Responsable | Criterio de aceptación verificable |
|---|---|---|---|
| Caso clínico 1: Fiebre y dolor de cuerpo (4 candidatas, >= 10 evidencias, >= 5 antecedentes, >= 5 declaraciones, >= 10 reglas; contraindicación AINE en dengue) | [`#9`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/9) (B09) | Diego (`@DiegoUConstanza`) | Paciente completo cargado con el contrato `#3`, mínimos verificables de elementos y consultas Prolog reproducibles antes y después de revelar evidencia. |
| Compatibilidad por síntomas, antecedentes, evolución temporal y criterios mínimos en Prolog | [`#10`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/10) (B10) | Diego (`@DiegoUConstanza`) | Consultas Prolog devuelven enfermedades compatibles y criterios mínimos cumplidos sin lógica de inferencia duplicada en Python. |
| Generación y recarga dinámica de hechos Prolog desde JSON/BD | [`#11`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/11) (B11) | Gahel (`@HHelado`) | Los hechos activos de Prolog se generan/cargan desde datos estructurados de forma reproducible por sesión. |
| Caso clínico 3: Problema respiratorio (4 candidatas, mínimos completos; alergia o tratamiento previo limitante) | [`#16`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/16) (B16) | David (`@DavidVelasquez77`) | Caso modelado con sus 4 candidatas, mínimos de evidencias/antecedentes/declaraciones/reglas, cronología y restricción farmacéutica verificada en Prolog y web. |
| Detección de contradicciones (declaración vs. declaración y declaración vs. evidencia revelada) | [`#17`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/17) (B17) | David (`@DavidVelasquez77`) | Prolog detecta ambos tipos de contradicción devolviendo IDs, tipo, motivo y regla; evidencia oculta o de otra sesión no dispara contradicción. |
| Explicación lógica de conclusiones y pista básica | [`#18`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/18) (B18) | David (`@DavidVelasquez77`) | Cada conclusión muestra reglas activadas y evidencias que la sustentan; la pista básica sugiere una acción sin revelar la solución. |
| Criterios de exclusión, diagnósticos no descartables, probabilidad y diagnóstico más probable | [`#20`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/20) (B20) | Diego (`@DiegoUConstanza`) | Prolog distingue diagnósticos descartados, no descartables, nivel de probabilidad y diagnóstico final más probable usando listas, recursividad, unificación, negación y cortes. |
| Catálogo de al menos 15 medicamentos (principio activo, indicaciones, contraindicaciones, interacciones, dosis) | [`#21`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/21) (B21) | Diego (`@DiegoUConstanza`) | Catálogo con >= 15 medicamentos verificables en BD y Prolog con todos sus campos obligatorios. |
| Recomendación de tratamiento seguro, descartes y alternativa con otro principio activo | [`#22`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/22) (B22) | Diego (`@DiegoUConstanza`) | Prolog recomienda medicamento seguro (o indica referencia médica) y lista medicamentos descartados por alergia, contraindicación, edad, embarazo o interacción, proponiendo alternativa. |
| Caso clínico 2: Malestar digestivo (4 candidatas, mínimos completos; evolución, alimentos y laboratorio) | [`#23`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/23) (B23) | Bruce (`@Carbonell-Castillo`) | Caso modelado con sus 4 candidatas y mínimos completos, cargable y consultable en Prolog y web. |
| Síntomas de alarma (referencia médica) y enfermedades asociadas / complicaciones | [`#24`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/24) (B24) | Bruce (`@Carbonell-Castillo`) | Prolog identifica síntomas de alarma que obligan a referir al paciente e infiere complicaciones o enfermedades asociadas. |

---

## 3. Interfaz Web, Módulos de Consulta y Administración (Alcance Obligatorio)

| Requisito | Issue asociada | Responsable | Criterio de aceptación verificable |
|---|---|---|---|
| Pantalla de inicio, propósito, listado y estado de casos, y navegación | [`#12`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/12) (B12) | Gahel (`@HHelado`) | La pantalla principal muestra nombre, descripción, propósito, casos disponibles, su estado e ingreso a consulta y administración. |
| Primer recorrido de investigación con revelado progresivo | [`#13`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/13) (B13) | Gahel (`@HHelado`) | Al iniciar un caso no se revela toda la información; el usuario investiga progresivamente mediante acciones en la interfaz. |
| Bitácora de consulta y cierre de sesión | [`#14`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/14) (B14) | Gahel (`@HHelado`) | Cada acción de investigación queda registrada en la bitácora y la sesión puede cerrarse de forma consistente. |
| Vista administrativa de hechos activos cargados en Prolog | [`#19`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/19) (B19) | David (`@DavidVelasquez77`) | El administrador visualiza los hechos vigentes que usa Prolog y verifica que no es accesible desde el flujo normal de investigación. |
| Módulo web completo de consulta (interrogatorio, antecedentes, signos, pruebas, línea temporal, contradicciones, pistas, probabilidad) | [`#25`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/25) (B25) | Gahel (`@HHelado`) | Todas las acciones mínimas del módulo de consulta funcionan de punta a punta contra FastAPI y Prolog. |
| Gestión administrativa de casos y pacientes | [`#26`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/26) (B26) | Gahel (`@HHelado`) | El administrador puede crear y editar casos clínicos, pacientes, síntomas, pruebas, antecedentes y declaraciones desde la web. |
| Gestión administrativa del catálogo farmacéutico | [`#27`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/27) (B27) | Gahel (`@HHelado`) | El administrador puede crear y editar medicamentos con principio activo, indicaciones, contraindicaciones, interacciones y dosis. |
| Persistencia de cambios administrativos y recarga en Prolog | [`#28`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/28) (B28) | Gahel (`@HHelado`) | Un cambio guardado en PostgreSQL desde administración se refleja inmediatamente en las inferencias posteriores de Prolog. |
| Emisión de diagnóstico final e informe final del caso | [`#29`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/29) (B29) | Gahel (`@HHelado`) | El sistema emite y persiste el informe final con diagnóstico, tratamiento recomendado, medicamentos descartados y explicación de reglas. |

---

## 4. Pruebas, Despliegue en la Nube y Entregables de Cierre

| Requisito | Issue asociada | Responsable | Criterio de aceptación verificable |
|---|---|---|---|
| Verificación del primer recorrido web en M2 | [`#15`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/15) (B15) | Bruce (`@Carbonell-Castillo`) | Evidencia de recorrido completo del caso de fiebre en entorno web integrado. |
| Pruebas automatizadas de API | [`#30`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/30) (B30) | Gahel (`@HHelado`) | Suite automatizada de endpoints FastAPI ejecutándose en verde en CI. |
| Pruebas automatizadas de Prolog e integración (>= 10 casos, >= 80 % consultas correctas) | [`#31`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/31) (B31) | Bruce (`@Carbonell-Castillo`) | Ejecución automatizada de >= 10 casos de prueba con >= 80 % de consultas correctas y evidencia de uso de listas, recursividad, unificación, negación y cortes. |
| Despliegue funcional en GCP Compute Engine | [`#32`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/32) (B32) | Bruce (`@Carbonell-Castillo`) | Aplicación accesible públicamente en la VM de GCP con Docker Compose y verificación de recorrido completo. |
| Validación de alcance obligatorio y manual de usuario web | [`#33`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/33) (B33) | David (`@DavidVelasquez77`) | Matriz completada con resultados observados y manual de usuario con capturas reales, pasos y resolución de problemas comunes. |
| Cierre de documentación técnica, arquitectura y conocimiento | [`#34`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/34) (B34) | Diego (`@DiegoUConstanza`) | Manual técnico completo con guías de instalación, hechos/reglas de Prolog y fuentes médicas consultadas. |
| Validación de extras y versión final en la VM | [`#35`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/35) (B35) | Bruce (`@Carbonell-Castillo`) | Todos los extras implementados y la versión final verificados sobre la VM desplegada. |
| Evidencias del tablero e informe de participación grupal (100 %) | [`#36`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/36) (B36) | David (`@DavidVelasquez77`) | Capturas de M1–M4 y porcentajes de participación respaldados por commits/PR/revisiones sumando exactamente 100 %. |
| Presentación y ensayo de defensa (máximo 5 minutos) | [`#37`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/37) (B37) | David (`@DavidVelasquez77`) | Guion cronometrado <= 5 min cubriendo problema, usuario, valor y demo en vivo en la VM. |
| Verificación final del paquete de entrega | [`#38`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/38) (B38) | David (`@DavidVelasquez77`) | Lista de verificación de enlaces, permisos, SHA desplegado y entregables lista el 11 de diciembre. |

---

## 5. Alcance Opcional (11 Extras)

| Requisito | Issue asociada | Responsable | Criterio de aceptación verificable |
|---|---|---|---|
| O01 · Selección aleatoria de caso al iniciar | [`#39`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/39) | David (`@DavidVelasquez77`) | Abre un caso disponible al azar usando el flujo normal de sesión y maneja lista vacía. |
| O02 · Puntuación basada en preguntas y pruebas | [`#40`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/40) | Bruce (`@Carbonell-Castillo`) | Calcula y muestra puntaje coherente según acciones de investigación realizadas. |
| O03 · Temporizador para resolver el caso | [`#41`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/41) | Gahel (`@HHelado`) | Registra y muestra tiempo transcurrido durante la sesión y en el cierre. |
| O04 · Niveles de dificultad | [`#42`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/42) | David (`@DavidVelasquez77`) | El usuario elige dificultad al iniciar, persiste al recargar y aplica reglas diferenciadas (ej. presupuesto de pistas). |
| O05 · Sistema de pistas progresivas | [`#43`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/43) | David (`@DavidVelasquez77`) | La primera pista útil orienta y la segunda sugiere una acción pendiente según los hallazgos revelados. Cada pista útil se registra y consume el cupo persistido de O04; repetir una clave devuelve la misma respuesta sin volver a descontar. Distingue agotamiento, ausencia de pendientes y sesión cerrada, sin filtrar resultados ni valores ocultos. |
| O06 · Gráfica enfermedad–síntoma–medicamento | [`#44`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/44) | Gahel (`@HHelado`) | Visualización gráfica interactiva en web de relaciones entre enfermedades, síntomas y medicamentos. |
| O07 · Cálculo de dosis según peso y edad | [`#45`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/45) | Diego (`@DiegoUConstanza`) | Calcula dosis ajustada por peso/edad del paciente en Prolog y la muestra en la recomendación. |
| O08 · Exportación del informe final a PDF | [`#46`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/46) | Gahel (`@HHelado`) | Genera y descarga un archivo PDF válido con diagnóstico, tratamiento, descartes y explicación. |
| O09 · Historial de casos resueltos | [`#47`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/47) | David (`@DavidVelasquez77`) | Lista sesiones cerradas (excluyendo abiertas) y permite reabrir el informe final guardado. |
| O10 · Importación de casos desde JSON y CSV | [`#48`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/48) | Bruce (`@Carbonell-Castillo`) | Permite cargar nuevos casos válidos desde JSON/CSV en el sistema administrativo. |
| O11 · Modo multicaso con estadísticas de resolución | [`#49`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/49) | Bruce (`@Carbonell-Castillo`) | Permite encadenar/gestionar múltiples casos y consultar estadísticas agregadas de resolución. |

---

## 6. Requisitos cuya Cobertura Aún No Puede Confirmarse

Al **6 de diciembre de 2026**, todos los requisitos obligatorios y los 11 extras del enunciado tienen al menos una issue asignada en el backlog (`#1`–`#49`). Sin embargo, **no es posible confirmar todavía su cumplimiento en ejecución** para los siguientes puntos:

1. **Dependencias de diseño abiertas en M1:**
   - **CDU, flujos detallados y contrato Python–Prolog ([`#3`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3)):** aún sin archivos versionados en `main`.
   - **Arquitectura técnica y modelo de sesión ([`#4`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/4)):** aún sin archivos versionados en `main`.
2. **Protección de `main` y pipeline CI ([`#7`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/7)):** aún sin workflow `.github/workflows` ni reglas de protección configuradas en el repositorio.
3. **Cobertura funcional y pruebas automatizadas (`#5`, `#6`, `#8`–`#49`):** dependen de la implementación y despliegue en M1–M4; su verificación observada se completará en [`#33`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/33).
