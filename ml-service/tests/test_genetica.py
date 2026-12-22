"""PU-IA-01: parentesco y consanguinidad contra valores teóricos y contra un segundo método."""
import random

import numpy as np
import pytest

from genetica import Pedigri, blup_rasgo, prediccion_cria


def matriz_a(padres):
    """Oráculo independiente: matriz de parentesco aditivo de Henderson (1976), llenada fila a fila.
    F de la cría de (i, j) = A[i, j] / 2. `padres` debe traer a los padres antes que a los hijos."""
    ids = list(padres)
    pos = {a: i for i, a in enumerate(ids)}
    A = np.zeros((len(ids), len(ids)))
    for a in ids:
        i = pos[a]
        s, d = (pos[x] if x is not None else None for x in padres[a])
        for j in range(i):
            A[i, j] = A[j, i] = 0.5 * ((A[j, s] if s is not None else 0) + (A[j, d] if d is not None else 0))
        A[i, i] = 1 + (0.5 * A[s, d] if s is not None and d is not None else 0)
    return A, pos


def pedigri_aleatorio(semilla, fundadores=8, total=60):
    rng = random.Random(semilla)
    padres = {i: (None, None) for i in range(1, fundadores + 1)}
    for i in range(fundadores + 1, total + 1):
        machos = [x for x in padres if x % 2]
        hembras = [x for x in padres if not x % 2]
        padres[i] = (rng.choice(machos) if rng.random() < 0.9 else None,
                     rng.choice(hembras) if rng.random() < 0.9 else None)
    return padres


N = None
CASOS = [
    ("sin parentesco", {1: (N, N), 2: (N, N)}, 1, 2, 0.0),
    ("padre e hija", {1: (N, N), 2: (N, N), 3: (1, 2)}, 1, 3, 0.25),
    ("madre e hijo", {1: (N, N), 2: (N, N), 3: (1, 2)}, 3, 2, 0.25),
    ("hermanos completos", {1: (N, N), 2: (N, N), 3: (1, 2), 4: (1, 2)}, 3, 4, 0.25),
    ("medios hermanos", {1: (N, N), 2: (N, N), 5: (N, N), 3: (1, 2), 4: (1, 5)}, 3, 4, 0.125),
    ("abuelo y nieta", {1: (N, N), 2: (N, N), 3: (1, 2), 4: (N, N), 5: (4, 3)}, 1, 5, 0.125),
    ("tío y sobrina", {1: (N, N), 2: (N, N), 3: (1, 2), 4: (1, 2), 5: (N, N), 6: (5, 4)}, 3, 6, 0.125),
    ("primos hermanos", {1: (N, N), 2: (N, N), 3: (1, 2), 4: (1, 2), 5: (N, N), 6: (N, N), 7: (3, 5), 8: (6, 4)}, 7, 8, 0.0625),
]


@pytest.mark.parametrize("nombre,padres,macho,hembra,esperado", CASOS, ids=[c[0] for c in CASOS])
def test_consanguinidad_valores_teoricos(nombre, padres, macho, hembra, esperado):
    assert Pedigri(padres).kinship(macho, hembra) == pytest.approx(esperado)


@pytest.mark.parametrize("semilla", range(20))
def test_consanguinidad_igual_a_matriz_de_henderson(semilla):
    """20 rebaños simulados de 60 animales: las 1.830 parejas de cada uno deben coincidir."""
    padres = pedigri_aleatorio(semilla)
    ped = Pedigri(padres)
    A, pos = matriz_a(padres)
    for a in padres:
        for b in padres:
            if a <= b:
                assert ped.kinship(a, b) == pytest.approx(A[pos[a], pos[b]] / 2)


@pytest.mark.parametrize("nombre,padres,macho,hembra,esperado", CASOS, ids=[c[0] for c in CASOS])
def test_aportes_de_ancestros_suman_la_consanguinidad(nombre, padres, macho, hembra, esperado):
    aportes = sum(a["aporte"] for a in Pedigri(padres).ancestros_comunes(macho, hembra))
    assert aportes == pytest.approx(esperado)


