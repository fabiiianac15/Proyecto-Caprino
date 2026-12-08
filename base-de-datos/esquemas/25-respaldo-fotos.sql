-- ==================================================================
-- PARCHE 25: Copia de seguridad de las fotos dentro de Oracle
-- Ejecutar como caprino_user. Se puede repetir sin problema.
-- Las fotos viven en el disco del servidor. Esta tabla guarda una copia
-- de cada archivo para no perderlas si el servidor se daña.
-- La llenan y la leen los comandos de Symfony:
--   php bin/console app:respaldar-fotos   (sube las nuevas o cambiadas)
--   php bin/console app:restaurar-fotos   (las devuelve al disco)
-- El comando app:respaldar-fotos crea la tabla solo si no existe,
-- así que este script es opcional.
-- ==================================================================
DECLARE
    v_existe NUMBER;
BEGIN
    SELECT COUNT(*) INTO v_existe FROM user_tables WHERE table_name = 'FOTO_RESPALDO';
    IF v_existe = 0 THEN
        EXECUTE IMMEDIATE q'[
            CREATE TABLE FOTO_RESPALDO (
                ruta            VARCHAR2(500)  NOT NULL,
                hash_sha256     VARCHAR2(64)   NOT NULL,
                tamano          NUMBER(12)     NOT NULL,
                contenido       BLOB           NOT NULL,
                fecha_archivo   TIMESTAMP,
                fecha_respaldo  TIMESTAMP      DEFAULT SYSTIMESTAMP NOT NULL,
                CONSTRAINT pk_foto_respaldo PRIMARY KEY (ruta)
            )
            LOB (contenido) STORE AS SECUREFILE (NOCACHE)
        ]';
    END IF;
END;
/

COMMENT ON TABLE FOTO_RESPALDO IS 'Copia de seguridad de las fotos del servidor (animales, bienestar, clasificación lineal)';
COMMENT ON COLUMN FOTO_RESPALDO.ruta IS 'publico/... (public/uploads del backend) o datos/... (APP_UPLOADS_DIR)';
