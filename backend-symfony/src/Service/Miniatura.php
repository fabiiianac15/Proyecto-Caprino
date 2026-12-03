<?php

namespace App\Service;

/**
 * Copia pequeña de las fotos de las cabras para las listas. Se guarda junto a
 * la original como "foto.jpg.mini.jpg". Si falta, la web usa la original.
 */
final class Miniatura
{
    private const LADO = 640;

    public static function ruta(string $foto): string
    {
        return $foto . '.mini.jpg';
    }

    public static function crear(string $foto): bool
    {
        try {
            $img = @imagecreatefromstring((string) file_get_contents($foto));
            if (!$img) {
                return false;
            }
            // Las fotos del teléfono guardan el giro aparte
            $giro = [3 => 180, 6 => -90, 8 => 90][@exif_read_data($foto)['Orientation'] ?? 1] ?? 0;
            if ($giro) {
                $img = imagerotate($img, $giro, 0);
            }
            $f = min(1, self::LADO / max(imagesx($img), imagesy($img)));
            $w = max(1, (int) round(imagesx($img) * $f));
            $h = max(1, (int) round(imagesy($img) * $f));
            $mini = imagecreatetruecolor($w, $h);
            imagefill($mini, 0, 0, imagecolorallocate($mini, 255, 255, 255));
            imagecopyresampled($mini, $img, 0, 0, 0, 0, $w, $h, imagesx($img), imagesy($img));
            imageinterlace($mini, true);

            return imagejpeg($mini, self::ruta($foto), 74);
        } catch (\Throwable) {
            return false; // sin miniatura se ve la original
        }
    }

    /** Borra la foto y su miniatura. */
    public static function borrarFoto(string $foto): void
    {
        foreach ([$foto, self::ruta($foto)] as $f) {
            if (is_file($f)) {
                @unlink($f);
            }
        }
    }
}
