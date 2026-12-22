"""Etapa de desarrollo de la cabra estimada con las medidas de la clasificación lineal.

Sirve cuando falta la fecha de nacimiento: Genealogía no puede revisar la edad
reproductiva, pero la cabra ya fue medida. Es una regresión logística sobre diez
medidas en cm, validada dejando fuera un animal por vuelta. Es experimental:
advierte y pide confirmar la edad; nunca autoriza una monta ni escribe una fecha.

El modelo se guarda como JSON (coeficientes), así no depende de la versión de
scikit-learn. `modelo_etapa.json` trae el entrenado con los datos del artículo;
al reentrenar desde la web se guarda otro en modelo_guardado/etapa.json.
"""
from __future__ import annotations

import datetime as dt
import json
import os
import warnings

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
RUTA_BASE = os.path.join(AQUI, "modelo_etapa.json")
RUTA_GRANJA = os.path.join(AQUI, "modelo_guardado", "etapa.json")

MEDIDAS = ["ALZ_CRUZ", "ALZ_GRUPA", "LONG_CORP", "PER_TOR", "PROF_PECHO", "ANCH_PECHO",
           "ANCH_GRUPA", "LONG_GRUPA", "PER_CANA", "ALT_ISQUION"]
CLASES = ["Levante", "Transición", "Adulta"]
MESES_JOVEN = 12          # hasta aquí la categoría lineal no es comparable: la referencia es de adultas
PROB_MINIMA = 0.70        # por debajo se pide revisar (umbral provisional, falta fijarlo con más datos)
DIAS_VIGENCIA = 180       # las medidas de un animal que crece dejan de servir
MIN_POR_CLASE = 5

_modelo: dict | None = None


def etapa_por_edad(meses: float | None) -> str | None:
    """Clases del artículo. En los datos no hay animales de 9 a 11 ni de 13 a 23
    meses; al reentrenar, esos límites reparten los que aparezcan."""
    if meses is None:
        return None
    return "Levante" if meses < 9 else "Transición" if meses < 24 else "Adulta"


def vector(medidas: dict | None) -> list[float] | None:
    """Las diez medidas en orden, o None si falta alguna: no se inventan valores."""
    try:
        v = [float(medidas[m]) for m in MEDIDAS]
    except (KeyError, TypeError, ValueError):
        return None
    return v if all(np.isfinite(v)) and min(v) > 0 else None


# ---------------------------------------------------------------------------
# Entrenamiento y validación
# ---------------------------------------------------------------------------

def _ajustar(X: np.ndarray, y: np.ndarray) -> dict:
    from sklearn.linear_model import LogisticRegression
    media, escala = X.mean(axis=0), X.std(axis=0)
    escala[escala == 0] = 1.0
    with warnings.catch_warnings():
        warnings.simplefilter("ignore")
        lr = LogisticRegression(C=0.5, class_weight="balanced", max_iter=2000).fit((X - media) / escala, y)
    orden = [list(lr.classes_).index(c) for c in CLASES]
    return {"media": media.tolist(), "escala": escala.tolist(),
            "coef": lr.coef_[orden].tolist(), "intercepto": lr.intercept_[orden].tolist()}


def _probabilidades(par: dict, x: list[float]) -> np.ndarray:
    z = (np.array(x) - par["media"]) / par["escala"]
    s = np.array(par["coef"]) @ z + par["intercepto"]
    e = np.exp(s - s.max())
    return e / e.sum()


def _wilson(k: int, n: int, z: float = 1.96) -> list[float]:
    p, d = k / n, 1 + z * z / n
    c, h = (p + z * z / 2 / n) / d, z * ((p * (1 - p) / n + z * z / 4 / n / n) ** 0.5) / d
    return [round(max(0.0, c - h), 3), round(min(1.0, c + h), 3)]


def metricas(real: list[str], predicha: list[str]) -> dict:
    m = [[sum(r == a and p == b for r, p in zip(real, predicha)) for b in CLASES] for a in CLASES]
    n, aciertos = len(real), sum(m[i][i] for i in range(len(CLASES)))
    por_clase, f1 = {}, []
    for i, c in enumerate(CLASES):
        fila, col = sum(m[i]), sum(f[i] for f in m)
        prec, sens = m[i][i] / col if col else 0.0, m[i][i] / fila if fila else 0.0
        f1.append(2 * prec * sens / (prec + sens) if prec + sens else 0.0)
        por_clase[c] = {"precision": round(prec, 3), "sensibilidad": round(sens, 3), "f1": round(f1[-1], 3), "n": fila}
    return {"clases": CLASES, "matriz": m, "n": n, "aciertos": aciertos,
            "exactitud": round(aciertos / n, 3), "ic95": _wilson(aciertos, n),
            "exactitud_balanceada": round(sum(v["sensibilidad"] for v in por_clase.values()) / len(CLASES), 3),
            "f1_macro": round(sum(f1) / len(CLASES), 3), "por_clase": por_clase}


