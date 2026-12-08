<?php

namespace App\Service;

/**
 * Solo se aceptan fotos reales (JPEG, PNG, WebP, GIF, HEIC). Se revisa el contenido,
 * no el nombre ni lo que diga el navegador: un SVG o un HTML disfrazado de foto
 * podría ejecutar código en el navegador de quien lo abra.
 */
final class Imagen
{
    public const TIPOS = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
        'image/gif'  => 'gif',
        'image/heic' => 'heic',
        'image/heif' => 'heif',
    ];

    /** Extensión segura para el contenido dado, o null si no es una foto aceptada. */
    public static function extension(string $binario): ?string
    {
        $tipo = (new \finfo(FILEINFO_MIME_TYPE))->buffer($binario) ?: '';
        return self::TIPOS[$tipo] ?? null;
    }

    public static function extensionDeArchivo(string $ruta): ?string
    {
        $tipo = (new \finfo(FILEINFO_MIME_TYPE))->file($ruta) ?: '';
        return self::TIPOS[$tipo] ?? null;
    }
}
