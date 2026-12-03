-- ==================================================================
-- PARCHE 23: Condición corporal con medios puntos (2,5; 3,5...)
-- Ejecutar como caprino_user. Se puede repetir sin problema.
-- El formulario de pesaje ya los aceptaba, pero la columna los redondeaba.
-- ==================================================================
ALTER TABLE PESAJE MODIFY (condicion_corporal NUMBER(2,1));