def test_aportes_cuando_el_padre_tiene_padres_conocidos():
    """Padre × hija, y el padre a su vez tiene padres registrados. Los padres del macho NO son
    otra vía: el camino ya pasa por el propio macho (regla de Wright)."""
    padres = {1: (N, N), 2: (N, N), 3: (1, 2), 4: (N, N), 5: (3, 4)}
    ped = Pedigri(padres)
    assert ped.kinship(3, 5) == pytest.approx(0.25)
    comunes = ped.ancestros_comunes(3, 5)
    assert sum(a["aporte"] for a in comunes) == pytest.approx(0.25)
    assert [a["id"] for a in comunes] == [3]


@pytest.mark.parametrize("semilla", range(10))
def test_aportes_suman_f_en_pedigries_aleatorios(semilla):
    padres = pedigri_aleatorio(semilla, total=30)
    ped = Pedigri(padres)
    for m in [x for x in padres if x % 2]:
        for h in [x for x in padres if not x % 2]:
            suma = sum(a["aporte"] for a in ped.ancestros_comunes(m, h, max_gen=30))
            assert suma == pytest.approx(ped.kinship(m, h)), f"macho {m}, hembra {h}"


def test_ciclo_en_el_pedigri_no_bloquea():
    ped = Pedigri({1: (3, N), 2: (N, N), 3: (1, 2)})   # 1 es padre e hijo de 3: dato mal cargado
    assert 0 <= ped.kinship(1, 3) <= 1


def test_padre_que_no_esta_en_el_rebano_se_toma_como_fundador():
    ped = Pedigri({3: (99, N), 4: (99, N)})
    assert ped.kinship(3, 4) == pytest.approx(0.125)


def test_completitud_del_pedigri():
    ped = Pedigri({1: (N, N), 2: (N, N), 3: (1, 2)})
    assert ped.completitud(3, 1) == 1.0
    assert ped.completitud(3, 3) == pytest.approx(2 / 14)
    assert ped.generaciones_conocidas(3) == 1


# ── BLUP ───────────────────────────────────────────────────────────────────

def test_blup_contra_solucion_directa_gls():
    """Las ecuaciones de Henderson deben dar lo mismo que BLUP = G Z' V⁻¹ (y − Xb) resuelto sin atajos."""
    padres = {1: (N, N), 2: (N, N), 3: (1, 2), 4: (1, 2), 5: (3, 2), 6: (N, 4)}
    regs = [(2, 2, 3.0), (3, 1, 2.0), (4, 1, 2.6), (4, 2, 3.1), (5, 1, 1.7), (6, 2, 2.9)]
    r = blup_rasgo(Pedigri(padres), regs, "litros")
    A, pos = matriz_a(padres)
    Z = np.zeros((len(regs), len(padres)))
    for i, (a, _, _) in enumerate(regs):
        Z[i, pos[a]] = 1
    X = np.array([[l == 1, l == 2] for _, l, _ in regs], float)
    y = np.array([v for *_, v in regs])
    V = Z @ A @ Z.T * r.sigma_a2 + Z @ Z.T * r.sigma_pe2 + np.eye(len(regs)) * r.sigma_e2
    Vi = np.linalg.inv(V)
    b = np.linalg.solve(X.T @ Vi @ X, X.T @ Vi @ y)
    u = A @ Z.T @ Vi @ (y - X @ b) * r.sigma_a2
    for a in padres:
        assert r.de(a)[0] == pytest.approx(u[pos[a]], abs=1e-8)
        assert 0 <= r.de(a)[1] <= 0.99


def test_blup_sin_registros_da_cero():
    assert blup_rasgo(Pedigri({1: (N, N)}), [], "litros").de(1) == (0.0, 0.0)


def test_la_consanguinidad_resta_leche_esperada():
    ped = Pedigri({1: (N, N), 2: (N, N)})
    b = blup_rasgo(ped, [(2, 2, 3.0)], "litros")
    sin, con = prediccion_cria(b, 1, 2, 0.0, ped), prediccion_cria(b, 1, 2, 0.25, ped)
    assert con["esperado"] < sin["esperado"]
    assert sin["intervalo80"][0] < sin["esperado"] < sin["intervalo80"][1]
