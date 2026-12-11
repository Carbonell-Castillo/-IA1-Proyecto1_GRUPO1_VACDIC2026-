"""U13: conversión y validación de casos importados desde JSON y CSV (O10, #48)."""

from pathlib import Path

import pytest

from app.schemas.case_import import CaseImportRequest
from app.services.case_admin import CaseAdminError, parse_admin_case_payload
from app.services.case_import import _parse_csv, _parse_json, _validar_reglas, import_case

EJEMPLOS = Path(__file__).resolve().parents[2] / "data" / "importacion"


def _ejemplo(nombre: str) -> str:
    return (EJEMPLOS / nombre).read_text(encoding="utf-8")


def test_json_y_csv_producen_la_misma_estructura_validada() -> None:
    desde_json = _parse_json(_ejemplo("ejemplo-caso.json"))
    desde_csv, filas = _parse_csv(_ejemplo("ejemplo-caso.csv"))
    desde_csv["case"]["id"] = desde_json["case"]["id"]
    desde_csv["case"]["titulo"] = desde_json["case"]["titulo"]
    assert parse_admin_case_payload(desde_csv) == parse_admin_case_payload(desde_json)
    assert _validar_reglas(desde_csv) == _validar_reglas(desde_json)
    assert filas["case.id"] == 2


def test_las_reglas_del_ejemplo_son_validas() -> None:
    reglas = _validar_reglas(_parse_json(_ejemplo("ejemplo-caso.json")))
    assert [r["tipo"] for r in reglas].count("exclusion") == 1
    assert len(reglas) == 5


@pytest.mark.parametrize(
    ("contenido", "texto"),
    [
        ("campo,valor\ncase.id,x\n", "encabezado"),
        ("ruta,valor\ncase.id,a\ncase.id,b\n", "Fila 3: La ruta 'case.id' está repetida."),
        ("ruta,valor\nevidences[1].id,ev_x\n", "Fila 2: Índice fuera de orden"),
        ("ruta,valor\ncase..id,x\n", "Fila 2: Ruta inválida"),
        ("ruta,valor\ncase.id,x,extra\n", "Fila 2: se esperaban 2 columnas"),
    ],
)
def test_csv_invalido_indica_la_fila(contenido: str, texto: str) -> None:
    with pytest.raises(CaseAdminError) as exc:
        _parse_csv(contenido)
    assert exc.value.status_code == 422
    assert any(texto in err["message"] or texto in exc.value.detail for err in exc.value.errors)


def test_json_invalido_indica_linea_y_columna() -> None:
    with pytest.raises(CaseAdminError) as exc:
        _parse_json('{"case": ')
    assert "Línea 1" in exc.value.errors[0]["message"]


@pytest.mark.parametrize(
    ("cambio", "campo"),
    [
        (lambda r: r.update(candidata_id="no_existe"), "reglas.0.candidata_id"),
        (lambda r: r["evidencias"].append({"id": "ev_no_existe", "valor": "positivo"}), "reglas.0.evidencias.2.id"),
        (lambda r: r["antecedentes"].append({"id": "ant_no_existe", "valor": "positivo"}), "reglas.0.antecedentes.1.id"),
    ],
)
def test_referencias_invalidas_en_reglas(cambio, campo: str) -> None:
    payload = _parse_json(_ejemplo("ejemplo-caso.json"))
    cambio(payload["reglas"][0])
    with pytest.raises(CaseAdminError) as exc:
        _validar_reglas(payload)
    assert campo in {err["field"] for err in exc.value.errors}


def test_regla_duplicada_y_sin_criterio_ejecutable() -> None:
    payload = _parse_json(_ejemplo("ejemplo-caso.json"))
    payload["reglas"].append(dict(payload["reglas"][0]))
    with pytest.raises(CaseAdminError) as exc:
        _validar_reglas(payload)
    assert any("repetida" in err["message"] for err in exc.value.errors)

    payload = _parse_json(_ejemplo("ejemplo-caso.json"))
    payload["reglas"][2].pop("evidencia_id")
    with pytest.raises(CaseAdminError) as exc:
        _validar_reglas(payload)
    assert any("evidencia_id" in err["message"] for err in exc.value.errors)


def test_csv_con_dato_incompleto_reporta_la_fila_antes_de_tocar_la_base() -> None:
    contenido = _ejemplo("ejemplo-caso.csv").replace("patient.sexo,femenino\n", "patient.sexo,otro\n")
    with pytest.raises(CaseAdminError) as exc:
        import_case(None, CaseImportRequest(formato="csv", contenido=contenido))  # type: ignore[arg-type]
    mensajes = [err["message"] for err in exc.value.errors if err["field"] == "patient.sexo"]
    assert mensajes and mensajes[0].startswith("Fila 9:")


@pytest.mark.parametrize("valor", ["desconocido", "inconcluso", "no_aplica"])
def test_reglas_solo_aceptan_valores_concluyentes(valor: str) -> None:
    payload = _parse_json(_ejemplo("ejemplo-caso.json"))
    payload["reglas"][2]["valor"] = valor
    with pytest.raises(CaseAdminError) as exc:
        _validar_reglas(payload)
    assert "reglas.2.valor" in {err["field"] for err in exc.value.errors}

    payload = _parse_json(_ejemplo("ejemplo-caso.json"))
    payload["reglas"][0]["evidencias"][0]["valor"] = valor
    with pytest.raises(CaseAdminError) as exc:
        _validar_reglas(payload)
    assert "reglas.0.evidencias.0.valor" in {err["field"] for err in exc.value.errors}


def test_fila_real_aunque_un_valor_tenga_saltos_de_linea() -> None:
    contenido = 'ruta,valor\ncase.motivo_consulta,"linea uno\nlinea dos"\ncase.id,a\ncase.id,b\n'
    with pytest.raises(CaseAdminError) as exc:
        _parse_csv(contenido)
    assert exc.value.errors[0]["message"].startswith("Fila 5:")


def test_json_demasiado_anidado_no_rompe_el_servidor() -> None:
    with pytest.raises(CaseAdminError) as exc:
        _parse_json("[" * 100_000)
    assert exc.value.status_code == 422


@pytest.mark.parametrize(
    ("original", "reemplazo", "campo"),
    [
        ("candidates[1].id,conjuntivitis_alergica", "candidates[1].id,Conjuntivitis Alergica", "candidates.1.id"),
        ("evidences[2].resultado,negativo", "evidences[2].resultado,dudoso", "evidences.2.resultado"),
        ("evidences[1].id,ev_secrecion_acuosa", "evidences[1].id,ev_ojo_rojo", "evidences"),
    ],
)
def test_errores_de_dominio_en_csv_salen_con_su_fila(original: str, reemplazo: str, campo: str) -> None:
    contenido = _ejemplo("ejemplo-caso.csv")
    assert original in contenido
    with pytest.raises(CaseAdminError) as exc:
        import_case(None, CaseImportRequest(formato="csv", contenido=contenido.replace(original, reemplazo)))  # type: ignore[arg-type]
    errores = [err for err in exc.value.errors if err["field"].startswith(campo)]
    assert errores and all(err["message"].startswith("Fila ") for err in errores)


def test_texto_literal_entre_comillas_json() -> None:
    payload, _ = _parse_csv('ruta,valor\ncase.titulo,"""true"""\ncase.motivo_consulta,true\n')
    assert payload["case"]["titulo"] == "true"
    assert payload["case"]["motivo_consulta"] is True
