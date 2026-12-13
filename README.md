# Logic Detective: Diagnóstico y Farmacia — Grupo 1

Sistema experto académico (Laboratorio de IA 1, vacaciones de diciembre 2026) que resuelve casos clínicos ficticios mediante inferencia en **SWI-Prolog**, con API en **FastAPI** (PySwip), interfaz en **Next.js** y persistencia en **PostgreSQL**. No sustituye el criterio de un profesional de la salud.

- Alcance, EDT y arquitectura: [docs/alcance.md](docs/alcance.md)
- Manual técnico, componentes y diagramas: [docs/arquitectura-tecnica.md](docs/arquitectura-tecnica.md)
- Arquitectura lógica, diccionario Prolog y mapa de conceptos: [docs/arquitectura-conocimiento.md](docs/arquitectura-conocimiento.md)
- Matriz de aceptación: [docs/matriz-aceptacion.md](docs/matriz-aceptacion.md)
- Validación final del paquete B38: [docs/qa/validacion-paquete-entrega.md](docs/qa/validacion-paquete-entrega.md)
- Revisión independiente y último filtro de QA B34: [docs/qa/revision-qa-final.md](docs/qa/revision-qa-final.md)
- Informe de participación y evidencias de milestones: [docs/informe-participacion.md](docs/informe-participacion.md)
- Evolución visual del tablero M1–M4: [capturas cronológicas](docs/evidencias/kanban/evolucion-milestones.md)
- Grabaciones de milestones en Drive: [carpeta compartida (M0–M3)](https://drive.google.com/drive/folders/1R3SIi4wSFmDJbRJPHwljaPs-q2t90FlX). Se verificaron cuatro videos, uno por M0, M1, M2 y M3; no se encontró una grabación de M4.
- Manual web de usuario (recorrido, administración y recuperación): [docs/manual-web.md](docs/manual-web.md)
- Defensa: [presentación](docs/defensa/presentacion.md) y [guion de demo y ensayo](docs/defensa/guion-demo.md)
- Planificación, Kanban y flujo de ramas: [docs/planificacion.md](docs/planificacion.md)
- Pipeline CI/CD y despliegue: [docs/ci/pipeline.md](docs/ci/pipeline.md)

![Estado final del tablero Kanban: 63 tarjetas en Hecho y cero en las otras columnas](docs/evidencias/kanban/m4-final.png)

---

## Arranque con Docker Compose

Compose define cuatro servicios y ejecuta las migraciones antes de habilitar la API:

| Servicio | Imagen | Función | Puerto en el host |
|---|---|---|---|
| `db` | `postgres:17.12-alpine` | PostgreSQL con el volumen `logic-detective-pgdata` | No se publica (solo red interna) |
| `migrate` | misma imagen que `backend` | `alembic upgrade head` y termina | — |
| `backend` | `backend/Dockerfile` (etapa `runtime`) | FastAPI + Uvicorn + PySwip + SWI-Prolog 9 | `127.0.0.1:8000` |
| `frontend` | `frontend/Dockerfile` (etapa `runner`) | Next.js standalone | `3000` |

Orden de arranque: `db` saludable → `migrate` termina con código 0 → `backend` saludable → `frontend`.

Redes: `data` (interna, sin salida a Internet) une `db`, `migrate` y `backend`; `web` une `backend` y `frontend`. El frontend no puede alcanzar PostgreSQL y el navegador solo habla con Next.js, que consulta la API por la red interna en `http://backend:8000` (variable `API_URL`).

### Requisitos

- Docker Engine 24+ con Docker Compose v2 (`docker compose version`). En Windows y macOS, Docker Desktop iniciado.
- Git. No hace falta instalar Python, Node ni SWI-Prolog en el equipo: todo se ejecuta en contenedores.

### 1. Preparar las variables

```bash
cp .env.example .env
```

Edita `.env` y cambia al menos `POSTGRES_PASSWORD` (solo letras, números, `-` o `_`, porque forma parte de `DATABASE_URL`). `.env` no se versiona. Compose falla con un mensaje claro si falta `POSTGRES_DB`, `POSTGRES_USER` o `POSTGRES_PASSWORD`.

Para habilitar Administración, genera `ADMIN_API_TOKEN` con `openssl rand -hex 32` y guárdalo en el `.env` local ignorado. Este secreto firma la sesión y autoriza el puente servidor a servidor; no es la contraseña que se escribe en el formulario. El login valida la cuenta de demostración en el servidor, crea una cookie `HttpOnly` de ocho horas y protege las páginas y APIs administrativas. La API y el proxy de Next.js fallan cerrados si falta `ADMIN_API_TOKEN`. En la VM de Compute Engine el secreto vive en el entorno `production` de GitHub y el workflow de despliegue lo escribe en el `.env` de la VM; no lo incluyas en Git ni en la imagen. Next.js marca la cookie como `Secure` salvo que `ADMIN_COOKIE_SECURE=false`; la VM se sirve por HTTPS en https://logic-detective.34-132-73-175.sslip.io, con `ADMIN_COOKIE_SECURE=true` (ver [operacion-vm.md](docs/deploy/operacion-vm.md#secretos)).

Comprueba que la configuración es válida:

```bash
docker compose config --quiet && echo "Compose OK"
```

### 2. Construir y levantar

```bash
docker compose up -d --build --wait
```

`--wait` regresa cuando `db`, `backend` y `frontend` están saludables. Durante la construcción del backend se ejecuta una verificación que debe mostrar `PySwip OK -> [{'X': 2}]`: confirma que la imagen final carga PySwip y resuelve una consulta en SWI-Prolog.

### 3. Migraciones

Las migraciones Alembic se aplican solas en el servicio `migrate` cada vez que se levanta el entorno. Para revisarlas o aplicarlas manualmente:

```bash
docker compose logs migrate                 # salida de la última ejecución
docker compose run --rm migrate             # vuelve a ejecutar alembic upgrade head
docker compose run --rm migrate alembic current
```

Si `migrate` falla, `backend` no arranca: revisa `docker compose logs migrate`.

### 4. Verificar estado y logs

```bash
docker compose ps -a
```

Resultado esperado:

| Servicio | Estado |
|---|---|
| `db` | `Up ... (healthy)` |
| `migrate` | `Exited (0)` |
| `backend` | `Up ... (healthy)` |
| `frontend` | `Up ... (healthy)` |

```bash
docker compose logs -f backend frontend     # seguir logs (Ctrl+C para salir)
curl http://127.0.0.1:8000/health           # {"status":"ok"}
```

La documentación interactiva de la API queda en <http://127.0.0.1:8000/docs>.

### 5. Reproducir la consulta de prueba Next.js → FastAPI → Prolog

1. Abre <http://localhost:3000> (o el puerto definido en `FRONTEND_PORT`).
2. Entra a la pantalla de consulta de prueba de M1 ([#5](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/5)). Next.js llama a FastAPI, FastAPI ejecuta el predicado acordado en [#3](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/issues/3) con PySwip y la página muestra la respuesta de SWI-Prolog.
3. Para comprobar la misma consulta sin la interfaz, búscala en <http://127.0.0.1:8000/docs> y ejecútala con **Try it out**, o desde la terminal con `curl` a la misma ruta.
4. Si la página no muestra el resultado, revisa `docker compose logs backend frontend`.

### Operación diaria

```bash
docker compose stop                         # detener sin borrar contenedores
docker compose start                        # reanudar
docker compose restart backend              # reiniciar un servicio
docker compose down                         # borrar contenedores; los datos quedan en el volumen
docker compose up -d --build --wait         # reconstruir tras cambios de código
```

Comprobar que los datos persisten tras reiniciar:

```bash
docker compose down && docker compose up -d --wait
docker compose exec db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt"'
```

Reiniciar desde una base vacía (**borra todos los datos**):

```bash
docker compose down -v
docker compose up -d --build --wait
```

### Pruebas dentro de la imagen del backend

Las pruebas de Prolog (`plunit`) tienen su propia etapa, sin dependencias de Python:

```bash
docker build --target prolog-test -t logic-detective/backend:prolog-test ./backend
docker run --rm logic-detective/backend:prolog-test
```

La etapa `test` incluye `pytest` y SWI-Prolog:

```bash
docker build --target test -t logic-detective/backend:test ./backend
docker run --rm logic-detective/backend:test
```

### Pruebas E2E (Playwright)

Corren contra el stack levantado con Compose. Requieren Node.js 22:

```bash
docker compose up -d --build --wait
cd frontend
npm ci
npx playwright install chromium
npm run test:e2e
```

El reporte queda en `frontend/playwright-report/` (`npx playwright show-report`). Para otra URL, usar `E2E_BASE_URL`. El recorrido del caso de fiebre espera el caso sin una sesión abierta; si una corrida fallida dejó una, reiniciar con `docker compose down -v`. Evidencia: [docs/qa/recorrido-caso-fiebre.md](docs/qa/recorrido-caso-fiebre.md).

### Estructura que esperan las imágenes

Los Dockerfiles copian rutas concretas. Si alguna cambia, hay que actualizar el Dockerfile en el mismo PR.

```text
backend/
├── Dockerfile, .dockerignore
├── requirements.txt          # dependencias de ejecución (fastapi, uvicorn, pyswip, sqlalchemy, alembic, psycopg)
├── requirements-dev.txt      # `-r requirements.txt` + pytest, httpx...
├── app/main.py               # expone `app` (FastAPI) y GET /health
├── prolog/                   # reglas y hechos .pl (y pruebas plunit)
├── alembic.ini
├── alembic/                  # env.py y versions/
└── tests/                    # pytest
frontend/
├── Dockerfile, .dockerignore
├── package.json, package-lock.json   # npm ci instala desde el lockfile
├── next.config.ts                    # output: "standalone"
├── public/
└── app/                              # App Router; lee la API desde el servidor con process.env.API_URL
```

- `DATABASE_URL` llega al backend como `postgresql+psycopg://usuario:clave@db:5432/base` (SQLAlchemy con psycopg 3).
- PySwip comparte un único motor Prolog por proceso, por eso Uvicorn corre con un solo worker.

### Imágenes publicadas (VM de Compute Engine)

![Diagrama de despliegue en GCP](docs/diagramas/05-despliegue-gcp.png)

En la VM no se construye: cada commit de `main` con el CI en verde dispara el workflow **Deploy**, que publica en GHCR las imágenes de ese SHA, respalda la base si hay migraciones nuevas y la VM las descarga con Compose:

```bash
IMAGE_REGISTRY=ghcr.io/carbonell-castillo/logic-detective
IMAGE_TAG=<sha de main>
APP_DOMAIN=logic-detective.34-132-73-175.sslip.io
COMPOSE_FILE=docker-compose.yml:docker-compose.vm.yml
ADMIN_COOKIE_SECURE=true
```

`docker-compose.vm.yml` agrega Caddy con HTTPS (Let's Encrypt) delante del frontend: la aplicación queda en https://logic-detective.34-132-73-175.sslip.io.

```bash
docker compose pull
docker compose up -d --no-build --wait
```

La URL, los secretos, la verificación, la vuelta a una versión anterior y los respaldos están en [docs/deploy/operacion-vm.md](docs/deploy/operacion-vm.md).

### Solución de problemas

| Síntoma | Causa probable y solución |
|---|---|
| `required variable POSTGRES_... is missing` | Falta `.env`. Ejecuta `cp .env.example .env`. |
| `migrate` termina con código distinto de 0 | Error de Alembic o de conexión. Revisa `docker compose logs migrate`. |
| `password authentication failed` tras cambiar la clave | El volumen conserva la clave con que se creó la base. Restaura la anterior o recrea la base con `docker compose down -v` (borra los datos). |
| `port is already allocated` en 3000 u 8000 | Cambia `FRONTEND_PORT` o `BACKEND_PORT` en `.env`. |
| `failed to connect to the docker API` | Docker Desktop no está iniciado. |
| La verificación `PySwip OK` falla al construir | La imagen no encuentra `libswipl`. No cambies la imagen base ni el paquete `swi-prolog-nox` sin volver a probar. |