def entrenar(filas: list[dict], origen: str) -> dict:
    """filas: {animal, eval, medidas, meses}. Valida sacando de a un animal con
    todas sus evaluaciones; lanza ValueError si no alcanza para las tres etapas."""
    datos = [(f["animal"], f.get("eval"), x, etapa_por_edad(f["meses"])) for f in filas
             if f.get("meses") is not None and (x := vector(f["medidas"]))]
    for c in CLASES:
        n = len({a for a, _, _, y in datos if y == c})
        if n < MIN_POR_CLASE:
            raise ValueError(f"Hacen falta al menos {MIN_POR_CLASE} animales medidos y con edad en la etapa {c}; hay {n}.")
    animales = np.array([d[0] for d in datos])
    X, y = np.array([d[2] for d in datos], dtype=float), np.array([d[3] for d in datos])
    predichas, fuera = [""] * len(datos), {}
    for a in np.unique(animales):
        prueba = animales == a
        par = _ajustar(X[~prueba], y[~prueba])
        for i in np.flatnonzero(prueba):
            p = _probabilidades(par, X[i])
            predichas[i] = CLASES[int(p.argmax())]
            if datos[i][1] is not None:
                fuera[str(datos[i][1])] = {"x": X[i].tolist(), "p": [round(float(v), 4) for v in p]}
    return {"version": 1, "origen": origen, "fecha": dt.date.today().isoformat(), "medidas": MEDIDAS,
            "animales": int(len(np.unique(animales))), "parametros": _ajustar(X, y),
            "metricas": metricas(list(y), predichas), "fuera_de_muestra": fuera}


# ---------------------------------------------------------------------------
# Modelo vigente
# ---------------------------------------------------------------------------

def modelo() -> dict:
    global _modelo
    if _modelo is None:
        for ruta in (RUTA_GRANJA, RUTA_BASE):
            try:
                with open(ruta, encoding="utf-8") as fh:
                    m = json.load(fh)
                if m.get("version") == 1 and m.get("medidas") == MEDIDAS:
                    _modelo = m
                    break
            except (OSError, ValueError):
                continue
        else:
            raise RuntimeError("No se encontró el modelo de etapa")
    return _modelo


def guardar(m: dict, ruta: str | None = None) -> None:
    global _modelo
    ruta = ruta or RUTA_GRANJA
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta + ".tmp", "w", encoding="utf-8") as fh:
        json.dump(m, fh, ensure_ascii=False)
    os.replace(ruta + ".tmp", ruta)
    _modelo = m


def estado() -> dict:
    m = modelo()
    return {k: m[k] for k in ("origen", "fecha", "medidas", "animales", "metricas")} | {"experimental": True}


def predecir(medidas: dict | None, id_eval=None) -> dict | None:
    """Si la evaluación se usó para entrenar, devuelve la predicción hecha sin ese
    animal; de lo contrario el modelo se estaría calificando con lo que ya vio."""
    x = vector(medidas)
    if x is None:
        return None
    m = modelo()
    previa = m["fuera_de_muestra"].get(str(id_eval))
    p = previa["p"] if previa and np.allclose(previa["x"], x) else _probabilidades(m["parametros"], x)
    i = int(np.argmax(p))
    return {"etapa": CLASES[i], "probabilidad": round(float(p[i]), 3),
            "probabilidades": {c: round(float(v), 3) for c, v in zip(CLASES, p)}}


def filas_rebano(r) -> list[dict]:
    """Evaluaciones medidas del rebaño con la edad que tenía el animal ese día."""
    return [{"animal": a, "eval": e["eval"], "medidas": e["medidas"], "meses": r.meses_en_evaluacion(a, e)}
            for a, serie in r.lineal_detalle.items() for e in serie]


def resumen(r, a: int, id_eval: int | None = None) -> dict | None:
    """Lo que la web muestra de un animal. None si nunca se le tomaron las diez medidas."""
    serie = [e for e in r.lineal_detalle.get(a, []) if id_eval is None or e["eval"] == id_eval]
    serie = [(e, p) for e in serie if (p := predecir(e["medidas"], e["eval"]))]
    if not serie:
        return None
    e, p = serie[-1]
    edad, fuente = r.edad_conocida(a, r.fecha_ref)
    dias = (r.fecha_ref - e["fecha"]).days
    por_edad = etapa_por_edad(r.meses_en_evaluacion(a, e))
    vencida = p["etapa"] != "Adulta" and dias > DIAS_VIGENCIA
    if por_edad:
        origen = "la fecha de nacimiento" if fuente == "nacimiento" else "la edad anotada al medirla"
        revisar = por_edad != p["etapa"]
        mensaje = (f"Las medidas parecen de {p['etapa']}, pero {origen} indica {por_edad}. Revise la edad o las medidas."
                   if revisar else f"Las medidas coinciden con {origen}.")
    else:
        revisar = True
        if vencida:
            mensaje = f"Se midió hace {dias} días y estaba creciendo. Repita las medidas y confirme la edad."
        elif p["etapa"] == "Levante":
            mensaje = "Por sus medidas parece de levante. Confirme la edad antes de pensar en una monta."
        elif p["etapa"] == "Transición" or p["probabilidad"] < PROB_MINIMA:
            mensaje = "Las medidas no bastan para estar seguros de la etapa. Confirme la edad."
        else:
            mensaje, revisar = "Por sus medidas parece de la etapa adulta. Registre la fecha de nacimiento si la conoce.", False
    return {**p, "idEvaluacion": e["eval"], "fechaEvaluacion": e["fecha"].isoformat(), "medidas": e["medidas"],
            "edadMeses": round(edad, 1) if edad is not None else None, "fuenteEdad": fuente,
            "etapaPorEdad": por_edad, "revisar": revisar, "vencida": vencida, "mensaje": mensaje, "experimental": True}
