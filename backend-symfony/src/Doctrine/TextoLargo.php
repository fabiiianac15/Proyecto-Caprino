<?php

namespace App\Doctrine;

use Doctrine\DBAL\Connection;

/**
 * Lee columnas CLOB en listados sin hacer un viaje a la base por cada fila.
 *
 * Cuando una consulta trae un CLOB, OCI8 deja de pedir las filas en bloque y
 * además lee cada texto aparte: con la base a 80 ms, 60 cabras eran 5 segundos.
 * Aquí el texto viaja como VARCHAR2 y solo los que pasan de 1000 letras se leen
 * completos, uno por uno.
 */
final class TextoLargo
{
    private const LETRAS = 1000; // 4 bytes por letra como máximo: cabe en VARCHAR2(4000)

    /** Para el SELECT: sql('a.observaciones') da las columnas OBSERVACIONES y OBSERVACIONES_LARGO. */
    public static function sql(string $columna): string
    {
        $alias = substr(strrchr('.' . $columna, '.'), 1);

        return "DBMS_LOB.SUBSTR({$columna}, " . self::LETRAS . ", 1) AS {$alias}, DBMS_LOB.GETLENGTH({$columna}) AS {$alias}_largo";
    }

    /** Completa los textos que no cupieron. */
    public static function completar(Connection $db, array $filas, string $tabla, string $id, string $columna = 'observaciones'): array
    {
        $col = strtoupper($columna);
        foreach ($filas as &$f) {
            if ((int) $f[$col . '_LARGO'] > self::LETRAS) {
                $f[$col] = $db->fetchOne("SELECT {$columna} FROM {$tabla} WHERE {$id} = :id", ['id' => $f[strtoupper($id)]]);
            }
        }

        return $filas;
    }
}
