"""PU-IA-03: reglas de decisión del evaluador de cruces (RN-006, RN-018) y ranking."""
import pytest

from conftest import animal, servicio
from evaluador import PESOS, Contexto, evaluar, ranking
from rebano import Rebano


@pytest.fixture
def ctx(snap, modelo_previo):
    return Contexto(Rebano(snap), modelo_previo)


def test_los_pesos_suman_uno():
    assert sum(PESOS.values()) == pytest.approx(1.0)


@pytest.mark.parametrize("macho,hembra,f", [(3, 4, 0.25), (1, 4, 0.25), (3, 2, 0.25)], ids=["hermanos", "padre-hija", "madre-hijo"])
def test_f_25_siempre_no_recomendado(ctx, macho, hembra, f):
    r = evaluar(ctx, macho, hembra)
    assert r["consanguinidad"]["f"] == f
    assert r["clasificacion"] == "No recomendado"
    assert any(a["tipo"] == "parentesco" and a["nivel"] == "alto" for a in r["alertas"])


def test_medios_hermanos_nunca_recomendado(ctx):
    r = evaluar(ctx, 5, 4)
    assert r["consanguinidad"]["f"] == 0.125
    assert r["clasificacion"] != "Recomendado"
    assert any(a["tipo"] == "parentesco" for a in r["alertas"])


def test_cruce_sin_parentesco_completo(ctx):
    r = evaluar(ctx, 8, 9)
    assert r["consanguinidad"]["f"] == 0
    assert 0 <= r["scoreGlobal"] <= 100
    assert {d["id"] for d in r["dimensiones"]} == set(PESOS)
    assert all(0 <= d["score"] <= 100 and d["evidencia"] for d in r["dimensiones"])


@pytest.mark.parametrize("sexo,nac,alerta", [("hembra", "2026-07-01", "La hembra"), ("macho", "2026-06-01", "El macho")])
def test_animal_muy_joven_genera_alerta(snap, modelo_previo, sexo, nac, alerta):
    snap["animales"].append(animal(30, sexo, nac=nac))
    r = evaluar(Contexto(Rebano(snap), modelo_previo), *((8, 30) if sexo == "hembra" else (30, 9)))
    assert any(a["tipo"] == "edad" and a["texto"].startswith(alerta) for a in r["alertas"])


def test_prenada_no_esta_disponible(snap, modelo_previo):
    snap["servicios"].append(servicio(9, 8, "2026-10-01"))
    c = Contexto(Rebano(snap), modelo_previo)
    assert any(a["tipo"] == "disponibilidad" for a in evaluar(c, 8, 9)["alertas"])
    assert 9 not in [x["candidato"]["id"] for x in ranking(c, 8, solo_disponibles=True)["ranking"]]


def test_sin_datos_no_se_recomienda(modelo_previo):
    """Dos animales sin ningún dato: el sistema debe decir que no sabe, no inventar una recomendación."""
    s = {"fecha_referencia": "2026-12-01", "animales": [animal(1, "macho", nac=None, raza=None, aptitud=None),
                                                        animal(2, "hembra", nac=None, raza=None, aptitud=None)]}
    r = evaluar(Contexto(Rebano(s), modelo_previo), 1, 2)
    assert (r["clasificacion"], r["confianzaGlobal"]) == ("Datos insuficientes", "baja")


def test_ranking_ordenado_y_solo_activos_del_sexo_opuesto(snap, modelo_previo):
    snap["animales"].append(animal(40, "hembra", estado="vendido"))
    c = Contexto(Rebano(snap), modelo_previo)
    filas = ranking(c, 3)["ranking"]
    assert [f["score"] for f in filas] == sorted((f["score"] for f in filas), reverse=True)
    assert {f["candidato"]["id"] for f in filas} == {2, 4, 6, 9}


def test_ranking_respeta_consanguinidad_maxima(ctx):
    assert all(f["coi"] <= 0.0625 for f in ranking(ctx, 3, max_consanguinidad=0.0625)["ranking"])


def test_ranking_y_evaluacion_individual_coinciden(ctx):
    for fila in ranking(ctx, 8)["ranking"]:
        r = evaluar(ctx, 8, fila["candidato"]["id"])
        assert (r["scoreGlobal"], r["clasificacion"]) == (fila["score"], fila["clasificacion"])
