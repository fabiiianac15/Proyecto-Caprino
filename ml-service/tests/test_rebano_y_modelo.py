"""PU-IA-02: historial a una fecha, ausencia de fuga de información y modelo de predicción de partos."""
import datetime as dt

import numpy as np
import pytest

import modelo as ml
from conftest import HOY, animal, servicio
from data_generator import generar_dataset, prob_exito
from rebano import DESCONOCIDO, FEATURE_NAMES, Rebano, dataset_real, features_cruce, tasa_suavizada, vector

D = dt.date.fromisoformat


def test_resultado_final_distingue_prenada_de_parida():
    s = {"resultado": "exitoso", "fecha_parto": D("2026-06-01")}
    assert Rebano.resultado_final(s, D("2026-05-31")) is None      # ese día aún no paría
    assert Rebano.resultado_final(s, D("2026-06-01")) == 1
    assert Rebano.resultado_final({"resultado": "aborto"}, D(HOY)) == 0
    assert Rebano.resultado_final({"resultado": "mortinato"}, D(HOY)) == 0
    assert Rebano.resultado_final({"resultado": "pendiente"}, D(HOY)) is None


def test_historial_solo_usa_lo_que_se_sabia_ese_dia(snap):
    """Sin fuga de información: agregar hechos posteriores no puede cambiar la descripción del pasado."""
    fecha = D("2024-12-01")
    antes = features_cruce(Rebano(snap), 8, 4, fecha)
    snap["servicios"] += [servicio(4, 8, "2025-02-01", "aborto"), servicio(4, 8, "2025-08-01", parto="2025-12-29", crias=3)]
    snap["salud"] += [{"id": 4, "fecha": "2025-03-01", "tipo": "diagnostico", "diag": "Mastitis"}]
    snap["pesajes"] += [{"id": 4, "fecha": "2025-03-01", "cc": 1.5}]
    snap["famacha"] += [{"id": 4, "fecha": "2025-03-01", "puntuacion": 5}]
    assert features_cruce(Rebano(snap), 8, 4, fecha) == antes


def test_dato_faltante_se_marca_como_desconocido(snap):
    snap["animales"].append(animal(20, "hembra", nac=None))
    f = features_cruce(Rebano(snap), 8, 20, D(HOY))
    for campo in ("edad_hembra_meses", "condicion_corporal_hembra", "famacha_hembra", "dias_desde_ultimo_parto"):
        assert f[campo] == DESCONOCIDO


def test_tasa_suavizada():
    assert tasa_suavizada(0, 0, 0.78) == pytest.approx(0.78)                # sin datos: la del rebaño
    assert 0.5 < tasa_suavizada(0, 1, 0.78) < 0.78                          # un fracaso no la lleva a 0
    assert tasa_suavizada(95, 100, 0.78) == pytest.approx(0.94, abs=0.01)   # con muchos datos manda la propia


@pytest.mark.parametrize("resultado,fecha,disponible", [
    ("exitoso", "2026-10-01", False), ("pendiente", "2026-11-10", False), ("pendiente", "2026-06-01", True), ("aborto", "2026-11-10", True)])
def test_estado_reproductivo(snap, resultado, fecha, disponible):
    snap["servicios"].append(servicio(9, 8, fecha, resultado))
    assert Rebano(snap).estado_reproductivo(9, D(HOY))["disponible"] is disponible


def test_dataset_real_omite_servicios_sin_cerrar_o_sin_macho(snap):
    snap["servicios"] += [servicio(9, None, "2025-09-01", "aborto"), servicio(9, 8, "2026-11-01", "pendiente")]
    X, y, _ = dataset_real(Rebano(snap))
    assert len(X) == len(y) == 2
    assert len(X[0]) == len(FEATURE_NAMES)


# ── Modelo ─────────────────────────────────────────────────────────────────

def test_entrenamiento_reproducible(modelo_previo):
    """Misma semilla, mismas probabilidades: condición para que los resultados se puedan repetir."""
    X, y = generar_dataset(200, seed=7)
    p1 = modelo_previo.predict_proba_exito(X)
    ml.train()
    assert np.allclose(p1, ml.load_or_train().predict_proba_exito(X))


def test_sin_servicios_reales_se_declara_que_no_hay_validacion(modelo_previo):
    m = ml.get_metrics()
    assert (m["n_reales"], m["validacion_real"], m["fuente"]) == (0, None, "conocimiento_previo")


def test_probabilidades_validas_y_caso_bueno_mejor_que_malo(modelo_previo, rebano):
    bueno = features_cruce(rebano, 8, 9, rebano.fecha_ref)
    malo = {**bueno, "coi_cria": 0.25, "edad_hembra_meses": 6, "condicion_corporal_hembra": 1.5, "famacha_hembra": 5, "dias_desde_ultimo_parto": 30}
    p = ml.predecir_lote(modelo_previo, [vector(bueno), vector(malo)])
    assert 0 < p[1] < p[0] < 1
    assert p[0] - p[1] > 0.2


def test_prob_exito_baja_con_la_consanguinidad(rebano):
    f = features_cruce(rebano, 8, 9, rebano.fecha_ref)
    ps = [prob_exito({**f, "coi_cria": c}) for c in (0, 0.0625, 0.125, 0.25)]
    assert ps == sorted(ps, reverse=True)


def test_peso_de_lo_sintetico_baja_con_servicios_reales():
    pesos = [ml.peso_sintetico(n) for n in (0, 30, 150, 300, 1000)]
    assert pesos == sorted(pesos, reverse=True)
    assert (pesos[0], pesos[-1]) == (1.0, ml.PESO_SINTETICO_MIN)


def test_si_los_reales_son_ruido_el_modelo_no_presume(modelo_previo):
    """Resultados al azar: el AUC honesto debe quedar cerca de 0,5 y la predicción acercarse a la tasa de la granja."""
    X, _ = generar_dataset(200, seed=99)
    y = np.random.default_rng(5).integers(0, 2, 200)
    v = ml.train(X, y)["validacion_real"]
    assert 0.35 < v["auc"] < 0.65
    assert v["confianza_modelo"] < 0.5
    ml.train()


def test_explicacion_omite_lo_que_no_se_sabe(modelo_previo, rebano):
    r = ml.predecir(modelo_previo, features_cruce(rebano, 8, 9, rebano.fecha_ref))
    assert all(f["valor"] != "sin dato" for f in r["factores"])
    assert len(r["factores"]) <= 6
