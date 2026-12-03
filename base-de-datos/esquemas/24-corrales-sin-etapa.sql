-- ==================================================================
-- PARCHE 24: El corral es un lugar, no una etapa
-- Ejecutar como caprino_user. Se puede repetir sin problema.
-- La etapa (preñada, seca, cabrita...) es de cada cabra. Los 5 corrales de
-- ejemplo del parche 07 traían etapa, lote, cupo y pesos inventados: se
-- vacían solo si nadie los ha cambiado. Las cabras siguen en su corral.
-- ==================================================================
ALTER TABLE CORRAL MODIFY (tipo DEFAULT NULL);

UPDATE CORRAL
   SET tipo = NULL, lote = NULL, capacidad_maxima = NULL, peso_min_kg = NULL, peso_max_kg = NULL, descripcion = NULL
 WHERE (nombre, lote, tipo, capacidad_maxima, peso_min_kg, peso_max_kg, descripcion) IN (
        ('Corral 1', 'Lote 1', 'general',  30, 0,  100, 'Corral general'),
        ('Corral 2', 'Lote 1', 'levante',  25, 10, 35,  'Animales en levante'),
        ('Corral 3', 'Lote 2', 'gestante', 20, 30, 80,  'Solo hembras gestantes'),
        ('Corral 4', 'Lote 2', 'ordeno',   20, 35, 80,  'Solo cabras en ordeño'),
        ('Corral 5', 'Lote 3', 'machos',   10, 40, 100, 'Solo machos reproductores'));
COMMIT;

COMMENT ON COLUMN CORRAL.tipo IS 'Opcional: uso fijo del corral (general, gestante, ordeno, lactancia, levante o machos)';
