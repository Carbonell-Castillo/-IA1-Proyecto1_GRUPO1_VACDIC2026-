# syntax=docker/dockerfile:1.7
# Backend: FastAPI + PySwip sobre SWI-Prolog 9. Etapas: deps, prolog-base, prolog-test, test, runtime.

ARG PYTHON_VERSION=3.11
ARG DEBIAN_RELEASE=bookworm

FROM python:${PYTHON_VERSION}-slim-${DEBIAN_RELEASE} AS python-base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    VIRTUAL_ENV=/opt/venv \
    PATH=/opt/venv/bin:$PATH

# Dependencias de Python en un venv (misma ruta en todas las etapas).
FROM python-base AS deps
RUN apt-get update \
 && apt-get install -y --no-install-recommends build-essential \
 && rm -rf /var/lib/apt/lists/*
RUN python -m venv "$VIRTUAL_ENV"
WORKDIR /build
COPY requirements.txt ./
RUN pip install --upgrade pip \
 && pip install -r requirements.txt

# SWI-Prolog 9 (libswipl para PySwip, incluye plunit) y fuentes UTF-8 para PDF.
FROM python-base AS prolog-base
RUN apt-get update \
 && apt-get install -y --no-install-recommends swi-prolog-nox fonts-dejavu-core \
 && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Pruebas plunit: solo SWI-Prolog, sin dependencias de Python.
FROM prolog-base AS prolog-test
COPY prolog ./prolog
CMD ["sh", "-c", "set -e; for f in prolog/tests/*.pl prolog/tests/*.plt; do [ -e \"$f\" ] || continue; echo \"== $f\"; swipl -g run_tests -t halt \"$f\"; done"]

# Pruebas: pytest y plunit.
FROM prolog-base AS test
COPY --from=deps /opt/venv /opt/venv
COPY requirements.txt requirements-dev.txt ./
RUN pip install -r requirements-dev.txt
COPY . .
CMD ["pytest", "-q"]

# Imagen final.
FROM prolog-base AS runtime
RUN groupadd --system --gid 1001 app \
 && useradd --system --uid 1001 --gid app --home-dir /app --shell /usr/sbin/nologin app
COPY --from=deps /opt/venv /opt/venv
COPY --chown=app:app app ./app
COPY --chown=app:app prolog ./prolog
COPY --chown=app:app data ./data
COPY --chown=app:app alembic.ini ./
COPY --chown=app:app alembic ./alembic

# Verifica que PySwip carga y consulta Prolog.
RUN python -c "from pyswip import Prolog; r = list(Prolog().query('X is 1 + 1')); assert r and r[0]['X'] == 2, r; print('PySwip OK ->', r)"

USER app
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD ["python", "-c", "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=4)"]

# Un solo worker: PySwip usa un motor Prolog por proceso.
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
