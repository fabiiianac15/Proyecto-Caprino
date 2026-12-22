"""Genera modelo_etapa.json con los datos del artículo (lectura del 22 de diciembre de 2026).

Uso, desde ml-service:  venv/bin/python evaluacion/entrenar_etapa.py
"""
import csv
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(RAIZ))
import etapa  # noqa: E402

with open(RAIZ / "datos" / "etapa_2026-12-22.csv", encoding="utf-8") as fh:
    filas = [{"animal": int(f["ID_ANIMAL"]), "eval": int(f["ID_EVALUACION"]), "medidas": f,
              "meses": float(f["EDAD_MESES"]) if f["EDAD_MESES"] else None} for f in csv.DictReader(fh)]
m = etapa.entrenar(filas, "articulo")
m["fecha"] = "2026-12-22"
etapa.guardar(m, etapa.RUTA_BASE)
print(m["animales"], m["metricas"])
