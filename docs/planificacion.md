# Planificación, Backlog, Milestones y Flujo Kanban — Logic Detective (Grupo 1)

Este documento registra la configuración real del backlog, los milestones, el tablero Kanban, el flujo de ramas/PR y la rotación de revisión cruzada para el proyecto **Logic Detective: Diagnóstico y Farmacia** (Lab. Inteligencia Artificial 1, Escuela de Vacaciones Diciembre 2026).

---

## 1. Enlaces del Proyecto

- **Repositorio GitHub:** <https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026->
- **Backlog de Issues (49 issues):** <https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues>
- **Tablero Kanban (GitHub Project):** <https://github.com/users/Carbonell-Castillo/projects/2/views/2>
- **Milestones (4 hitos):** <https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/milestones>

---

## 2. Equipo, Roles y Distribución del Backlog

| Integrante | Usuario GitHub | Rol | Issues asignados |
|---|---|---|---|
| **David Velásquez** | `@DavidVelasquez77` | Product Owner (Capitán) y Desarrollador | 14 |
| **Diego Constanza** | `@DiegoUConstanza` | Ingeniero de Conocimiento (Prolog) | 8 |
| **Gahel** | `@HHelado` | Desarrollador de Aplicación (Next.js / FastAPI / PySwip) | 15 |
| **Bruce** | `@Carbonell-Castillo` | DevOps y Calidad (QA / Docker / CI / GCP) | 12 |

**Verificación del backlog (6 de diciembre de 2026):**
- Total de issues registrados: **49** (`#1` al `#49`).
- Issues sin responsable asignado: **0**.
- Issues sin etiqueta: **0**.
- Issues sin milestone: **0**.
- **Acceso al tablero:** El tablero `Kanban · Logic Detective · Grupo 1` es visible públicamente y los cuatro integrantes figuran como asignados en los issues del repositorio. *(Nota: la verificación de permisos de escritura internos en GitHub Projects v2 depende de la configuración de propietario de `@Carbonell-Castillo`).*

---

## 3. Milestones y Fechas Internas (Hora de Guatemala)

| Milestone | Objetivo resumen | Cierre interno (GMT-6) | Issues al 06/12/2026 |
|---|---|---|---|
| **M1 · Diseño e integración inicial** | Planificación, arquitectura, contrato y pruebas iniciales. Una consulta Python → Prolog funciona en Docker y pasa en CI. | **7 de diciembre de 2026, 23:59** | 8 abiertos, 0 cerrados |
| **M2 · Primer caso de principio a fin** | El caso de fiebre se investiga desde la web con evidencias progresivas, Prolog, bitácora y cierre de sesión. | **8 de diciembre de 2026, 23:59** | 7 abiertos, 0 cerrados |
| **M3 · Alcance obligatorio y primeros extras** | Tres casos, administración e informe en la VM. Selección aleatoria, puntuación, temporizador, dificultad, pistas progresivas, PDF e historial. | **10 de diciembre de 2026, 23:59** | 25 abiertos, 0 cerrados |
| **M4 · Extras restantes y defensa** | Gráfica, cálculo de dosis, importación y multicaso verificados. Documentación, evidencias y demo listas. | **11 de diciembre de 2026, 23:59** | 9 abiertos, 0 cerrados |

- **Entrega individual en UEDI:** 12 de diciembre de 2026.
- **Calificación (virtual):** 13 de diciembre de 2026.

---

## 4. Estructura del Tablero Kanban y Movimiento de Tarjetas

El tablero cuenta con las **5 columnas** requeridas:

1. **Backlog** (*Pendiente de planificar*): Issues creados y priorizados que aún no entran al ciclo de ejecución inmediato (41 tarjetas al 06/12/2026).
2. **Por hacer** (*Listo para empezar*): Issues del hito activo listos para ser tomados por su responsable (1 tarjeta al 06/12/2026: `#5`).
3. **En progreso** (*En desarrollo*): Issues con rama temporal activa desde `main` y trabajo en curso (7 tarjetas al 06/12/2026: `#1`, `#2`, `#3`, `#4`, `#6`, `#7`, `#8`).
4. **En revisión** (*PR abierto o validación pendiente*): Issues con Pull Request abierto hacia `main`, revisor cruzado asignado y verificación de CI pendiente o en curso (0 tarjetas al 06/12/2026).
5. **Hecho** (*Completado y aceptado*): Pull Request aprobado por revisor cruzado, CI en verde e integrado en `main`; GitHub cierra el issue automáticamente (0 tarjetas al 06/12/2026).

### ¿Qué paso sigue después de tomar una tarjeta?

1. Mover la tarjeta de **Por hacer** a **En progreso**.
2. Sincronizar `main` y crear una rama temporal exclusiva para el issue:
   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c <tipo>/<numero>-<slug>
   ```
3. Implementar los entregables y pruebas del issue, registrando los commits reales en la bitácora personal (`docs/bitacoras/<integrante>.md`).
4. Subir la rama y abrir un **Pull Request hacia `main`** incluyendo `Closes #<número>` en la descripción, solicitando al revisor cruzado correspondiente.
5. Mover la tarjeta a **En revisión** y atender comentarios si existen.
6. Una vez aprobado por el revisor y con CI exitoso, integrar el PR en `main`. GitHub cerrará el issue automáticamente y la tarjeta pasará a **Hecho**.

---

## 5. Flujo Git, Revisión Cruzada y Evidencia de Cierre

### Política de ramas e integración
- Se utiliza únicamente **`main`** como rama principal (no se usa `develop`).
- No se permiten push directos a `main`; todo issue se trabaja en su rama temporal y se cierra mediante Pull Request hacia `main` con `Closes #<número>`.
- La integración requiere **aprobación humana** de un integrante ajeno a los commits del PR y **CI exitoso** en GitHub Actions *(en configuración inicial dentro del issue `#7`)*.

### Rotación de revisión cruzada

| Revisor | Autor al que revisa |
|---|---|
| **David** (`@DavidVelasquez77`) | **Gahel** (`@HHelado`) |
| **Gahel** (`@HHelado`) | **Diego** (`@DiegoUConstanza`) |
| **Diego** (`@DiegoUConstanza`) | **Bruce** (`@Carbonell-Castillo`) |
| **Bruce** (`@Carbonell-Castillo`) | **David** (`@DavidVelasquez77`) |

*Si el revisor habitual contribuyó con commits en el PR, se solicita la revisión a otro integrante del equipo ajeno a esos commits.*

### Evidencia de cierre de cada milestone
Al cierre de cada hito (**M1** a **M4**), el Product Owner (`@DavidVelasquez77`):
1. Verifica en GitHub que los issues del milestone estén cerrados mediante sus PR integrados, con aprobación humana y checks de CI en verde.
2. Toma una captura auténtica del tablero Kanban y la guarda en `docs/evidencias/`.
3. Registra las evidencias, enlaces a PRs y pendientes reales para el consolidado de participación (`#36`).

---

## 6. Evidencia Inicial del Tablero y Milestones (06/12/2026)

### Tablero Kanban al inicio de M1
![Tablero Kanban M1 Inicio](evidencias/kanban_m1_inicio.png)

### Milestones del proyecto al inicio de M1
![Milestones M1 Inicio](evidencias/milestones_m1_inicio.png)
