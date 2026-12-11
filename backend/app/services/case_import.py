"""Importación de casos completos desde JSON o CSV (O10, #48).

Los dos formatos se convierten al mismo payload de administración y se registran
con `create_admin_case`, en una sola transacción de PostgreSQL.
"""

import csv
import io
import json
import re
from typing import Any

from fastapi import status as http_status
from pydantic import ValidationError
from sqlalchemy.orm import Session as OrmSession

from app.schemas.admin_cases import AdminCaseDetailResponse
from app.schemas.case_import import CaseImportRequest, ImportRuleSet
from app.services.case_admin import (
    CaseAdminError,
    _humanize_pydantic_error,
    create_admin_case,
    parse_admin_case_payload,
)

_SEGMENTO = re.compile(r"^([a-z_][a-z0-9_]*)(?:\[(\d+)\])?$")
_LITERAL_JSON = re.compile(r"^(\[.*\]|\{.*\}|\".*\"|true|false|null)$", re.DOTALL)


def _error(detail: str, errors: list[dict[str, str]]) -> CaseAdminError:
    return CaseAdminError(
        status_code=http_status.HTTP_422_UNPROCESSABLE_CONTENT,
        detail=detail,
        errors=errors,
    )


def _parse_json(contenido: str) -> dict[str, Any]:
    try:
        data = json.loads(contenido)
    except json.JSONDecodeError as exc:
        raise _error(
            "El archivo JSON no es válido.",
            [{"field": "archivo", "message": f"Línea {exc.lineno}, columna {exc.colno}: {exc.msg}."}],
        ) from exc
    except RecursionError as exc:
        raise _error(
            "El archivo JSON no es válido.",
            [{"field": "archivo", "message": "El JSON tiene demasiados niveles de anidación."}],
        ) from exc
    if not isinstance(data, dict):
        raise _error(
            "El archivo JSON debe contener un objeto con el caso.",
            [{"field": "archivo", "message": "Se esperaba un objeto con case, patient, candidates y evidences."}],
        )
    return data


def _valor_csv(texto: str) -> Any:
    limpio = texto.strip()
    if _LITERAL_JSON.match(limpio):
        try:
            return json.loads(limpio)
        except (json.JSONDecodeError, RecursionError):
            return limpio
    return limpio


def _asignar(destino: dict[str, Any], ruta: str, valor: Any) -> None:
    """Asigna `valor` en `destino` siguiendo una ruta como `evidences[0].resultado`."""
    actual: Any = destino
    partes = ruta.split(".")
    for pos, parte in enumerate(partes):
        match = _SEGMENTO.match(parte)
        if match is None or not isinstance(actual, dict):
            raise ValueError(f"Ruta inválida: '{ruta}'.")
        nombre, indice = match.group(1), match.group(2)
        ultimo = pos == len(partes) - 1
        if indice is None:
            if ultimo:
                if nombre in actual:
                    raise ValueError(f"La ruta '{ruta}' está repetida.")
                actual[nombre] = valor
            else:
                actual = actual.setdefault(nombre, {})
            continue
        lista = actual.setdefault(nombre, [])
        n = int(indice)
        if not isinstance(lista, list) or n > len(lista):
            raise ValueError(f"Índice fuera de orden en '{ruta}': use 0, 1, 2… sin saltos.")
        if n == len(lista):
            lista.append(None if ultimo else {})
        if ultimo:
            if lista[n] is not None:
                raise ValueError(f"La ruta '{ruta}' está repetida.")
            lista[n] = valor
        else:
            actual = lista[n]


