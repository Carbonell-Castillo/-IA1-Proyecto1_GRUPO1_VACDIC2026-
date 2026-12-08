# Pipeline CI/CD — Logic Detective

![Pipeline CI/CD](../diagramas/04-pipeline-ci-cd.png)

## Flujo

1. Cada issue se trabaja en una rama `tipo/N-slug` creada desde `main`.
2. El PR hacia `main` incluye `Closes #N` y dispara el workflow **CI**.
3. Para integrar se necesitan dos condiciones: el check `verify` en verde y la aprobación de un integrante ajeno a los commits, según la rotación de [planificacion.md](../planificacion.md).
4. Si falta alguna, se corrige y se hace push. El nuevo push descarta la aprobación anterior.
5. Al integrar, GitHub cierra el issue y CI vuelve a ejecutarse sobre `main`.
6. El despliegue a la VM de Compute Engine no es automático: Bruce lo inicia con `workflow_dispatch` sobre un SHA aprobado de `main`. Publica las imágenes en GHCR con ese SHA y verifica la aplicación en la VM ([#32](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/32)). Ver el [diagrama de despliegue](../diagramas/05-despliegue-gcp.png).

## Jobs del workflow CI

Archivo: [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml). Se ejecuta en `pull_request` y `push` hacia `main`.

| Job | Qué verifica | Se ejecuta si existe |
|---|---|---|
| `detect` | Qué componentes hay en el repositorio | Siempre |
| `compose` | `docker compose config --quiet` | `docker-compose.yml` |
| `prolog (plunit)` | `swipl -g run_tests -t halt` por cada archivo de `backend/prolog/tests/` (`*.pl`, `*.plt`) | Pruebas en `backend/prolog/tests/` |
| `backend (pytest)` | Imagen `runtime` (verificación de PySwip), `alembic upgrade head` y `pytest` contra PostgreSQL 17.12 | `backend/requirements.txt` |
| `frontend (next build)` | `npm ci` y `next build` dentro de `frontend/Dockerfile` | `frontend/package-lock.json` |
| `verify` | Resume los anteriores: falla si alguno falla o se cancela | Siempre (**check obligatorio**) |

- plunit corre en la etapa `prolog-test` de `backend/Dockerfile`: solo SWI-Prolog, sin dependencias de Python, así que no necesita `requirements.txt`.
- pytest corre en la etapa `test`. Ambas usan las mismas versiones de Python y SWI-Prolog que producción.
- Los jobs de un componente que todavía no existe aparecen como omitidos. Se activan solos cuando el componente llega a `main` o al PR.
- Si pytest no encuentra pruebas (código 5), se marca como advertencia.
- El reporte `pytest.xml` queda como artefacto `pytest-report` de cada ejecución.

## Seguridad del workflow

- `permissions: contents: read`. El CI de PR no usa secretos.
- Las acciones externas se fijan por SHA de commit, con su versión en un comentario.
- `actions/checkout` usa `persist-credentials: false`.
- Los secretos de despliegue (GHCR y VM) se guardan solo en el entorno del workflow de despliegue (#32).

## Reproducir localmente

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
docker build --target test -t logic-detective/backend:test ./backend
docker run --rm logic-detective/backend:test
docker build ./frontend
```

## Actualizar los diagramas

Los diagramas del pipeline (`04-pipeline-ci-cd.png`) y del despliegue (`05-despliegue-gcp.png`) se versionan como imagen en `docs/diagramas/`. Si cambia el flujo del CI o la topología de la VM, el mismo PR reemplaza el PNG correspondiente.
