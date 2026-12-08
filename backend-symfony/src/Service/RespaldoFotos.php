<?php

namespace App\Service;

use Doctrine\DBAL\Connection;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

/**
 * Copia de seguridad de las fotos en Oracle (tabla FOTO_RESPALDO).
 *
 * Hay dos carpetas de fotos:
 *  - "publico": public/uploads del backend (fotos de las cabras).
 *  - "datos":   APP_UPLOADS_DIR (evidencias de bienestar y clasificación lineal).
 * Cada archivo se guarda con su ruta relativa precedida de la carpeta,
 * por ejemplo "publico/animales/441/foto.jpg".
 */
class RespaldoFotos
{
    public function __construct(
        private Connection $db,
        #[Autowire('%kernel.project_dir%')] private string $raiz,
    ) {
    }

    /** @return array<string, string> nombre de la carpeta => ruta absoluta */
    public function carpetas(): array
    {
        $carpetas = ['publico' => $this->raiz . '/public/uploads'];
        $datos = $_ENV['APP_UPLOADS_DIR'] ?? $_SERVER['APP_UPLOADS_DIR'] ?? null;
        if ($datos) {
            $carpetas['datos'] = rtrim($datos, '/');
        }

        return $carpetas;
    }

    public function crearTablaSiFalta(): void
    {
        $existe = (int) $this->db->fetchOne("SELECT COUNT(*) FROM user_tables WHERE table_name = 'FOTO_RESPALDO'");
        if ($existe) {
            return;
        }
        $this->db->executeStatement(<<<'SQL'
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
            SQL);
    }

    /**
     * Archivos que hay hoy en disco.
     *
     * @return array<string, string> ruta de respaldo => ruta absoluta
     */
    public function archivosEnDisco(): array
    {
        $archivos = [];
        foreach ($this->carpetas() as $nombre => $dir) {
            if (!is_dir($dir)) {
                continue;
            }
            $it = new \RecursiveIteratorIterator(
                new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS | \FilesystemIterator::FOLLOW_SYMLINKS),
            );
            foreach ($it as $f) {
                if ($f->isFile()) {
                    $rel = ltrim(substr($f->getPathname(), strlen($dir)), '/');
                    $archivos[$nombre . '/' . $rel] = $f->getPathname();
                }
            }
        }
        ksort($archivos);

        return $archivos;
    }

    /** @return array<string, string> ruta => hash de lo que ya está respaldado */
    public function respaldados(): array
    {
        return $this->db->fetchAllKeyValue('SELECT ruta, hash_sha256 FROM FOTO_RESPALDO');
    }

    /** Guarda o reemplaza un archivo en el respaldo. */
    public function guardar(string $ruta, string $abs, string $hash, bool $existe): void
    {
        $contenido = file_get_contents($abs);
        if ($contenido === false) {
            throw new \RuntimeException("No se pudo leer {$abs}");
        }
        $fecha = date('Y-m-d H:i:s', (int) filemtime($abs));
        $params = ['ruta' => $ruta, 'hash' => $hash, 'tamano' => strlen($contenido), 'contenido' => $contenido, 'fecha' => $fecha];
        $tipos = ['contenido' => \Doctrine\DBAL\ParameterType::LARGE_OBJECT];

        if ($existe) {
            $this->db->executeStatement(
                "UPDATE FOTO_RESPALDO SET hash_sha256 = :hash, tamano = :tamano, contenido = :contenido,
                        fecha_archivo = TO_TIMESTAMP(:fecha, 'YYYY-MM-DD HH24:MI:SS'), fecha_respaldo = SYSTIMESTAMP
                  WHERE ruta = :ruta",
                $params, $tipos,
            );
        } else {
            $this->db->executeStatement(
                "INSERT INTO FOTO_RESPALDO (ruta, hash_sha256, tamano, contenido, fecha_archivo)
                 VALUES (:ruta, :hash, :tamano, :contenido, TO_TIMESTAMP(:fecha, 'YYYY-MM-DD HH24:MI:SS'))",
                $params, $tipos,
            );
        }
    }

    public function borrar(string $ruta): void
    {
        $this->db->executeStatement('DELETE FROM FOTO_RESPALDO WHERE ruta = :ruta', ['ruta' => $ruta]);
    }

    /** Lista de lo respaldado, sin el contenido: ruta, hash y tamaño. */
    public function listado(): array
    {
        return $this->db->fetchAllAssociative('SELECT ruta, hash_sha256, tamano FROM FOTO_RESPALDO ORDER BY ruta');
    }

    /** @return array{0: string, 1: string}|null contenido y hash */
    public function leer(string $ruta): ?array
    {
        $fila = $this->db->fetchAssociative('SELECT contenido, hash_sha256 FROM FOTO_RESPALDO WHERE ruta = :ruta', ['ruta' => $ruta]);
        if (!$fila) {
            return null;
        }
        $contenido = $fila['CONTENIDO'] ?? $fila['contenido'];
        if (is_resource($contenido)) {
            $contenido = stream_get_contents($contenido);
        }

        return [(string) $contenido, $fila['HASH_SHA256'] ?? $fila['hash_sha256']];
    }

    /** Ruta absoluta en disco que corresponde a una ruta de respaldo. */
    public function destino(string $ruta): ?string
    {
        [$carpeta, $rel] = explode('/', $ruta, 2) + [1 => ''];
        $base = $this->carpetas()[$carpeta] ?? null;
        if (!$base || $rel === '' || str_contains($rel, '..')) {
            return null;
        }

        return $base . '/' . $rel;
    }
}