def _parse_csv(contenido: str) -> tuple[dict[str, Any], dict[str, int]]:
    """Convierte un CSV `ruta,valor` en el payload; devuelve también la fila de cada ruta."""
    lector = csv.reader(io.StringIO(contenido.lstrip("﻿")))
    payload: dict[str, Any] = {}
    filas: dict[str, int] = {}
    errores: list[dict[str, str]] = []
    encabezado_visto = False
    for fila in lector:
        numero = lector.line_num
        if not fila or all(not celda.strip() for celda in fila):
            continue
        if not encabezado_visto:
            encabezado_visto = True
            if [c.strip().lower() for c in fila[:2]] != ["ruta", "valor"]:
                raise _error(
                    "El CSV debe empezar con el encabezado 'ruta,valor'.",
                    [{"field": "archivo", "message": f"Fila {numero}: encabezado no reconocido."}],
                )
            continue
        if len(fila) != 2:
            errores.append({"field": "archivo", "message": f"Fila {numero}: se esperaban 2 columnas (ruta, valor)."})
            continue
        ruta, valor = fila[0].strip(), fila[1]
        try:
            _asignar(payload, ruta, _valor_csv(valor))
            filas[ruta] = numero
        except ValueError as exc:
            errores.append({"field": ruta or "archivo", "message": f"Fila {numero}: {exc}"})
    if not encabezado_visto:
        raise _error("El CSV está vacío.", [{"field": "archivo", "message": "No hay filas."}])
    if errores:
        raise _error("El CSV tiene filas inválidas.", errores)
    return payload, filas


def _ruta_csv(campo: str) -> str:
    """`evidences.0.resultado` → `evidences[0].resultado`."""
    return re.sub(r"\.(\d+)", r"[\1]", campo)


def _con_filas(errors: list[dict[str, str]], filas: dict[str, int]) -> list[dict[str, str]]:
    """Antepone la fila del CSV a cada error cuando se conoce."""
    resultado = []
    for err in errors:
        ruta = _ruta_csv(err.get("field", ""))
        fila = filas.get(ruta)
        if fila is None:
            fila = min((n for r, n in filas.items() if r.startswith(ruta)), default=None)
        mensaje = err.get("message", "")
        resultado.append({**err, "message": f"Fila {fila}: {mensaje}" if fila else mensaje})
    return resultado


def _validar_reglas(payload: dict[str, Any]) -> list[dict[str, Any]]:
    """Valida las reglas ejecutables y sus referencias al resto del caso."""
    try:
        reglas = ImportRuleSet.model_validate(payload).reglas
    except ValidationError as exc:
        raise _error(
            "Las reglas del caso no son válidas.",
            [
                {"field": ".".join(str(p) for p in err.get("loc", ())), "message": _humanize_pydantic_error(err)}
                for err in exc.errors()
            ],
        ) from exc

    def _ids(clave: str) -> set[str]:
        return {str(item.get("id")) for item in payload.get(clave) or [] if isinstance(item, dict)}

    candidatas, evidencias, antecedentes = _ids("candidates"), _ids("evidences"), _ids("risk_factors")
    errores: list[dict[str, str]] = []
    vistas: set[str] = set()
    for i, regla in enumerate(reglas):
        base = f"reglas.{i}"
        if regla.regla_id in vistas:
            errores.append({"field": f"{base}.regla_id", "message": f"La regla '{regla.regla_id}' está repetida."})
        vistas.add(regla.regla_id)
        if regla.candidata_id not in candidatas:
            errores.append({"field": f"{base}.candidata_id", "message": f"La candidata '{regla.candidata_id}' no existe en el caso."})
        for j, ev in enumerate(regla.evidencias):
            if ev.id not in evidencias:
                errores.append({"field": f"{base}.evidencias.{j}.id", "message": f"La evidencia '{ev.id}' no existe en el caso."})
        for j, ant in enumerate(regla.antecedentes):
            if ant.id not in antecedentes:
                errores.append({"field": f"{base}.antecedentes.{j}.id", "message": f"El antecedente '{ant.id}' no existe en el caso."})
        if regla.evidencia_id is not None and regla.evidencia_id not in evidencias:
            errores.append({"field": f"{base}.evidencia_id", "message": f"La evidencia '{regla.evidencia_id}' no existe en el caso."})
    if errores:
        raise _error("Las reglas hacen referencia a elementos inexistentes.", errores)
    return [regla.model_dump(mode="json") for regla in reglas]


def import_case(db: OrmSession, request: CaseImportRequest) -> AdminCaseDetailResponse:
    """Valida el archivo y registra el caso completo; nada queda guardado si falla."""
    filas: dict[str, int] = {}
    if request.formato == "json":
        payload = _parse_json(request.contenido)
    else:
        payload, filas = _parse_csv(request.contenido)

    try:
        parse_admin_case_payload(payload)
        reglas = _validar_reglas(payload)
        return create_admin_case(db, payload, reglas=reglas)
    except CaseAdminError as exc:
        if filas and exc.errors:
            exc.errors = _con_filas(exc.errors, filas)
        raise
