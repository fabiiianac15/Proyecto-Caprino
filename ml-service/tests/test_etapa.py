"""PU-IA-05: etapa de desarrollo estimada con las medidas de la clasificación lineal."""
import csv
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

import etapa
import evaluador
import main
from rebano import Rebano

CSV = Path(etapa.AQUI) / "datos" / "etapa_2026-12-22.csv"
if not (CSV.exists() and Path(etapa.RUTA_BASE).exists()):
    pytest.skip("Faltan las medidas de la granja, que no se publican en el repositorio", allow_module_level=True)
CHICA = dict(zip(etapa.MEDIDAS, [52, 53, 52, 60, 32, 12.5, 10, 14.6, 8, 46]))
GRANDE = dict(zip(etapa.MEDIDAS, [74, 73, 72, 90, 42, 21, 17.5, 22, 10.5, 61]))


@pytest.fixture(autouse=True)
def modelo_base(monkeypatch, tmp_path):
    """Siempre el modelo del artículo; nunca se toca el guardado de la granja."""
    monkeypatch.setattr(etapa, "RUTA_GRANJA", str(tmp_path / "etapa.json"))
    monkeypatch.setattr(etapa, "_modelo", None)


def lineal(id, medidas, edad=None, fecha="2026-11-24", punt=65.0, ev=9000):
    return {"id": id, "eval": ev + id, "fecha": fecha, "punt_final": punt, "mamario": 30.0, "edad_meses": edad, "medidas": medidas}


def sin_nacimiento(snap, *ids):
    for a in snap["animales"]:
        if a["id"] in ids:
            a["fecha_nac"] = None
    return snap


def dimension(snap, modelo, macho, hembra, cual):
    ev = evaluador.evaluar(evaluador.Contexto(Rebano(snap), modelo), macho, hembra)
    return next(d for d in ev["dimensiones"] if d["id"] == cual), ev


def test_reproduce_la_matriz_del_articulo():
    with open(CSV, encoding="utf-8") as fh:
        filas = [{"animal": f["ID_ANIMAL"], "eval": f["ID_EVALUACION"], "medidas": f,
                  "meses": float(f["EDAD_MESES"]) if f["EDAD_MESES"] else None} for f in csv.DictReader(fh)]
    m = etapa.entrenar(filas, "prueba")["metricas"]
    assert m["matriz"] == [[12, 0, 0], [1, 6, 1], [0, 8, 22]]
    assert (m["exactitud"], m["exactitud_balanceada"], m["f1_macro"], m["ic95"]) == (0.8, 0.828, 0.779, [0.67, 0.888])
    assert m == etapa.estado()["metricas"]


def test_un_animal_del_entrenamiento_se_predice_sin_el():
    ident, previa = next(iter(etapa.modelo()["fuera_de_muestra"].items()))
    medidas = dict(zip(etapa.MEDIDAS, previa["x"]))
    assert list(etapa.predecir(medidas, ident)["probabilidades"].values()) == pytest.approx(previa["p"], abs=1e-3)
    medidas["PER_TOR"] += 5   # si se corrige una medida, ya no vale la predicción guardada
    assert list(etapa.predecir(medidas, ident)["probabilidades"].values()) != pytest.approx(previa["p"], abs=1e-3)


@pytest.mark.parametrize("medidas,esperada", [(CHICA, "Levante"), (GRANDE, "Adulta")])
def test_tamanos_extremos(medidas, esperada):
    p = etapa.predecir(medidas)
    assert p["etapa"] == esperada and sum(p["probabilidades"].values()) == pytest.approx(1, abs=0.01)


@pytest.mark.parametrize("cambio", [{"PER_TOR": None}, {"PER_TOR": 0}, {"PER_TOR": "x"}])
def test_sin_las_diez_medidas_no_inventa(cambio):
    assert etapa.predecir(CHICA | cambio) is None


def test_levante_sin_edad_avisa_y_no_cambia_el_puntaje(snap, modelo_previo):
    antes, _ = dimension(sin_nacimiento(snap, 9), modelo_previo, 8, 9, "aptitud_reproductiva")
    snap["lineal"] = [lineal(9, CHICA)]
    despues, ev = dimension(snap, modelo_previo, 8, 9, "aptitud_reproductiva")
    assert antes["score"] == despues["score"]
    assert [a["nivel"] for a in ev["alertas"] if a["tipo"] == "etapa"] == ["medio"]
    assert ev["etapas"]["hembra"]["etapa"] == "Levante" and ev["etapas"]["hembra"]["revisar"]
    assert ev["etapas"]["macho"] is None


def test_el_aviso_dice_a_que_animal_corresponde(snap, modelo_previo):
    """En el ranking, la falta de edad de la hembra base no se le achaca a cada macho."""
    snap["lineal"] = [lineal(9, CHICA)]
    filas = evaluador.ranking(evaluador.Contexto(Rebano(sin_nacimiento(snap, 9)), modelo_previo), 9)["ranking"]
    assert filas and all(a["animal"] == 9 for f in filas for a in f["alertas"] if a["tipo"] == "etapa")


