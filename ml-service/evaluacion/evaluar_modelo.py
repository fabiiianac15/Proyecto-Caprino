"""
Evaluación del módulo de IA con datos SIMULADOS (semillas fijas, se puede repetir).

    venv/bin/python evaluacion/evaluar_modelo.py  →  ../documentacion/pruebas/resultados/ia.json

Qué demuestra y qué no:
  E1 mide si el bosque aleatorio aprende las reglas zootécnicas con las que se generaron los
     datos. NO es la precisión en la granja: esa solo sale de servicios reales (≥ 30 cerrados).
  E2 simula una granja cuya fertilidad no es la que el modelo supone y mide cuánto se adapta.
  E3 simula rebaños con valor genético verdadero conocido y mide cuánto lo recupera el BLUP.
"""
import json
import math
import os
import sys

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import brier_score_loss, roc_auc_score
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.dirname(AQUI))

import modelo as ml  # noqa: E402
from data_generator import generar_dataset, prob_exito  # noqa: E402
from genetica import Pedigri, blup_rasgo  # noqa: E402
from rebano import FEATURE_NAMES  # noqa: E402

VACIO = (np.empty((0, len(FEATURE_NAMES))), np.empty(0, dtype=int))


def resumen(v):
    v = np.asarray(v, float)
    return {"media": round(v.mean(), 4), "de": round(v.std(ddof=1), 4),
            "p2.5": round(np.percentile(v, 2.5), 4), "p97.5": round(np.percentile(v, 97.5), 4)}


def verdad(X):
    return np.array([prob_exito(dict(zip(FEATURE_NAMES, x))) for x in X])


def e1(reps=30, n=1000):
    """Modelo entrenado con 2000 casos y probado en 30 conjuntos nuevos de 1000."""
    Xs, ys = generar_dataset(ml.N_SINTETICOS, seed=42)
    rf = ml._ajustar(Xs, ys, *VACIO)
    rl = make_pipeline(StandardScaler(), LogisticRegression(max_iter=2000)).fit(Xs, ys)
    res, P, Y = {}, [], []
    for r in range(reps):
        X, y = generar_dataset(n, seed=1000 + r)
        pred = {"bosque_aleatorio": rf.predict_proba_exito(X), "regresion_logistica": rl.predict_proba(X)[:, 1],
                "tasa_media": np.full(n, ys.mean()), "techo_teorico": verdad(X)}
        P.append(pred["bosque_aleatorio"]); Y.append(y)
        for k, p in pred.items():
            d = res.setdefault(k, {"auc": [], "brier": []})
            d["auc"].append(roc_auc_score(y, p)); d["brier"].append(brier_score_loss(y, p))
    P, Y = np.concatenate(P), np.concatenate(Y)
    cal = []
    for a in np.arange(0.2, 1.0, 0.1):
        m = (P >= a) & (P < a + 0.1)
        if m.sum() >= 50:
            cal.append({"desde": round(float(a), 1), "n": int(m.sum()), "predicha": round(P[m].mean(), 3), "observada": round(Y[m].mean(), 3)})
    return {"conjuntos": reps, "casos_por_conjunto": n, "tasa_exito": round(float(Y.mean()), 3),
            "modelos": {k: {m: resumen(v) for m, v in d.items()} for k, d in res.items()}, "calibracion": cal}


