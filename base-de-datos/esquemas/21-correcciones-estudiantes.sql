-- ==================================================================
-- PARCHE 21: Correcciones pedidas por las estudiantes de bienestar
--            animal al probar el sistema en la granja (2026-12)
-- Ejecutar como caprino_user. Es idempotente.
--
-- 1. ANIMAL.proposito: leche, carne, doble propósito, reproducción o cría.
-- 2. Fotos de antes de la galería: pasan a ANIMAL_FOTO para que se puedan
--    borrar como las demás (antes no tenían id).
-- 3. codigo_identificacion igual a la chapeta: si a una cabra se le cambió
--    la chapeta, el código viejo seguía ocupado y no dejaba usar el número.
-- 4. Bienestar: el acceso al agua se cuenta por corrales; la sombra y el
--    encharcamiento se cuentan por separado en corrales y en potreros.
--    n_evaluados / n_hallazgo siguen siendo el total (corrales + potreros),
--    que es con lo que el ICA saca el puntaje de cada tabla.
-- ==================================================================
SET DEFINE OFF;
ALTER SESSION DISABLE PARALLEL DML;

DECLARE
    PROCEDURE agregar(p_ddl VARCHAR2) IS
    BEGIN
        EXECUTE IMMEDIATE p_ddl;
    EXCEPTION WHEN OTHERS THEN
        IF SQLCODE IN (-1430, -2264) THEN NULL; ELSE RAISE; END IF; -- ya existe
    END;
BEGIN
    agregar('ALTER TABLE ANIMAL ADD (proposito VARCHAR2(30))');
    agregar('ALTER TABLE BIENESTAR_INDICADOR_CAT ADD (por_zona NUMBER(1) DEFAULT 0 NOT NULL)');
    agregar('ALTER TABLE EVAL_BIENESTAR_DETALLE ADD (n_eval_corral NUMBER)');
    agregar('ALTER TABLE EVAL_BIENESTAR_DETALLE ADD (n_hall_corral NUMBER)');
    agregar('ALTER TABLE EVAL_BIENESTAR_DETALLE ADD (n_eval_potrero NUMBER)');
    agregar('ALTER TABLE EVAL_BIENESTAR_DETALLE ADD (n_hall_potrero NUMBER)');
END;
/

COMMENT ON COLUMN ANIMAL.proposito IS 'Leche, Carne, Doble propósito, Reproducción o Cría';
COMMENT ON COLUMN BIENESTAR_INDICADOR_CAT.por_zona IS '1 = el conteo se llena aparte para corrales y para potreros';
COMMENT ON COLUMN EVAL_BIENESTAR_DETALLE.n_eval_corral IS 'Revisados en corrales (indicadores por zona); n_evaluados es la suma';
COMMENT ON COLUMN EVAL_BIENESTAR_DETALLE.n_eval_potrero IS 'Revisados en potreros (indicadores por zona); n_evaluados es la suma';

-- 2. Fotos antiguas a la galería
INSERT INTO ANIMAL_FOTO (id_animal, tipo_vista, ruta, usuario_registro)
SELECT a.id_animal, 'OTRA', a.foto_url, a.usuario_registro
  FROM ANIMAL a
 WHERE a.foto_url LIKE '/uploads/animales/%'
   AND NOT EXISTS (SELECT 1 FROM ANIMAL_FOTO f WHERE f.id_animal = a.id_animal AND f.ruta = a.foto_url);

-- 3. Códigos que no corresponden a ninguna chapeta de la cabra
UPDATE ANIMAL a
   SET a.codigo_identificacion = NVL(a.chapeta_nueva, a.chapeta_vieja)
 WHERE NVL(a.chapeta_nueva, a.chapeta_vieja) IS NOT NULL
   AND a.codigo_identificacion <> NVL(a.chapeta_nueva, '~')
   AND a.codigo_identificacion <> NVL(a.chapeta_vieja, '~')
   AND NOT EXISTS (SELECT 1 FROM ANIMAL b
                    WHERE b.codigo_identificacion = NVL(a.chapeta_nueva, a.chapeta_vieja));

-- 4. Bienestar
UPDATE BIENESTAR_INDICADOR_CAT SET unidad = 'corrales' WHERE codigo = 'AGUA_ACCESO';
UPDATE BIENESTAR_INDICADOR_CAT SET por_zona = 1 WHERE codigo IN ('SOMBRA', 'ENCHARCAMIENTO');

COMMIT;
