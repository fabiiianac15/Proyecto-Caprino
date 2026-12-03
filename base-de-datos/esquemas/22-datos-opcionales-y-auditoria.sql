-- ==================================================================
-- PARCHE 22: Datos opcionales de la ficha y auditoría sin repetidos
-- Ejecutar como caprino_user. Es idempotente.
--
-- 1. ANIMAL.fecha_ingreso: cuándo entró al rebaño.
-- 2. ANIMAL.padre_ref / madre_ref: código del padre o de la madre cuando
--    no está registrado en el sistema. Si está registrado, el vínculo va
--    en GENEALOGIA y estas columnas quedan vacías.
-- 3. Se quita trg_auditoria_animal: la API ya guarda cada cambio con la
--    persona que lo hizo, y el trigger lo repetía a nombre de "Sistema".
-- ==================================================================
SET DEFINE OFF;

DECLARE
    PROCEDURE ejecutar(p_ddl VARCHAR2) IS
    BEGIN
        EXECUTE IMMEDIATE p_ddl;
    EXCEPTION WHEN OTHERS THEN
        IF SQLCODE IN (-1430, -4080) THEN NULL; ELSE RAISE; END IF; -- ya existe / ya no existe
    END;
BEGIN
    ejecutar('ALTER TABLE ANIMAL ADD (fecha_ingreso DATE)');
    ejecutar('ALTER TABLE ANIMAL ADD (padre_ref VARCHAR2(50 CHAR))');
    ejecutar('ALTER TABLE ANIMAL ADD (madre_ref VARCHAR2(50 CHAR))');
    ejecutar('DROP TRIGGER trg_auditoria_animal');
END;
/

COMMENT ON COLUMN ANIMAL.fecha_ingreso IS 'Fecha de ingreso al rebaño (opcional)';
COMMENT ON COLUMN ANIMAL.padre_ref IS 'Código del padre si no está registrado; si lo está, ver GENEALOGIA';
COMMENT ON COLUMN ANIMAL.madre_ref IS 'Código de la madre si no está registrada; si lo está, ver GENEALOGIA';

COMMIT;
