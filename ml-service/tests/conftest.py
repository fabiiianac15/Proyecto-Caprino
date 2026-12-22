"""Datos comunes de las pruebas. Todo es inventado: ningún animal real de la granja."""
import datetime as dt

import pytest

import modelo as ml
from rebano import Rebano

HOY = "2026-12-01"


def animal(id, sexo, padre=None, madre=None, nac="2023-01-01", estado="activo", raza="Saanen", aptitud="lechera"):
    return {"id": id, "nombre": f"A{id}", "codigo": f"T-{id:03d}", "sexo": sexo, "padre": padre, "madre": madre,
            "fecha_nac": nac, "estado": estado, "raza": raza, "aptitud": aptitud}


def servicio(hembra, macho, fecha, resultado="exitoso", parto=None, crias=None, tipo="monta_natural"):
    return {"hembra": hembra, "macho": macho, "fecha": fecha, "resultado": resultado,
            "fecha_parto": parto, "crias": crias, "tipo": tipo}


@pytest.fixture
def snap():
    """Familia pequeña: 1 y 2 fundadores; 3 y 4 hermanos completos; 5 medio hermano por el padre; 8 y 9 sin parentesco."""
    return {
        "fecha_referencia": HOY,
        "animales": [
            animal(1, "macho", nac="2019-01-01"), animal(2, "hembra", nac="2019-01-01"),
            animal(3, "macho", 1, 2, nac="2022-06-01"), animal(4, "hembra", 1, 2, nac="2022-06-01"),
            animal(6, "hembra", nac="2019-06-01"), animal(5, "macho", 1, 6, nac="2022-06-01"),
            animal(8, "macho", nac="2022-01-01"), animal(9, "hembra", nac="2022-01-01"),
        ],
        "servicios": [servicio(4, 8, "2024-01-10", parto="2024-06-08", crias=2),
                      servicio(9, 8, "2025-01-10", parto="2025-06-09", crias=1)],
        "produccion": [{"id": 4, "lactancia": 1, "litros": 2.4, "grasa": 4.0, "proteina": 3.4, "n": 30},
                       {"id": 9, "lactancia": 1, "litros": 1.6, "grasa": 3.8, "proteina": 3.2, "n": 30}],
        "salud": [], "pesajes": [], "famacha": [], "lineal": [],
    }


@pytest.fixture
def rebano(snap):
    return Rebano(snap)


@pytest.fixture(scope="session")
def modelo_previo(tmp_path_factory):
    """Modelo entrenado solo con el conocimiento previo, en una carpeta temporal:
    las pruebas nunca tocan el modelo guardado de la granja."""
    carpeta = tmp_path_factory.mktemp("modelo")
    originales = (ml.MODEL_DIR, ml.MODEL_PATH, ml.METRICS_PATH)
    ml.MODEL_DIR, ml.MODEL_PATH, ml.METRICS_PATH = str(carpeta), str(carpeta / "m.joblib"), str(carpeta / "m.json")
    ml.train()
    yield ml.load_or_train()
    ml.MODEL_DIR, ml.MODEL_PATH, ml.METRICS_PATH = originales


def dias(fecha, n):
    return (dt.date.fromisoformat(fecha) + dt.timedelta(days=n)).isoformat()
