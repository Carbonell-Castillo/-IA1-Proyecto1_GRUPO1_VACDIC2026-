"""Pruebas de API, seed idempotente, concurrencia y adaptación Prolog del catálogo farmacéutico (#27)."""

from concurrent.futures import ThreadPoolExecutor
from copy import deepcopy
from pathlib import Path
from secrets import token_urlsafe

from fastapi.testclient import TestClient

from app import main
from app.config import settings
from app.db import SessionLocal
from app.models import Medication
from app.services.medication_loader import load_medications_file, seed_default_medications
from app.services.prolog_engine import prolog_engine

ADMIN_TEST_TOKEN = token_urlsafe(32)
MED_CATALOG_PATH = Path(settings.medication_seed_path)


def _auth_headers(token: str = ADMIN_TEST_TOKEN) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def _cleanup_meds(med_ids: list[str]) -> None:
    with SessionLocal() as db:
        for mid in med_ids:
            med_obj = db.get(Medication, mid)
            if med_obj is not None:
                db.delete(med_obj)
        db.commit()
        prolog_engine.sync_facts_from_db(db)


def _sample_medication_payload(med_id: str = "med_admin_prueba_01") -> dict:
    return {
        "id": med_id,
        "nombre_comercial_o_generico": "Fármaco de prueba 250 mg",
        "principio_activo": "principio_prueba",
        "clase_farmacologica": "analgesico_prueba",
        "grupos_alergia": ["principio_prueba", "grupo_cruzado_prueba"],
        "presentacion": "Tableta oral 250 mg",
        "via": "oral",
        "indicaciones": ["dengue", "influenza"],
        "contraindicaciones": ["alergia_principio_prueba"],
        "interacciones": ["warfarina"],
        "edad_min_anios": 0,
        "edad_max_anios": None,
        "seguro_embarazo": "precaucion",
        "dosis_referencia": {
            "valor": 0,
            "unidad": "mg",
            "poblacion": "general",
            "frecuencia_horas": 8,
            "max_diario": None,
            "max_diario_unidad": "no_aplica",
            "estado_verificacion": "verificado",
            "nota_posologia": "Posología de prueba conservando 0 y null.",
        },
        "fuente_dailymed": {
            "url": "https://dailymed.nlm.nih.gov/dailymed/drugInfo.cfm?setid=test-setid",
            "setid": "test-setid",
            "producto_etiqueta": "Prueba 250 mg",
            "seccion": "DOSAGE AND ADMINISTRATION",
            "fecha_consulta": "2026-12-10",
        },
        "activo": True,
    }