def test_adulta_sin_edad_no_alarma(snap, modelo_previo):
    snap["lineal"] = [lineal(9, GRANDE)]
    _, ev = dimension(sin_nacimiento(snap, 9), modelo_previo, 8, 9, "aptitud_reproductiva")
    assert not [a for a in ev["alertas"] if a["tipo"] in ("etapa", "edad")]


def test_la_edad_anotada_avanza_con_el_tiempo(snap, modelo_previo):
    """Medida a los 5 meses: sigue siendo muy joven una semana después, pero no medio año más tarde."""
    snap["lineal"] = [lineal(9, CHICA, edad=5)]
    _, ev = dimension(sin_nacimiento(snap, 9), modelo_previo, 8, 9, "aptitud_reproductiva")
    assert [a["nivel"] for a in ev["alertas"] if a["tipo"] == "edad"] == ["alto"]
    snap["fecha_referencia"] = "2027-05-24"
    _, ev = dimension(snap, modelo_previo, 8, 9, "aptitud_reproductiva")
    assert not [a for a in ev["alertas"] if a["tipo"] == "edad"]


def test_la_fecha_de_nacimiento_manda_sobre_la_anotada(snap):
    snap["lineal"] = [lineal(9, GRANDE, edad=5)]
    meses, fuente = Rebano(snap).edad_conocida(9, Rebano(snap).fecha_ref)
    assert fuente == "nacimiento" and meses > 50


@pytest.mark.parametrize("edad,cuenta", [(12, False), (13, True), (36, True)])
def test_la_categoria_de_animales_jovenes_no_entra_al_cruce(snap, modelo_previo, edad, cuenta):
    snap["lineal"] = [lineal(9, GRANDE, edad=edad)]
    d, _ = dimension(sin_nacimiento(snap, 9), modelo_previo, 8, 9, "conformacion")
    assert (d["confianza"] != "sin_datos") == cuenta
    assert any("no se tuvo en cuenta" in e for e in d["evidencia"]) != cuenta


def test_las_hijas_jovenes_tampoco_cuentan(snap):
    snap["animales"] += [{**snap["animales"][3], "id": 20, "padre": 8, "fecha_nac": "2026-07-01"},
                         {**snap["animales"][3], "id": 21, "padre": 8, "fecha_nac": "2023-07-01"}]
    snap["lineal"] = [lineal(20, CHICA, punt=50), lineal(21, GRANDE, punt=80)]
    assert Rebano(snap).lineal_hijas(8) == {"promedio": 80.0, "n": 1}


def test_medida_vieja_de_animal_en_crecimiento(snap):
    snap["lineal"] = [lineal(9, CHICA, fecha="2026-01-10")]
    e = etapa.resumen(Rebano(sin_nacimiento(snap, 9)), 9)
    assert e["vencida"] and e["revisar"] and "Repita las medidas" in e["mensaje"]


def test_api(snap):
    snap["lineal"] = [lineal(9, CHICA)]
    with TestClient(main.app) as api:
        assert api.get("/ml/etapa/modelo").json()["metricas"]["aciertos"] == 40
        assert api.post("/ml/etapa", json={"rebano": snap, "animal": 9}).json()["etapa"]["etapa"] == "Levante"
        assert api.post("/ml/etapa", json={"rebano": snap, "animal": 8}).json() == {"etapa": None}
        assert api.post("/ml/etapa", json={"rebano": snap, "animal": 999}).status_code == 404
        r = api.post("/ml/etapa/entrenar", json={"rebano": snap})
        assert r.status_code == 400 and "al menos 5" in r.json()["detail"]
        assert api.get("/ml/etapa/modelo").json()["origen"] == "articulo"


def test_reentrenar_guarda_y_usa_el_modelo_de_la_granja(snap):
    base = {"Levante": (CHICA, 5), "Transición": ({k: (CHICA[k] + GRANDE[k]) / 2 for k in CHICA}, 12), "Adulta": (GRANDE, 36)}
    snap["animales"], snap["lineal"], i = [], [], 100
    for med, edad in base.values():
        for j in range(6):
            i += 1
            snap["animales"].append({"id": i, "sexo": "hembra", "codigo": f"T{i}", "fecha_nac": None, "estado": "activo"})
            snap["lineal"].append(lineal(i, {k: v + j * 0.2 for k, v in med.items()}, edad=edad))
    with TestClient(main.app) as api:
        r = api.post("/ml/etapa/entrenar", json={"rebano": snap}).json()
    assert r["origen"] == "granja" and r["metricas"]["n"] == 18 and r["metricas"]["aciertos"] == 18
    etapa._modelo = None
    assert etapa.modelo()["origen"] == "granja"
