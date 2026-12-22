"""PI-IA-01: el servicio FastAPI completo (rutas, errores y contrato con el backend)."""
import pytest
from fastapi.testclient import TestClient

import main


@pytest.fixture
def api(modelo_previo):
    with TestClient(main.app) as c:
        yield c


def test_salud(api):
    r = api.get("/ml/health")
    assert r.status_code == 200 and r.json()["model_loaded"]


def test_cruce(api, snap):
    r = api.post("/ml/cruce", json={"rebano": snap, "macho": 8, "hembra": 9})
    assert r.status_code == 200
    assert {"scoreGlobal", "clasificacion", "dimensiones", "predicciones", "consanguinidad", "alertas", "arbolCria"} <= r.json().keys()


@pytest.mark.parametrize("macho,hembra,codigo", [(9, 8, 400), (8, 999, 404), (8, 8, 400)], ids=["sexos al revés", "no existe", "mismo animal"])
def test_cruce_invalido(api, snap, macho, hembra, codigo):
    assert api.post("/ml/cruce", json={"rebano": snap, "macho": macho, "hembra": hembra}).status_code == codigo


def test_cuerpo_incompleto(api):
    assert api.post("/ml/cruce", json={"macho": 1}).status_code == 422


def test_ranking(api, snap):
    r = api.post("/ml/ranking", json={"rebano": snap, "animal": 8, "limite": 2}).json()
    assert len(r["ranking"]) == 2 and r["total"] == 4


def test_ranking_de_animal_inexistente(api, snap):
    assert api.post("/ml/ranking", json={"rebano": snap, "animal": 999}).status_code == 404


def test_analisis_ia_sin_ollama_devuelve_el_informe(api, snap, monkeypatch):
    """Si la IA generativa no responde, la persona recibe el informe del sistema, no un error."""
    monkeypatch.setattr(main.ia, "OLLAMA_URL", "http://127.0.0.1:9")
    ev = api.post("/ml/cruce", json={"rebano": snap, "macho": 8, "hembra": 9}).json()
    r = api.post("/ml/analisis-ia", json={"evaluacion": ev})
    assert r.status_code == 200 and "no está disponible" in r.text and f"{ev['scoreGlobal']}/100" in r.text


def test_entrenar_con_el_historial(api, snap):
    r = api.post("/ml/entrenar", json={"rebano": snap}).json()
    assert r["metricas"]["n_reales"] == 2