def test_medication_seed_loads_21_and_preserves_admin_edits(monkeypatch) -> None:
    """El seed carga los 21 medicamentos verificados y jamás sobrescribe ediciones previas."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)

    try:
        with TestClient(main.app) as client:
            list_resp = client.get("/admin/medications", headers=_auth_headers())
            assert list_resp.status_code == 200
            body = list_resp.json()
            assert body["total"] >= 21

            seeded_ids = {item["id"] for item in body["items"]}
            assert "med_acetaminofen_500_tab" in seeded_ids
            assert "med_paromomicina_250_cap" in seeded_ids

            loaded_prolog_ids = {
                item["id"] for item in prolog_engine.list_loaded_medications()
            }
            assert "med_acetaminofen_500_tab" in loaded_prolog_ids

            # Editar un medicamento sembrado y re-ejecutar seed_default_medications -> no debe pisarlo
            detail = client.get(
                "/admin/medications/med_acetaminofen_500_tab",
                headers=_auth_headers(),
            ).json()
            edited = deepcopy(detail)
            edited.pop("prolog_facts", None)
            edited["nombre_comercial_o_generico"] = (
                "Acetaminofen 500 mg (edición administrativa conservada)"
            )
            put_resp = client.put(
                "/admin/medications/med_acetaminofen_500_tab",
                headers=_auth_headers(),
                json=edited,
            )
            assert put_resp.status_code == 200

        with SessionLocal() as db:
            inserted_on_rerun = seed_default_medications(db)
            assert inserted_on_rerun == []
            preserved = db.get(Medication, "med_acetaminofen_500_tab")
            assert preserved is not None
            assert (
                preserved.nombre_comercial_o_generico
                == "Acetaminofen 500 mg (edición administrativa conservada)"
            )
    finally:
        with SessionLocal() as db:
            load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
            prolog_engine.sync_facts_from_db(db)


def test_admin_medications_requires_valid_bearer_token(monkeypatch) -> None:
    """Todos los endpoints /admin/medications* exigen Bearer válido o 503 si falta configurar."""
    with monkeypatch.context() as m:
        m.setattr(settings, "admin_api_token", "")
        with TestClient(main.app) as client:
            resp = client.get("/admin/medications")
            assert resp.status_code == 503

    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    with TestClient(main.app) as client:
        for method, path in (
            ("get", "/admin/medications"),
            ("get", "/admin/medications/med_acetaminofen_500_tab"),
            ("post", "/admin/medications"),
            ("put", "/admin/medications/med_acetaminofen_500_tab"),
        ):
            unauth = getattr(client, method)(path)
            assert unauth.status_code == 401
            wrong = getattr(client, method)(
                path, headers={"Authorization": "Bearer wrong-token"}
            )
            assert wrong.status_code == 401

        missing = client.get(
            "/admin/medications/med_inexistente_99", headers=_auth_headers()
        )
        assert missing.status_code == 404


def test_admin_create_and_edit_medication_preserves_zero_null_and_prolog_facts(
    monkeypatch,
) -> None:
    """POST 201 y PUT 200 preservan 0 y null exactos y generan prolog_facts según contrato."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    med_id = "med_admin_ceronulo_01"

    try:
        with TestClient(main.app) as client:
            created_resp = client.post(
                "/admin/medications",
                headers=_auth_headers(),
                json=_sample_medication_payload(med_id),
            )
            assert created_resp.status_code == 201, created_resp.text
            created = created_resp.json()
            assert created["id"] == med_id
            assert float(created["edad_min_anios"]) == 0.0
            assert created["edad_max_anios"] is None
            assert created["dosis_referencia"]["valor"] == 0
            assert created["dosis_referencia"]["max_diario"] is None

            facts = created["prolog_facts"]
            assert any(
                f"db_medicamento({med_id}, " in line and ", oral, true)." in line
                for line in facts
            )
            assert f"db_medicamento_indicacion({med_id}, dengue)." in facts
            assert (
                f"db_medicamento_limites({med_id}, 0, no_aplica, precaucion)."
                in facts
            )
            assert (
                f"db_medicamento_dosis({med_id}, 0, mg, general, 8, no_aplica, no_aplica, verificado)."
                in facts
            )

            # Editar únicamente el nombre comercial y validar que 0 y None siguen intactos
            edit_payload = deepcopy(created)
            edit_payload.pop("prolog_facts", None)
            edit_payload["nombre_comercial_o_generico"] = (
                "Fármaco de prueba 250 mg editado"
            )
            put_resp = client.put(
                f"/admin/medications/{med_id}",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert put_resp.status_code == 200, put_resp.text
            updated = put_resp.json()
            assert (
                updated["nombre_comercial_o_generico"]
                == "Fármaco de prueba 250 mg editado"
            )
            assert float(updated["edad_min_anios"]) == 0.0
            assert updated["edad_max_anios"] is None
            assert updated["dosis_referencia"]["valor"] == 0
            assert updated["dosis_referencia"]["max_diario"] is None

            loaded_meds = {
                item["id"]: item for item in prolog_engine.list_loaded_medications()
            }
            assert med_id in loaded_meds
            assert (
                loaded_meds[med_id]["nombre_comercial_o_generico"]
                == "Fármaco de prueba 250 mg editado"
            )
            assert loaded_meds[med_id]["edad_min_anios"] == 0.0
            assert loaded_meds[med_id]["edad_max_anios"] is None
    finally:
        _cleanup_meds([med_id])


def test_admin_medication_validation_422_and_immutable_id(monkeypatch) -> None:
    """Errores de validación 422 reportan field exacto y hacen rollback limpio."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    bad_id = "med_admin_invalido_01"
    valid_id = "med_admin_valido_02"

    try:
        with TestClient(main.app) as client:
            bad_payload = _sample_medication_payload(bad_id)
            bad_payload["id"] = "Med Invalido"
            bad_payload["principio_activo"] = "Principio Con Mayus"
            bad_payload["indicaciones"] = []

            resp = client.post(
                "/admin/medications", headers=_auth_headers(), json=bad_payload
            )
            assert resp.status_code == 422
            fields = {item["field"] for item in resp.json()["errors"]}
            assert "id" in fields
            assert "principio_activo" in fields
            assert "indicaciones" in fields

            range_payload = _sample_medication_payload(bad_id)
            range_payload["edad_min_anios"] = 20
            range_payload["edad_max_anios"] = 10
            range_resp = client.post(
                "/admin/medications", headers=_auth_headers(), json=range_payload
            )
            assert range_resp.status_code == 422
            assert any(
                item["field"] == "edad_max_anios"
                for item in range_resp.json()["errors"]
            )

            with SessionLocal() as db:
                assert db.get(Medication, bad_id) is None

            ok_resp = client.post(
                "/admin/medications",
                headers=_auth_headers(),
                json=_sample_medication_payload(valid_id),
            )
            assert ok_resp.status_code == 201
            saved = ok_resp.json()
            saved.pop("prolog_facts", None)
            saved["id"] = "med_renombrado_prohibido"
            saved["nombre_comercial_o_generico"] = "No debe guardarse"

            rename_resp = client.put(
                f"/admin/medications/{valid_id}",
                headers=_auth_headers(),
                json=saved,
            )
            assert rename_resp.status_code == 422
            assert any(
                item["field"] == "id" for item in rename_resp.json()["errors"]
            )
            with SessionLocal() as db:
                row = db.get(Medication, valid_id)
                assert row is not None
                assert row.nombre_comercial_o_generico == "Fármaco de prueba 250 mg"
    finally:
        _cleanup_meds([bad_id, valid_id])


def test_admin_medication_conflicts_and_parallel_saves_in_prolog(monkeypatch) -> None:
    """Duplicado concurrente -> [201, 409]; dos guardados distintos en paralelo quedan en Prolog."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    dup_id = "med_admin_dup_01"
    med_a = "med_admin_paralelo_a"
    med_b = "med_admin_paralelo_b"

    try:
        with TestClient(main.app) as client:
            dup_payload = _sample_medication_payload(dup_id)

            def _post_same() -> int:
                return client.post(
                    "/admin/medications",
                    headers=_auth_headers(),
                    json=deepcopy(dup_payload),
                ).status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                dup_statuses = sorted(list(pool.map(lambda _: _post_same(), range(2))))
            assert dup_statuses == [201, 409]

            # Guardado paralelo de dos medicamentos distintos
            payload_a = _sample_medication_payload(med_a)
            payload_a["nombre_comercial_o_generico"] = "Paralelo A"
            payload_b = _sample_medication_payload(med_b)
            payload_b["nombre_comercial_o_generico"] = "Paralelo B"

            def _create(p: dict) -> tuple[int, dict]:
                r = client.post(
                    "/admin/medications", headers=_auth_headers(), json=p
                )
                return r.status_code, r.json()

            with ThreadPoolExecutor(max_workers=2) as pool:
                res = list(pool.map(_create, [payload_a, payload_b]))
            assert [st for st, _ in res] == [201, 201]

            edit_a = deepcopy(res[0][1])
            edit_a.pop("prolog_facts", None)
            edit_a["nombre_comercial_o_generico"] = "Paralelo A Editado"
            edit_b = deepcopy(res[1][1])
            edit_b.pop("prolog_facts", None)
            edit_b["nombre_comercial_o_generico"] = "Paralelo B Editado"

            def _update(args: tuple[str, dict]) -> int:
                mid, body = args
                return client.put(
                    f"/admin/medications/{mid}",
                    headers=_auth_headers(),
                    json=body,
                ).status_code

            with ThreadPoolExecutor(max_workers=2) as pool:
                up_statuses = list(
                    pool.map(_update, [(med_a, edit_a), (med_b, edit_b)])
                )
            assert up_statuses == [200, 200]

            loaded = {
                item["id"]: item["nombre_comercial_o_generico"]
                for item in prolog_engine.list_loaded_medications()
            }
            assert loaded.get(med_a) == "Paralelo A Editado"
            assert loaded.get(med_b) == "Paralelo B Editado"
    finally:
        _cleanup_meds([dup_id, med_a, med_b])


def test_admin_medication_prolog_sync_failure_rolls_back_and_allows_retry(
    monkeypatch,
) -> None:
    """Ante fallo de recarga Prolog en POST y PUT devuelve 503 con compensación y reintento limpio."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    med_id = "med_admin_sync_retry_01"

    try:
        payload = _sample_medication_payload(med_id)
        with TestClient(main.app) as client:
            with monkeypatch.context() as m:
                def _fail_sync(*_args, **_kwargs):
                    raise RuntimeError("fallo simulado prolog")

                m.setattr(prolog_engine, "sync_facts_from_db", _fail_sync)
                fail_post = client.post(
                    "/admin/medications", headers=_auth_headers(), json=payload
                )

            assert fail_post.status_code == 503
            assert fail_post.json()["code"] == "prolog_sync_failed"
            assert fail_post.json()["retryable"] is True
            assert (
                client.get(
                    f"/admin/medications/{med_id}", headers=_auth_headers()
                ).status_code
                == 404
            )

            retry_post = client.post(
                "/admin/medications", headers=_auth_headers(), json=payload
            )
            assert retry_post.status_code == 201
            saved = retry_post.json()
            saved.pop("prolog_facts", None)

            edit_payload = deepcopy(saved)
            edit_payload["nombre_comercial_o_generico"] = "Editado tras recuperar Prolog"
            with monkeypatch.context() as m:
                def _fail_put(*_args, **_kwargs):
                    raise RuntimeError("fallo simulado prolog put")

                m.setattr(prolog_engine, "sync_facts_from_db", _fail_put)
                fail_put = client.put(
                    f"/admin/medications/{med_id}",
                    headers=_auth_headers(),
                    json=edit_payload,
                )

            assert fail_put.status_code == 503
            assert fail_put.json()["code"] == "prolog_sync_failed"
            with SessionLocal() as db:
                row = db.get(Medication, med_id)
                assert row is not None
                assert row.nombre_comercial_o_generico == "Fármaco de prueba 250 mg"

            retry_put = client.put(
                f"/admin/medications/{med_id}",
                headers=_auth_headers(),
                json=edit_payload,
            )
            assert retry_put.status_code == 200
            assert (
                retry_put.json()["nombre_comercial_o_generico"]
                == "Editado tras recuperar Prolog"
            )
    finally:
        _cleanup_meds([med_id])


def test_all_21_seeded_medications_prolog_parity(monkeypatch) -> None:
    """Los 21 medicamentos sembrados generan hechos db_medicamento* equivalentes a catalogo_farmacia.pl."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)

    with TestClient(main.app) as client:
        list_resp = client.get("/admin/medications", headers=_auth_headers())
        assert list_resp.status_code == 200
        assert list_resp.json()["total"] == 21

        for summary in list_resp.json()["items"]:
            mid = summary["id"]
            detail = client.get(
                f"/admin/medications/{mid}", headers=_auth_headers()
            ).json()
            facts = detail["prolog_facts"]
            assert any(line.startswith(f"db_medicamento({mid}, ") for line in facts)
            assert any(line.startswith(f"db_medicamento_limites({mid}, ") for line in facts)
            assert any(line.startswith(f"db_medicamento_dosis({mid}, ") for line in facts)
            assert any(line.startswith(f"db_medicamento_fuente({mid}, ") for line in facts)

        with prolog_engine._lock:
            for summary in list_resp.json()["items"]:
                mid = summary["id"]
                s_cat = list(
                    prolog_engine._prolog.query(
                        f"catalogo_farmacia:medicamento_catalogo({mid}, N, PA, Cl, Pr, V, A)"
                    )
                )[0]
                g_cat = list(
                    prolog_engine._prolog.query(
                        f"db_medicamento({mid}, N, PA, Cl, Pr, V, A)"
                    )
                )[0]
                assert g_cat == s_cat

                s_lim = list(
                    prolog_engine._prolog.query(
                        f"catalogo_farmacia:medicamento_limites({mid}, EMin, EMax, Emb)"
                    )
                )[0]
                g_lim = list(
                    prolog_engine._prolog.query(
                        f"db_medicamento_limites({mid}, EMin, EMax, Emb)"
                    )
                )[0]
                assert g_lim == s_lim

                s_dos = list(
                    prolog_engine._prolog.query(
                        f"catalogo_farmacia:medicamento_dosis({mid}, V, U, P, F, MD, MU, EV)"
                    )
                )[0]
                g_dos = list(
                    prolog_engine._prolog.query(
                        f"db_medicamento_dosis({mid}, V, U, P, F, MD, MU, EV)"
                    )
                )[0]
                assert g_dos == s_dos

                s_dp = sorted(
                    list(
                        prolog_engine._prolog.query(
                            f"catalogo_farmacia:medicamento_dosis_peso({mid}, TR, MinP, MaxP, DMin, DMax, U, F)"
                        )
                    ),
                    key=str,
                )
                g_dp = sorted(
                    list(
                        prolog_engine._prolog.query(
                            f"db_medicamento_dosis_peso({mid}, TR, MinP, MaxP, DMin, DMax, U, F)"
                        )
                    ),
                    key=str,
                )
                assert g_dp == s_dp


def test_pediatric_weight_dosing_and_decimals_preserved_on_put(monkeypatch) -> None:
    """Editar un medicamento pediátrico conserva tabla_peso_kg, dosis_por_kg_dia, decimales y null."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)

    try:
        with TestClient(main.app) as client:
            # 1) Suspensión pediátrica con tabla_peso_kg (5 bandas)
            susp = client.get(
                "/admin/medications/med_acetaminofen_160_susp",
                headers=_auth_headers(),
            ).json()
            orig_bands = deepcopy(susp["dosis_referencia"]["tabla_peso_kg"])
            assert len(orig_bands) == 5

            susp_edit = deepcopy(susp)
            susp_edit.pop("prolog_facts", None)
            susp_edit["presentacion"] = "Suspension oral 160 mg/5 mL (frasco)"
            susp_put = client.put(
                "/admin/medications/med_acetaminofen_160_susp",
                headers=_auth_headers(),
                json=susp_edit,
            )
            assert susp_put.status_code == 200
            susp_saved = susp_put.json()
            assert susp_saved["dosis_referencia"]["tabla_peso_kg"] == orig_bands
            assert sum(
                1
                for line in susp_saved["prolog_facts"]
                if line.startswith("db_medicamento_dosis_peso(med_acetaminofen_160_susp, ")
            ) == 5

            # 2) Amoxicilina con decimal edad_min_anios=0.25, edad_max_anios=None y dosis_por_kg_dia
            amox = client.get(
                "/admin/medications/med_amoxicilina_500_cap",
                headers=_auth_headers(),
            ).json()
            amox_edit = deepcopy(amox)
            amox_edit.pop("prolog_facts", None)
            amox_edit["presentacion"] = "Capsula oral 500 mg (blister)"
            amox_put = client.put(
                "/admin/medications/med_amoxicilina_500_cap",
                headers=_auth_headers(),
                json=amox_edit,
            )
            assert amox_put.status_code == 200
            amox_saved = amox_put.json()
            assert float(amox_saved["edad_min_anios"]) == 0.25
            assert amox_saved["edad_max_anios"] is None
            assert (
                amox_saved["dosis_referencia"]["dosis_por_kg_dia"]
                == amox["dosis_referencia"]["dosis_por_kg_dia"]
            )
            assert (
                "db_medicamento_limites(med_amoxicilina_500_cap, 0.25, no_aplica, precaucion)."
                in amox_saved["prolog_facts"]
            )
            assert (
                "db_medicamento_dosis_peso(med_amoxicilina_500_cap, por_kg_dia, no_aplica, 40, 20, 45, 'mg/kg/dia', 12)."
                in amox_saved["prolog_facts"]
            )
    finally:
        with SessionLocal() as db:
            load_medications_file(db, MED_CATALOG_PATH, overwrite_existing=True)
            prolog_engine.sync_facts_from_db(db)


def test_medication_prolog_only_publishes_committed_changes(monkeypatch) -> None:
    """Prolog no publica medicamentos sin confirmar si falla commit() antes de sincronizar."""
    monkeypatch.setattr(settings, "admin_api_token", ADMIN_TEST_TOKEN)
    med_id = "med_admin_commit_fallido_01"

    try:
        from app.services import medication_admin as _med_admin_mod

        payload = _sample_medication_payload(med_id)
        sync_calls_on_commit_fail: list[str] = []
        orig_validate = prolog_engine.validate_facts_from_db

        def _fail_after_validate(db, only_active: bool = True):
            with SessionLocal() as check_db:
                assert check_db.get(Medication, med_id) is None
            assert med_id not in {
                item["id"] for item in prolog_engine.list_loaded_medications()
            }
            orig_validate(db, only_active=only_active)

            def _boom_commit():
                raise RuntimeError("fallo simulado en commit de medicamento")

            db.commit = _boom_commit  # type: ignore[method-assign]
            return 0

        def _record_unexpected_sync(*_args, **_kwargs):
            sync_calls_on_commit_fail.append("called")
            return 0

        with TestClient(main.app):
            with monkeypatch.context() as m:
                m.setattr(
                    prolog_engine, "validate_facts_from_db", _fail_after_validate
                )
                m.setattr(
                    prolog_engine, "sync_facts_from_db", _record_unexpected_sync
                )
                raised = False
                with SessionLocal() as tmp_db:
                    try:
                        _med_admin_mod.create_admin_medication(tmp_db, payload)
                    except RuntimeError:
                        raised = True
                assert raised is True

        assert sync_calls_on_commit_fail == []
        assert med_id not in {
            item["id"] for item in prolog_engine.list_loaded_medications()
        }
        with SessionLocal() as check_db:
            assert check_db.get(Medication, med_id) is None
    finally:
        _cleanup_meds([med_id])

