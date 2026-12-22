# Pruebas de Capriva

Ninguna de estas pruebas usa datos de la granja ni escribe en la base de datos.

| Parte | Comando | Qué cubre |
|-------|---------|-----------|
| IA | `cd ml-service && venv/bin/pip install -r requirements-dev.txt && venv/bin/python -m pytest --cov=.` | Consanguinidad, BLUP, modelo, evaluador, validador de cifras y rutas |
| Web | `cd frontend-web && npm test` | MEBA, morfometría, filtros, parentesco, alertas, fechas |
| API | `cd backend-symfony && php bin/phpunit --testdox` | Bienestar, clasificación lineal y acceso sin token en todas las rutas |
| Evaluación del modelo | `cd ml-service && venv/bin/python evaluacion/evaluar_modelo.py` | Simulaciones (unos 5 minutos); escribe `resultados/ia.json` |

- `evidencias/`: salidas originales. `01` y `02` son las ejecuciones con fallas, antes de corregir.
- `resultados/ia.json`: resultados de la simulación. **No son la precisión en la granja.**

Faltan las pruebas de la API con una base Oracle de pruebas, las de carga, las de compatibilidad y las de usuarios.

## Defectos abiertos

- El trigger `trg_calcular_dias_lactancia` suma 1 de más al número de lactancia: cuenta los partos hasta el último y les suma 1, así que tras el primer parto guarda 2.
- El servidor no valida RN-013 (leche solo en hembras con parto) ni RN-018 (edad mínima). Los validadores de `src/Validator` están puestos en la entidad `Reproduccion`, pero el controlador inserta con SQL directo y no los usa.
- El máximo de leche por registro es 8 L en las reglas, 15 en la web y 20 en la base.
- Siguen pendientes la rotación de claves, el límite de intentos de ingreso, la CSP y las dependencias de la app.
- Después de las 7 p. m. la web propone la fecha de mañana: usa `new Date().toISOString()` (hora universal). Afectó 35 de 54 clasificaciones lineales. `utilidades/formateo.js` ya tiene `hoy()`, que usa la hora local.
- Bienestar guarda una clasificación final en los borradores aunque falten indicadores.
