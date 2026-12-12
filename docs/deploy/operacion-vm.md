# Operación y recuperación en la VM de GCP (`#32`)

![Diagrama de despliegue en GCP](../diagramas/05-despliegue-gcp.png)

## Infraestructura

| Elemento | Valor |
|---|---|
| Proyecto de GCP | `logic-detective-grupo1`, con la facturación de prueba gratuita (créditos) y una alerta de presupuesto de 30 USD al 50, 90 y 100 % |
| VM de Compute Engine | `logic-detective-vm`, zona `us-central1-a`, `e2-medium` (2 vCPU, 4 GB), Ubuntu 24.04 LTS, disco `pd-balanced` de 20 GB y 2 GB de swap |
| IP externa fija | `34.132.73.175` (`logic-detective-ip`) |
| URL | **https://logic-detective.34-132-73-175.sslip.io** (HTTP redirige a HTTPS; entrar por la IP redirige al dominio conservando la ruta) |
| Dominio | `logic-detective.34-132-73-175.sslip.io`: [sslip.io](https://sslip.io) resuelve el nombre a la IP incluida en él, sin registro ni costo |
| HTTPS | Caddy (`caddy:2.11.1-alpine`, servicio `proxy` de [docker-compose.vm.yml](../../docker-compose.vm.yml), con el Caddyfile en línea) con certificado gratuito de Let's Encrypt, renovado automáticamente |
| Firewall | `allow-logic-detective-http` (TCP 80 y 443, etiqueta `logic-detective-web`) y `default-allow-ssh` (TCP 22, solo llave). También quedan las reglas por defecto `default-allow-icmp` y `default-allow-internal`, que no exponen la aplicación; se eliminó `default-allow-rdp` |
| Docker en la VM | Docker Engine 29 y Compose 2.40, instalados por el script de arranque de la VM |
| Directorio | `/opt/logic-detective` (`docker-compose.yml`, `docker-compose.vm.yml`, `.env` con permisos 600 y `DEPLOYED_SHA`), del usuario `deploy` |
| Volúmenes | `logic-detective-pgdata` (PostgreSQL) y `logic-detective-caddy-data` / `logic-detective-caddy-config` (certificados de Caddy) |
| Imágenes | `ghcr.io/carbonell-castillo/logic-detective/backend:<sha>` y `.../frontend:<sha>` |

En la VM, el `.env` define `COMPOSE_FILE=docker-compose.yml:docker-compose.vm.yml`, así que todo `docker compose` combina los dos archivos. Caddy publica los puertos 80 y 443 y reenvía al frontend (`frontend:3000`, ya sin puerto publicado). El backend solo escucha en `127.0.0.1:8000` y PostgreSQL queda en la red interna `data`, como en el diagrama.

## Secretos

El workflow usa el entorno `production` de GitHub, que solo despliega desde ramas protegidas (`main`). No requiere aprobación manual: el control es que el commit esté en `main`, que haya pasado la revisión del PR y que el CI termine en verde.

| Nombre | Tipo | Uso |
|---|---|---|
| `VM_HOST`, `VM_USER` | Secreto | IP y usuario `deploy` de la VM |
| `VM_SSH_KEY`, `VM_KNOWN_HOSTS` | Secreto | Llave SSH de despliegue y huella fijada de la VM |
| `POSTGRES_PASSWORD`, `ADMIN_API_TOKEN` | Secreto | Se escriben en el `.env` de la VM en cada despliegue; nunca en Git ni en las imágenes |
| `APP_DOMAIN`, `APP_URL` | Variable | Dominio del certificado de Caddy y URL pública para la verificación |

Las imágenes se publican y se descargan con el `GITHUB_TOKEN` de la ejecución. La VM cierra la sesión de GHCR al terminar el despliegue.

El sitio se sirve solo por HTTPS, así que `ADMIN_COOKIE_SECURE=true`: la cookie de Administración se marca `Secure` y la credencial nunca viaja sin cifrar.

## Desplegar

El despliegue es **automático**: cada vez que se integra un PR en `main`, el workflow **CI** corre sobre ese commit y, si termina en verde, **Deploy** se ejecuta solo (`workflow_run`). No hay que aprobar ni iniciar nada a mano.

- Si se integran dos PR seguidos, el CI del primero puede quedar `cancelled` y ese commit no se despliega; el siguiente sí, porque incluye ambos cambios.
- Nunca corren dos despliegues a la vez (`concurrency: deploy-production`). Si llegan varios mientras uno corre, GitHub conserva solo el último pendiente y cancela los anteriores, así que se despliega el más reciente.
- Volver a correr un CI viejo de `main` no despliega: Deploy solo continúa si el SHA sigue siendo el último de `main`.
- **Actions → Deploy → Run workflow** sigue disponible para volver a desplegar un SHA de `main` (por ejemplo, uno anterior); dejar `sha` vacío usa el último commit de `main`. Volver a un SHA anterior así es temporal: el siguiente merge a `main` despliega `main` otra vez (ver [Volver a una versión anterior](#volver-a-una-versión-anterior)).

El workflow hace lo siguiente:
   1. **Verifica** que el SHA está en `main` y que su check `verify` terminó en `success`.
   2. **Publica** el backend (etapa `runtime`) y el frontend en GHCR, con el SHA como tag.
   3. **Respalda:** si entre el SHA desplegado (`DEPLOYED_SHA`) y el nuevo hay migraciones nuevas en `backend/alembic/versions`, guarda un `pg_dump` en `/opt/logic-detective/backups/backup_<fecha>_<sha>.dump` antes de tocar nada.
   4. **Despliega:** copia `docker-compose.yml`, `docker-compose.vm.yml` y el `.env` a la VM y ejecuta `docker compose pull` y `docker compose up -d --wait --no-build`. El servicio `migrate` aplica `alembic upgrade head` antes de levantar el backend. Al final escribe el SHA en `DEPLOYED_SHA`.
   5. **Comprueba:** consulta `GET /health` en la VM (PostgreSQL, revisión de Alembic y ping a Prolog), la portada pública por HTTPS y una consulta a Prolog por `POST /api/demo-prolog` (`caso_demo` con `ev_prueba_descarte = negativo` → `descartada`).
Si algún paso falla, la ejecución queda en rojo en **Actions**; el resumen de cada ejecución registra el SHA, las imágenes, la salud y la consulta. Qué queda en la VM depende del paso:
- **Antes de copiar archivos** (verificar, publicar, respaldar): la VM sigue igual.
- **Después de copiar** el Compose y el `.env`: esos archivos ya son los nuevos, aunque los contenedores sigan siendo los anteriores hasta el siguiente `up`.
- **Después de `migrate`:** el esquema ya es el nuevo y algunos servicios pueden haber quedado a medio actualizar. Revisa `docker compose ps` y los logs, y si hace falta usa el respaldo de `backups/` y la sección [Volver a una versión anterior](#volver-a-una-versión-anterior).

## Verificar a mano

```bash
ssh -i deploy_key deploy@34.132.73.175
cd /opt/logic-detective
cat DEPLOYED_SHA
docker compose ps
curl -fsS http://127.0.0.1:8000/health
docker compose logs --tail=50 backend
```

**Persistencia:** el criterio de aceptación pide que un cambio administrativo sobreviva al reinicio.
1. Guarda un cambio desde Administración, por ejemplo un medicamento.
2. Ejecuta `docker compose down && docker compose up -d --wait --no-build`, o reinicia la VM.
3. Vuelve a consultar el cambio: debe seguir ahí, porque vive en `logic-detective-pgdata`.

## Volver a una versión anterior

Como cada merge a `main` se despliega solo, ejecutar **Deploy** con un SHA anterior dura hasta el siguiente merge. Si el cambio debe quedar revertido, haz `git revert` en una rama, abre el PR e intégralo: ese merge despliega la versión corregida.

1. Busca el SHA anterior en el historial de ejecuciones de **Deploy** o en la tabla de despliegues de abajo.
2. **Antes de revertir, revisa la compatibilidad del esquema:** `git diff <sha_anterior> <sha_actual> -- backend/alembic/versions`.
   - `docker-compose.vm.yml` (proxy HTTPS) se toma siempre de la versión del workflow, así que volver a un SHA anterior no quita HTTPS.
   - **Sin migraciones nuevas:** ejecuta **Deploy** con `sha = <sha_anterior>`.
   - **Con migraciones nuevas:** el código anterior podría no entender el esquema nuevo.
     1. Respalda la base (siguiente sección).
     2. Revisa el `downgrade()` de cada migración nueva.
     3. Si el downgrade conserva los datos, en la VM ejecuta `docker compose run --rm migrate alembic downgrade <revision_anterior>` con las imágenes actuales.
     4. Despliega el SHA anterior.
     5. Si el downgrade pierde datos, no reviertas el esquema: corrige con un commit nuevo en `main`.
3. Verifica `/health`; la revisión de Alembic debe ser la esperada.

## Respaldo antes de cambios de esquema

El workflow ya hace este respaldo solo cuando hay migraciones nuevas y lo guarda en `/opt/logic-detective/backups/`. Para hacerlo a mano:

```bash
cd /opt/logic-detective
set -a; . ./.env; set +a
docker compose exec -T db pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc > "backup_$(date +%Y%m%d_%H%M).dump"
```

Para restaurar, con el backend y el frontend detenidos:

```bash
docker compose stop backend frontend
docker compose exec -T db pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists < backup_<fecha>.dump
docker compose up -d --wait --no-build
```

Los respaldos no se borran solos. Para conservar solo los 10 más recientes:

```bash
cd /opt/logic-detective/backups
ls -1t backup_*.dump | tail -n +11 | xargs -r rm --
```

## Costos

La VM, el disco y la IP fija se pagan con los créditos de la prueba gratuita, que vence el 2026-12-24, y la alerta de presupuesto avisa al acercarse a 30 USD. Si la prueba termina sin pasar la cuenta a pago, GCP detiene los recursos y no cobra. Para liberarlos antes:

```bash
gcloud compute instances delete logic-detective-vm --zone=us-central1-a --project=logic-detective-grupo1
gcloud compute addresses delete logic-detective-ip --region=us-central1 --project=logic-detective-grupo1
```

## Registro de despliegues

| Fecha (Guatemala) | SHA | Cómo | Verificación |
|---|---|---|---|
| `2026-12-10 22:25` | [`6a50410`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6a50410) | Validación previa al merge del workflow: imágenes construidas en la VM con los tags de GHCR y los mismos pasos remotos de `deploy.yml` ejecutados a mano | `/health` ok (Alembic `0003_session_report_closure`, Prolog `ok_logic_detective`); portada 200; `demo-prolog` → `descartada`. E2E desde la URL pública: caso de fiebre resuelto de inicio a cierre e informe y 3 pruebas de humo (4/4). Un cambio administrativo (presentación de `med_loratadina_10_tab`) siguió guardado tras reiniciar la VM con `gcloud compute instances reset`; después se revirtió. |
| `2026-12-11 07:38` | [`9bb98c0`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/9bb98c0) | Workflow **Deploy** iniciado con `workflow_dispatch` sobre `main` y aprobado por Bruce en el entorno `production` ([ejecución 48724575296](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48724575296)). Imágenes `ghcr.io/carbonell-castillo/logic-detective/backend:9bb98c0…` y `frontend:9bb98c0…` | Los tres jobs en `success`. En la VM: `DEPLOYED_SHA` = `9bb98c0`, contenedores con las imágenes de GHCR del SHA, `/health` ok (Alembic `0003_session_report_closure`), portada 200 y sin credenciales de GHCR guardadas. El volumen `logic-detective-pgdata` conservó los datos. |
| `2026-12-11 08:23` | [`9bb98c0`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/9bb98c0) (mismas imágenes) | Activación de HTTPS con dominio sslip.io: `docker-compose.vm.yml` aplicado a mano en la VM (Caddy `2.11.1-alpine`), regla de firewall con TCP 443 y variables `APP_DOMAIN` / `APP_URL` del entorno `production` | Let's Encrypt emitió el certificado de `logic-detective.34-132-73-175.sslip.io` (reto `tls-alpn-01`); HTTPS 200 con TLS verificado; HTTP 308 y la IP 301 hacia el dominio; 4 servicios `healthy`. E2E por HTTPS 7/7 (caso de fiebre, humo y Administración con cookie `Secure`). |
| `2026-12-11 12:20` | [`6361726`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6361726) | Workflow **Deploy** sobre `main` (incluye HTTPS del PR #91 y la migración `0004_session_hint_idempotency`), aprobado por Bruce en `production` ([ejecución 48830909305](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48830909305)). Respaldo previo con `pg_dump`: `backups/backup_20261211_1658_antes_0004.dump` | Los tres jobs en `success`. En la VM: `DEPLOYED_SHA` = `6361726`, imágenes de GHCR del SHA, `.env` con `APP_DOMAIN`, `COMPOSE_FILE` y `ADMIN_COOKIE_SECURE=true` escritos por el workflow; `/health` ok con Alembic `0004_session_hint_idempotency`; HTTPS 200 con TLS verificado e IP 301 hacia el dominio; Caddy conservó el certificado. |
| `2026-12-11 16:24` | [`cd6dad7`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/cd6dad7) | **Deploy** sobre `main` (temporizador #41, PDF #46 e historial #47), aprobado por Bruce ([ejecución 48864464156](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48864464156)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `cd6dad7`, servicios `healthy`, `/health` ok con Alembic `0004` y HTTPS 200 con TLS verificado. |
| `2026-12-11 17:54` | [`73ce0a7`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/73ce0a7) | **Deploy** sobre `main` (B31 #94 e importación O10 #95 con la migración `0005_case_rules`), aprobado por Bruce ([ejecución 48898674281](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48898674281)). Respaldo previo: `backups/backup_20261211_2332_antes_0005.dump` | Los tres jobs en `success`; `DEPLOYED_SHA` = `73ce0a7`, `/health` ok con Alembic `0005_case_rules`, `POST /admin/cases/import` responde `422` ante un archivo inválido sin guardar nada y HTTPS 200 con TLS verificado. |
| `2026-12-11 18:07` | [`8d4d9b1`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/8d4d9b1) | **Deploy** sobre `main` (rondas multicaso O11 #96), aprobado por Bruce ([ejecución 48902658980](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48902658980)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `8d4d9b1`, servicios `healthy`, `/health` ok con Alembic `0005_case_rules`, `GET /rounds` 200 y HTTPS 200 con TLS verificado. |
| `2026-12-11 18:50` | [`54a8690`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/54a8690) | **Deploy** sobre `main` (pantalla de importación de casos y ajuste de farmacia del #98), aprobado por Bruce ([ejecución 48908268954](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48908268954)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `54a8690`, servicios `healthy`, `/health` ok con Alembic `0005_case_rules`, portada y `/admin/casos/importar` 200 por HTTPS. |
| `2026-12-11 21:55` | [`77677cb`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/77677cb) | **Deploy** sobre `main` (dosis por peso y edad O07 #100 y evidencias #99), aprobado por Bruce ([ejecución 48925695236](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48925695236)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `77677cb`, servicios `healthy`, `/health` ok con Alembic `0005_case_rules` y HTTPS 200 con TLS verificado. |
| `2026-12-11 23:24` | [`f177100`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f177100) | **Primer despliegue automático** (`workflow_run`), disparado por el merge del PR #103; incluye el grafo clínico O06 del PR #102 ([ejecución 48935623389](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48935623389)). Sin aprobación manual. Sin migraciones nuevas, así que no hubo respaldo | Los tres jobs en `success`; `DEPLOYED_SHA` = `f177100`, servicios `healthy`, `/health` ok con Alembic `0005_case_rules`, HTTPS 200 con TLS verificado y ruta `/api/sessions/{id}/graph` publicada (404 para una sesión inexistente). |
| `2026-12-12 01:22` | [`6dd207b`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/6dd207b) | Despliegue automático (`workflow_run`) disparado por el merge del PR #104 (pantalla multicaso) ([ejecución 48946422611](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48946422611)). Sin migraciones nuevas, así que no hubo respaldo | Los tres jobs en `success`; `DEPLOYED_SHA` = `6dd207b`, servicios `healthy`, `/health` ok con Alembic `0005_case_rules`, HTTPS 200 con TLS verificado, `/api/rounds` 200 y spec B35 completo contra la VM: 2 de 2. |
| `2026-12-12 08:20` | [`18143eb`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/18143eb) | Despliegue automático disparado por el merge del PR #105, el B35 que cierra el `#35` ([ejecución 48984682499](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48984682499)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `18143eb`, `/health` ok con Alembic `0005_case_rules`, HTTPS 200 con TLS verificado y 0 sesiones abiertas. |
| `2026-12-12 08:44` | [`f4f83bd`](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/commit/f4f83bd) | Despliegue automático disparado por el merge del PR #106, con la dosis por peso y edad del O07 en el informe ([ejecución 48986998833](https://github.com/Carbonell-Castillo/-IA1-Proyecto1_GRUPO1_VACDIC2026-/actions/runs/48986998833)). Sin migraciones nuevas | Los tres jobs en `success`; `DEPLOYED_SHA` = `f4f83bd`, servicios `healthy`, `/health` ok, HTTPS 200. Contra la VM pasaron `dosis-informe` y `b35-validacion-final`, 3 de 3; después, 0 sesiones abiertas. |
