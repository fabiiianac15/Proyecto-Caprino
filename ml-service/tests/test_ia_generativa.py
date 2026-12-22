"""PU-IA-04: el validador que marca las cifras que la IA generativa no puede sustentar."""
import pytest

from evaluador import Contexto, evaluar
from ia_generativa import _validar_ranking, validar_evaluacion


@pytest.fixture
def informe(rebano, modelo_previo):
    r = evaluar(Contexto(rebano, modelo_previo), 5, 4)
    r["scoreGlobal"] = 63
    return r


def test_acepta_cifras_del_informe(informe):
    assert validar_evaluacion("El cruce obtuvo 63/100 y la cría tendría 12.5 % de consanguinidad.", informe)


def test_marca_una_cifra_inventada(informe):
    assert not validar_evaluacion("La probabilidad de mellizos es del 47 %.", informe)


def test_marca_un_puntaje_inventado(informe):
    assert not validar_evaluacion("El cruce obtuvo 83/100.", informe)


def test_no_confunde_el_codigo_de_la_chapeta(informe):
    assert validar_evaluacion("El macho GT-914 y la hembra T-004 son medios hermanos.", informe)


def test_acepta_la_coma_decimal_del_espanol(informe):
    assert validar_evaluacion("La cría tendría 12,5 % de consanguinidad.", informe)


def test_acepta_separador_de_miles(informe):
    informe["dimensiones"][4]["evidencia"].append("Células somáticas medias de la hembra: 350,000/ml.")
    assert validar_evaluacion("Las células somáticas son 350,000 en promedio.", informe)


def test_marca_un_decimal_inventado(informe):
    assert not validar_evaluacion("Una hija daría 7.9 litros al día.", informe)


def test_acepta_el_redondeo(informe):
    informe["dimensiones"][0]["evidencia"].append("Promedio 2.43 L/día.")
    assert validar_evaluacion("Produce unos 2,4 litros.", informe)


RANKING = [{"score": 71, "probParto": 0.804, "coi": 0.0625, "lecheHija": 2.35, "camada": 1.6}]


@pytest.mark.parametrize("texto,valido", [
    ("Tiene 71/100, 80 % de parto exitoso y 6,25 % de consanguinidad.", True),
    ("Su hija daría 2.35 L/día.", True),
    ("Tiene 83/100.", False), ("La consanguinidad es de 3,1 %.", False)])
def test_validador_del_ranking(texto, valido):
    assert _validar_ranking(texto, RANKING) is valido