def e2(reps=10):
    """Granja simulada con fertilidad más baja (logit − 1,2) y donde la edad de la hembra pesa más."""
    def granja(n, seed):
        X, _ = generar_dataset(n, seed=seed)
        p = np.clip(verdad(X), 1e-4, 1 - 1e-4)
        z = np.log(p / (1 - p)) - 1.2 - 0.02 * np.maximum(X[:, FEATURE_NAMES.index("edad_hembra_meses")] - 48, 0)
        p = 1 / (1 + np.exp(-z))
        return X, (np.random.default_rng(seed + 1).random(n) < p).astype(int)
    Xs, ys = generar_dataset(ml.N_SINTETICOS, seed=42)
    filas = []
    for n in (0, 30, 60, 100, 200, 300, 600):
        au, br, base = [], [], []
        for r in range(reps):
            Xt, yt = granja(2000, 5000 + r)
            if n:
                Xr, yr = granja(n, 9000 + 100 * r + n)
                _, lam = ml._validar_con_reales(Xs, ys, Xr, yr)
                m = ml._ajustar(Xs, ys, Xr, yr)
                if lam < 1.0:
                    m.tasa_base, m.confianza = float(yr.mean()), lam
                b = yr.mean()
            else:
                m, b = ml._ajustar(Xs, ys, *VACIO), ys.mean()
            p = m.predict_proba_exito(Xt)
            au.append(roc_auc_score(yt, p)); br.append(brier_score_loss(yt, p)); base.append(brier_score_loss(yt, np.full(len(yt), b)))
        filas.append({"servicios_reales": n, "auc": resumen(au), "brier": resumen(br), "brier_tasa_media": resumen(base)})
    return {"repeticiones": reps, "curva": filas}


def e3(reps=30, fundadores=30, generaciones=4, por_gen=40, h2=0.30, t=0.50, sdp=0.60):
    """Rebaños de 190 animales: correlación entre el valor genético verdadero y el estimado."""
    sa, spe, se = (math.sqrt(x) * sdp for x in (h2, t - h2, 1 - t))
    c = {"blup_hembras_con_datos": [], "promedio_propio_hembras": [], "blup_machos_sin_datos": []}
    for r in range(reps):
        rng = np.random.default_rng(300 + r)
        padres = {i: (None, None) for i in range(fundadores)}
        u = {i: rng.normal(0, sa) for i in padres}
        previos = list(padres)
        for _ in range(generaciones):
            machos, hembras = [x for x in previos if x % 2], [x for x in previos if not x % 2]
            nuevos = []
            elegidos = rng.choice(machos, min(4, len(machos)), replace=False)
            for _ in range(por_gen):
                i = len(padres); s, d = int(rng.choice(elegidos)), int(rng.choice(hembras))
                padres[i] = (s, d); nuevos.append(i)
            f = Pedigri(padres)
            for i in nuevos:
                s, d = padres[i]
                fm = (f.consanguinidad(s) + f.consanguinidad(d)) / 2
                u[i] = (u[s] + u[d]) / 2 + rng.normal(0, sa * math.sqrt(0.5 * (1 - fm)))
            previos = nuevos
        regs, prom = [], {}
        for i in padres:
            if i % 2 == 0:
                pe, ys = rng.normal(0, spe), []
                for l in range(1, int(rng.integers(1, 4)) + 1):
                    ef = {1: -0.4, 2: 0.0, 3: 0.15}[l]
                    y = 2.2 + ef + u[i] + pe + rng.normal(0, se)
                    regs.append((i, l, y)); ys.append(y - ef)
                prom[i] = np.mean(ys)
        b = blup_rasgo(Pedigri(padres), regs, "litros")
        corr = lambda ids, est: float(np.corrcoef([u[i] for i in ids], [est(i) for i in ids])[0, 1])
        hs, ms = list(prom), [i for i in padres if i % 2]
        c["blup_hembras_con_datos"].append(corr(hs, lambda i: b.ebv[i]))
        c["promedio_propio_hembras"].append(corr(hs, lambda i: prom[i]))
        c["blup_machos_sin_datos"].append(corr(ms, lambda i: b.ebv[i]))
    return {"rebanos": reps, "animales": fundadores + generaciones * por_gen, "h2": h2, "t": t,
            "correlacion_con_valor_verdadero": {k: resumen(v) for k, v in c.items()},
            "rebanos_donde_blup_supera_al_promedio": int(sum(a > b for a, b in zip(c["blup_hembras_con_datos"], c["promedio_propio_hembras"])))}


if __name__ == "__main__":
    out = {"datos": "SIMULADOS", "modelo": ml.MODEL_VERSION, "E1_recupera_reglas": e1(), "E2_adaptacion": e2(), "E3_blup": e3()}
    destino = os.path.join(AQUI, "../../documentacion/pruebas/resultados/ia.json")
    os.makedirs(os.path.dirname(destino), exist_ok=True)
    with open(destino, "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)
    print(json.dumps(out, indent=1, ensure_ascii=False))
