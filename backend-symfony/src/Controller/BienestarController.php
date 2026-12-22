<?php

namespace App\Controller;

use App\Entity\User;
use App\Service\AuditoriaService;
use App\Service\Imagen;
use App\Service\BienestarService;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/bienestar')]
class BienestarController extends AbstractController
{
    private const ESTADOS = ['BORRADOR', 'FINALIZADA'];
    private const ESTADOS_DOC = ['VIGENTE', 'EN_TRAMITE', 'VENCIDO', 'NO_TIENE', 'NO_SABE'];
    private const GRUPOS_EDAD = ['CRIAS', 'JOVENES', 'ADULTOS'];

    /** Conteo aparte de corrales y potreros (sombra y encharcamiento): clave del JSON => columna. */
    private const COLS_ZONA = [
        'evalCorral' => 'N_EVAL_CORRAL', 'hallCorral' => 'N_HALL_CORRAL',
        'evalPotrero' => 'N_EVAL_POTRERO', 'hallPotrero' => 'N_HALL_POTRERO',
    ];

    /** Columnas de cabecera que se leen en el listado y el detalle. */
    private const COLS_CAB = "e.id_evaluacion, e.especie, e.fecha_evaluacion, e.tipo_productor,
                    e.sistema_productivo, e.num_animales, e.tamano_muestra,
                    e.tiene_rspp, e.tiene_asi, e.punt_recursos, e.punt_animal,
                    e.punt_gestion, e.punt_total, e.clasificacion, e.evaluadores, e.estado,
                    e.inv_crias, e.inv_jovenes, e.inv_adultos, e.mue_crias, e.mue_jovenes, e.mue_adultos,
                    e.animales_muestra,
                    e.rspp_estado, e.rspp_numero, TO_CHAR(e.rspp_fecha,'YYYY-MM-DD') AS rspp_fecha,
                    TO_CHAR(e.rspp_vence,'YYYY-MM-DD') AS rspp_vence, e.rspp_checks, e.rspp_obs,
                    e.asi_estado, e.asi_numero, TO_CHAR(e.asi_fecha,'YYYY-MM-DD') AS asi_fecha,
                    TO_CHAR(e.asi_vence,'YYYY-MM-DD') AS asi_vence, e.asi_checks, e.asi_obs";

    public function __construct(
        private Connection       $connection,
        private BienestarService $bienestar,
        private AuditoriaService $auditoria,
    ) {}

    private function uploadsDir(): string
    {
        $base = $_ENV['APP_UPLOADS_DIR'] ?? $_SERVER['APP_UPLOADS_DIR'] ?? null;
        if (!$base) {
            $base = $this->getParameter('kernel.project_dir') . '/var/uploads';
        }
        return rtrim($base, '/');
    }

    // ------------------------------------------------------------------
    // Catálogo de indicadores (para construir el formulario)
    // ------------------------------------------------------------------
    #[Route('/catalogo', name: 'api_bienestar_catalogo', methods: ['GET'])]
    public function catalogo(Request $request): JsonResponse
    {
        $especie = strtoupper($request->query->get('especie', 'CAPRINO'));
        $col     = $especie === 'OVINO' ? 'aplica_ovino' : 'aplica_caprino';

        $rows = $this->connection->fetchAllAssociative(
            "SELECT id_indicador, codigo, nombre, tipo_medida, solo_confinamiento,
                    es_documental, es_binario, fuente_modulo, orden,
                    referencia, pregunta, metodo, crit_100, crit_55, crit_20, crit_0,
                    medicion, corte_100, corte_55, corte_20, unidad, por_zona
               FROM BIENESTAR_INDICADOR_CAT
              WHERE {$col} = 1
              ORDER BY orden"
        );

        return $this->json(['data' => array_map($this->mapIndicador(...), $rows)]);
    }

    // ------------------------------------------------------------------
    // Listado de evaluaciones
    // ------------------------------------------------------------------
    #[Route('', name: 'api_bienestar_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $rows = $this->connection->fetchAllAssociative(
            "SELECT " . self::COLS_CAB . ",
                    (SELECT COUNT(*) FROM EVAL_BIENESTAR_FOTO f WHERE f.id_evaluacion = e.id_evaluacion) AS num_fotos
               FROM EVALUACION_BIENESTAR e
              ORDER BY e.fecha_evaluacion DESC, e.id_evaluacion DESC"
        );

        $data      = array_map($this->mapCabecera(...), $rows);
        $borrador  = array_column(array_filter($data, fn($e) => $e['estado'] === 'BORRADOR'), null, 'id');
        $detalles  = [];
        if ($borrador) {
            foreach ($this->connection->fetchAllAssociative(
                "SELECT d.id_evaluacion, d.puntaje, d.aplica, c.tipo_medida
                   FROM EVAL_BIENESTAR_DETALLE d
                   JOIN BIENESTAR_INDICADOR_CAT c ON d.id_indicador = c.id_indicador
                   JOIN EVALUACION_BIENESTAR e ON e.id_evaluacion = d.id_evaluacion
                  WHERE e.estado = 'BORRADOR'"
            ) as $r) {
                $detalles[(int) $r['ID_EVALUACION']][] = $this->mapPuntaje($r);
            }
        }
        foreach ($data as &$e) {
            $e['rango'] = isset($detalles[$e['id']])
                ? $this->bienestar->rango($detalles[$e['id']], $e['tieneRspp'], $e['tieneAsi']) : null;
        }
        unset($e);

        return $this->json(['data' => $data, 'total' => count($rows)]);
    }

    // ------------------------------------------------------------------
    // Detalle de una evaluación
    // ------------------------------------------------------------------
    #[Route('/{id}', name: 'api_bienestar_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id): JsonResponse
    {
        $cab = $this->connection->fetchAssociative(
            "SELECT " . self::COLS_CAB . ", e.observaciones
               FROM EVALUACION_BIENESTAR e WHERE e.id_evaluacion = :id",
            ['id' => $id]
        );

        if (!$cab) {
            return $this->json(['error' => 'Evaluación no encontrada'], Response::HTTP_NOT_FOUND);
        }

        $det = $this->connection->fetchAllAssociative(
            "SELECT d.id_detalle, d.id_indicador, c.codigo, c.nombre, c.tipo_medida,
                    d.puntaje, d.aplica, d.soporte_doc, d.observacion,
                    d.n_evaluados, d.n_hallazgo, c.medicion, c.unidad, c.por_zona,
                    d.n_eval_corral, d.n_hall_corral, d.n_eval_potrero, d.n_hall_potrero
               FROM EVAL_BIENESTAR_DETALLE d
               JOIN BIENESTAR_INDICADOR_CAT c ON d.id_indicador = c.id_indicador
              WHERE d.id_evaluacion = :id
              ORDER BY c.orden",
            ['id' => $id]
        );

        $fotos = $this->connection->fetchAllAssociative(
            "SELECT id_foto, id_indicador, descripcion, fecha_registro, documento
               FROM EVAL_BIENESTAR_FOTO WHERE id_evaluacion = :id ORDER BY id_foto",
            ['id' => $id]
        );

        $data = $this->mapCabecera($cab);
        $data['observaciones'] = $cab['OBSERVACIONES'];
        $data['rango'] = $data['estado'] === 'BORRADOR'
            ? $this->bienestar->rango(array_map($this->mapPuntaje(...), $det), $data['tieneRspp'], $data['tieneAsi']) : null;
        $data['detalle'] = array_map(fn($r) => [
            'idDetalle'   => (int) $r['ID_DETALLE'],
            'idIndicador' => (int) $r['ID_INDICADOR'],
            'codigo'      => $r['CODIGO'],
            'nombre'      => $r['NOMBRE'],
            'tipoMedida'  => $r['TIPO_MEDIDA'],
            'puntaje'     => $r['PUNTAJE'] !== null ? (int) $r['PUNTAJE'] : null,
            'aplica'      => (bool) $r['APLICA'],
            'soporteDoc'  => $r['SOPORTE_DOC'],
            'observacion' => $r['OBSERVACION'],
            'nEvaluados'  => $r['N_EVALUADOS'] !== null ? (int) $r['N_EVALUADOS'] : null,
            'nHallazgo'   => $r['N_HALLAZGO'] !== null ? (int) $r['N_HALLAZGO'] : null,
            'medicion'    => $r['MEDICION'],
            'unidad'      => $r['UNIDAD'],
            'porZona'     => (bool) $r['POR_ZONA'],
            'zonas'       => array_map(fn($c) => $r[$c] !== null ? (int) $r[$c] : null, self::COLS_ZONA),
        ], $det);
        $data['fotos'] = array_map($this->mapFoto(...), $fotos);

        return $this->json(['data' => $data]);
    }

    // ------------------------------------------------------------------
    // Sugerencias: autollenado desde otros módulos (FAMACHA, PESO, SALUD)
    // ------------------------------------------------------------------
    #[Route('/sugerencias', name: 'api_bienestar_sugerencias', methods: ['GET'])]
    public function sugerencias(): JsonResponse
    {
        $sug = [];

        // Inventario actual por grupo de edad (tamaño de muestra, Tabla 1 y numeral 4.4):
        // crías lactantes < 3 meses, jóvenes 3 a 12 meses, adultos > 12 meses.
        $grupos = array_fill_keys(self::GRUPOS_EDAD, 0);
        $sinFecha = 0;
        $animales = [];
        foreach ($this->connection->fetchAllAssociative(
            "SELECT id_animal, codigo_identificacion, nombre, sexo,
                    MONTHS_BETWEEN(SYSDATE, fecha_nacimiento) AS meses
               FROM ANIMAL WHERE estado = 'activo' ORDER BY codigo_identificacion"
        ) as $a) {
            $m = $a['MESES'] !== null ? (float) $a['MESES'] : null;
            if ($m === null) { $sinFecha++; }
            $g = $m === null ? 'ADULTOS' : ($m < 3 ? 'CRIAS' : ($m <= 12 ? 'JOVENES' : 'ADULTOS'));
            $grupos[$g]++;
            $nombre = trim((string) $a['NOMBRE']);
            $animales[] = [
                'id' => (int) $a['ID_ANIMAL'], 'codigo' => $a['CODIGO_IDENTIFICACION'],
                'nombre' => ($nombre === '' || preg_match('/^[.\-_ ]+$/', $nombre)) ? null : $nombre,
                'sexo' => $a['SEXO'], 'grupo' => $g, 'meses' => $m !== null ? (int) floor($m) : null,
            ];
        }
        $sug['_INVENTARIO'] = [
            'totalAnimales' => count($animales),
            'grupos'        => $grupos,
            'sinFecha'      => $sinFecha,
            'animales'      => $animales,
        ];

        // FAMACHA: animales cuya última evaluación es 1 o 2 (Tabla 24)
        $fam = $this->ultimoPorAnimal('FAMACHA', 'puntuacion', 'fecha_evaluacion');
        if ($fam['total'] > 0) {
            $sug['FAMACHA'] = [
                'nEvaluados' => $fam['total'],
                'nHallazgo'  => $fam['cumple'],
                'info' => sprintf('Desde el módulo FAMACHA: %d de %d animales con calificación 1-2', $fam['cumple'], $fam['total']),
            ];
        }

        // CONDICIÓN CORPORAL: animales cuyo último pesaje tiene CC 3-4 (Tabla 21)
        $cc = $this->ultimoPorAnimal('PESAJE', 'condicion_corporal', 'fecha_pesaje', [3, 4]);
        if ($cc['total'] > 0) {
            $sug['CONDICION_CORPORAL'] = [
                'nEvaluados' => $cc['total'],
                'nHallazgo'  => $cc['cumple'],
                'info' => sprintf('Desde el módulo de Pesaje: %d de %d animales con CC 3-4', $cc['cumple'], $cc['total']),
            ];
        }

        // SALUD: registros recientes (12 meses) como referencia informativa
        foreach ([
            'LESIONES'      => "tipo_registro = 'diagnostico'",
            'MASTITIS'      => "LOWER(enfermedad_diagnostico) LIKE '%mastitis%'",
            'ECTOPARASITOS' => "tipo_registro = 'desparasitacion' OR LOWER(enfermedad_diagnostico) LIKE '%parasit%'",
        ] as $codigo => $cond) {
            $n = (int) $this->connection->fetchOne(
                "SELECT COUNT(*) FROM SALUD
                  WHERE fecha_aplicacion >= ADD_MONTHS(SYSDATE, -12) AND ({$cond})"
            );
            $sug[$codigo] = ['info' => "{$n} registro(s) relacionados en Salud (últimos 12 meses)"];
        }

        return $this->json(['data' => $sug]);
    }

    // ------------------------------------------------------------------
    // Crear evaluación (calcula puntajes y clasificación)
    // ------------------------------------------------------------------
    #[Route('', name: 'api_bienestar_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $in = $this->leerPayload($request);
        if (isset($in['error'])) {
            return $this->json(['error' => $in['error']], Response::HTTP_BAD_REQUEST);
        }
        $r = $this->bienestar->calcular($in['detalles'], (bool) $in['rspp'], (bool) $in['asi']);

        $user = $this->getUser();
        $uReg = $user instanceof User ? $user->getId() : 1;

        $this->connection->beginTransaction();
        try {
            $this->connection->executeStatement(
                "INSERT INTO EVALUACION_BIENESTAR
                   (especie, fecha_evaluacion, tipo_productor, sistema_productivo,
                    num_animales, tamano_muestra, tiene_rspp, tiene_asi,
                    punt_recursos, punt_animal, punt_gestion, punt_total,
                    clasificacion, observaciones, evaluadores, estado,
                    inv_crias, inv_jovenes, inv_adultos, mue_crias, mue_jovenes, mue_adultos, animales_muestra,
                    rspp_estado, rspp_numero, rspp_fecha, rspp_vence, rspp_checks, rspp_obs,
                    asi_estado, asi_numero, asi_fecha, asi_vence, asi_checks, asi_obs,
                    usuario_registro)
                 VALUES
                   (:esp, TO_DATE(:fec,'YYYY-MM-DD'), :tp, :sis, :na, :ms, :rspp, :asi,
                    :pr, :pa, :pg, :pt, :clas, :obs, :evs, :est,
                    :ic, :ij, :ia, :mc, :mj, :ma, :am,
                    :re, :rn, TO_DATE(:rf,'YYYY-MM-DD'), TO_DATE(:rv,'YYYY-MM-DD'), :rc, :ro,
                    :ae, :an, TO_DATE(:af,'YYYY-MM-DD'), TO_DATE(:av,'YYYY-MM-DD'), :ac, :ao,
                    :ur)",
                $this->paramsCabecera($in, $r) + ['esp' => $in['especie'], 'ur' => $uReg]
            );
            $idEval = (int) $this->connection->fetchOne(
                "SELECT id_evaluacion FROM EVALUACION_BIENESTAR
                  WHERE usuario_registro = :ur ORDER BY id_evaluacion DESC FETCH FIRST 1 ROWS ONLY",
                ['ur' => $uReg]
            );

            $this->insertarDetalle($idEval, $in['detalles']);
            $this->connection->commit();
        } catch (\Doctrine\DBAL\Exception $e) {
            $this->connection->rollBack();
            return $this->errorOracle($e);
        }

        try {
            $this->auditoria->registrar(
                tabla: 'EVALUACION_BIENESTAR',
                operacion: 'CREAR',
                idRegistro: $idEval,
                descripcion: "Evaluación de bienestar {$r['clasificacion']} ({$r['puntTotal']}%) - {$in['estado']}",
            );
        } catch (\Throwable) {}

        return $this->json([
            'success' => true,
            'message' => 'Evaluación de bienestar registrada',
            'data'    => ['idEvaluacion' => $idEval] + $r,
        ], Response::HTTP_CREATED);
    }

    // ------------------------------------------------------------------
    // Actualizar evaluación (borradores que se completan en varias visitas)
    // ------------------------------------------------------------------
    #[Route('/{id}', name: 'api_bienestar_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $existe = $this->connection->fetchOne('SELECT 1 FROM EVALUACION_BIENESTAR WHERE id_evaluacion = :id', ['id' => $id]);
        if (!$existe) {
            return $this->json(['error' => 'Evaluación no encontrada'], Response::HTTP_NOT_FOUND);
        }

        $in = $this->leerPayload($request);
        if (isset($in['error'])) {
            return $this->json(['error' => $in['error']], Response::HTTP_BAD_REQUEST);
        }
        $r = $this->bienestar->calcular($in['detalles'], (bool) $in['rspp'], (bool) $in['asi']);

        $this->connection->beginTransaction();
        try {
            $this->connection->executeStatement(
                "UPDATE EVALUACION_BIENESTAR SET
                    fecha_evaluacion = TO_DATE(:fec,'YYYY-MM-DD'), tipo_productor = :tp,
                    sistema_productivo = :sis, num_animales = :na, tamano_muestra = :ms,
                    tiene_rspp = :rspp, tiene_asi = :asi,
                    punt_recursos = :pr, punt_animal = :pa, punt_gestion = :pg, punt_total = :pt,
                    clasificacion = :clas, observaciones = :obs, evaluadores = :evs, estado = :est,
                    inv_crias = :ic, inv_jovenes = :ij, inv_adultos = :ia,
                    mue_crias = :mc, mue_jovenes = :mj, mue_adultos = :ma, animales_muestra = :am,
                    rspp_estado = :re, rspp_numero = :rn, rspp_fecha = TO_DATE(:rf,'YYYY-MM-DD'),
                    rspp_vence = TO_DATE(:rv,'YYYY-MM-DD'), rspp_checks = :rc, rspp_obs = :ro,
                    asi_estado = :ae, asi_numero = :an, asi_fecha = TO_DATE(:af,'YYYY-MM-DD'),
                    asi_vence = TO_DATE(:av,'YYYY-MM-DD'), asi_checks = :ac, asi_obs = :ao,
                    fecha_modificacion = CURRENT_TIMESTAMP
                  WHERE id_evaluacion = :id",
                $this->paramsCabecera($in, $r) + ['id' => $id]
            );
            // El detalle se reemplaza completo; las fotos cuelgan del indicador y se conservan.
            $this->connection->executeStatement('DELETE FROM EVAL_BIENESTAR_DETALLE WHERE id_evaluacion = :id', ['id' => $id]);
            $this->insertarDetalle($id, $in['detalles']);
            $this->connection->commit();
        } catch (\Doctrine\DBAL\Exception $e) {
            $this->connection->rollBack();
            return $this->errorOracle($e);
        }

        try {
            $this->auditoria->registrar(
                tabla: 'EVALUACION_BIENESTAR',
                operacion: 'ACTUALIZAR',
                idRegistro: $id,
                descripcion: "Evaluación de bienestar {$r['clasificacion']} ({$r['puntTotal']}%) - {$in['estado']}",
            );
        } catch (\Throwable) {}

        return $this->json([
            'success' => true,
            'message' => 'Evaluación de bienestar actualizada',
            'data'    => ['idEvaluacion' => $id] + $r,
        ]);
    }

    // ------------------------------------------------------------------
    // Eliminar evaluación (detalle y fotos caen por ON DELETE CASCADE;
    // los archivos en disco se borran explícitamente)
    // ------------------------------------------------------------------
    #[Route('/{id}', name: 'api_bienestar_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id): JsonResponse
    {
        $rutas = $this->connection->fetchFirstColumn(
            'SELECT ruta_archivo FROM EVAL_BIENESTAR_FOTO WHERE id_evaluacion = :id', ['id' => $id]
        );
        $antes = $this->connection->fetchAssociative(
            "SELECT TO_CHAR(fecha_evaluacion, 'YYYY-MM-DD') AS fecha, evaluadores, estado FROM EVALUACION_BIENESTAR WHERE id_evaluacion = :id", ['id' => $id]
        ) ?: [];
        try {
            $this->connection->executeStatement(
                'DELETE FROM EVALUACION_BIENESTAR WHERE id_evaluacion = :id',
                ['id' => $id]
            );
        } catch (\Throwable) {
            return $this->json(['error' => 'Error al eliminar la evaluación.'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }
        foreach ($rutas as $ruta) {
            $abs = $this->uploadsDir() . '/' . $ruta;
            if (is_file($abs)) { @unlink($abs); }
        }
        @rmdir($this->uploadsDir() . '/bienestar/' . $id);

        try {
            $this->auditoria->registrar(tabla: 'EVALUACION_BIENESTAR', operacion: 'ELIMINAR', idRegistro: $id,
                descripcion: 'Eliminación de la evaluación de bienestar del ' . ($antes['FECHA'] ?? '?'), datosAnt: $antes);
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Evaluación eliminada']);
    }

    // ------------------------------------------------------------------
    // Fotos de evidencia (por indicador o generales de la visita)
    // ------------------------------------------------------------------
    #[Route('/{id}/foto', name: 'api_bienestar_foto_upload', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function subirFoto(int $id, Request $request): JsonResponse
    {
        $existe = $this->connection->fetchOne('SELECT 1 FROM EVALUACION_BIENESTAR WHERE id_evaluacion = :id', ['id' => $id]);
        if (!$existe) {
            return $this->json(['error' => 'Evaluación no encontrada'], Response::HTTP_NOT_FOUND);
        }

        $idInd = $request->request->get('idIndicador');
        $idInd = $idInd !== null && $idInd !== '' ? (int) $idInd : null;
        $descripcion = $request->request->get('descripcion');
        $documento = strtoupper((string) $request->request->get('documento', ''));
        $documento = in_array($documento, ['RSPP', 'ASI'], true) ? $documento : null;
        $file = $request->files->get('file');

        if ($idInd !== null && !$this->connection->fetchOne(
            'SELECT 1 FROM BIENESTAR_INDICADOR_CAT WHERE id_indicador = :i', ['i' => $idInd]
        )) {
            return $this->json(['error' => 'Indicador inválido'], Response::HTTP_BAD_REQUEST);
        }
        if (!$file) {
            return $this->json(['error' => 'No se recibió el archivo'], Response::HTTP_BAD_REQUEST);
        }
        if (!($ext = Imagen::extensionDeArchivo($file->getPathname()))) {
            return $this->json(['error' => 'El archivo debe ser una foto (JPG, PNG, WebP o HEIC)'], Response::HTTP_BAD_REQUEST);
        }

        $dirRel = 'bienestar/' . $id;
        $dirAbs = $this->uploadsDir() . '/' . $dirRel;
        if (!is_dir($dirAbs) && !mkdir($dirAbs, 0775, true) && !is_dir($dirAbs)) {
            return $this->json(['error' => 'No se pudo crear el directorio de subidas'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $nombre = uniqid(($documento ?? $idInd ?? 'general') . '_', true) . '.' . $ext;
        try {
            $file->move($dirAbs, $nombre);
        } catch (\Throwable) {
            return $this->json(['error' => 'Error al guardar la imagen'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $this->connection->executeStatement(
            "INSERT INTO EVAL_BIENESTAR_FOTO (id_evaluacion, id_indicador, ruta_archivo, descripcion, documento)
             VALUES (:ie, :ind, :ruta, :desc, :doc)",
            ['ie' => $id, 'ind' => $documento ? null : $idInd, 'ruta' => $dirRel . '/' . $nombre,
             'desc' => $descripcion ?: null, 'doc' => $documento]
        );
        $idFoto = (int) $this->connection->fetchOne(
            "SELECT id_foto FROM EVAL_BIENESTAR_FOTO WHERE id_evaluacion = :ie ORDER BY id_foto DESC FETCH FIRST 1 ROWS ONLY",
            ['ie' => $id]
        );

        return $this->json([
            'success' => true,
            'data' => ['idFoto' => $idFoto, 'idIndicador' => $documento ? null : $idInd, 'descripcion' => $descripcion ?: null, 'documento' => $documento],
        ], Response::HTTP_CREATED);
    }

    #[Route('/foto/{idFoto}', name: 'api_bienestar_foto_get', methods: ['GET'], requirements: ['idFoto' => '\d+'])]
    public function verFoto(int $idFoto): Response
    {
        $ruta = $this->connection->fetchOne('SELECT ruta_archivo FROM EVAL_BIENESTAR_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        if (!$ruta) {
            return $this->json(['error' => 'Foto no encontrada'], Response::HTTP_NOT_FOUND);
        }
        $abs = $this->uploadsDir() . '/' . $ruta;
        if (!is_file($abs)) {
            return $this->json(['error' => 'Archivo no disponible'], Response::HTTP_NOT_FOUND);
        }

        return new BinaryFileResponse($abs);
    }

    #[Route('/foto/{idFoto}', name: 'api_bienestar_foto_delete', methods: ['DELETE'], requirements: ['idFoto' => '\d+'])]
    public function eliminarFoto(int $idFoto): JsonResponse
    {
        $ruta = $this->connection->fetchOne('SELECT ruta_archivo FROM EVAL_BIENESTAR_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        if (!$ruta) {
            return $this->json(['error' => 'Foto no encontrada'], Response::HTTP_NOT_FOUND);
        }
        $this->connection->executeStatement('DELETE FROM EVAL_BIENESTAR_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        $abs = $this->uploadsDir() . '/' . $ruta;
        if (is_file($abs)) { @unlink($abs); }

        return $this->json(['success' => true]);
    }

    // ------------------------------------------------------------------
    // Helpers
    // ------------------------------------------------------------------

    /**
     * Lee y valida el cuerpo de create/update. Devuelve ['error' => ...] si no es válido.
     */
    private function leerPayload(Request $request): array
    {
        $data      = json_decode($request->getContent(), true) ?? [];
        $detalleIn = $data['detalle'] ?? [];
        $estado    = strtoupper($data['estado'] ?? 'FINALIZADA');

        if (!is_array($detalleIn) || count($detalleIn) === 0) {
            return ['error' => 'Debe enviar el detalle de indicadores'];
        }
        if (!in_array($estado, self::ESTADOS, true)) {
            $estado = 'FINALIZADA';
        }

        // Catálogo indexado por id para validar y conocer el tipo de medida.
        $cat = [];
        foreach ($this->connection->fetchAllAssociative(
            'SELECT id_indicador, codigo, nombre, tipo_medida, por_zona FROM BIENESTAR_INDICADOR_CAT'
        ) as $r) {
            $cat[(int) $r['ID_INDICADOR']] = $r;
        }

        $detalles = [];
        foreach ($detalleIn as $d) {
            $idInd  = (int) ($d['idIndicador'] ?? 0);
            if (!isset($cat[$idInd])) {
                return ['error' => "Indicador inválido: {$idInd}"];
            }
            $aplica  = !array_key_exists('aplica', $d) || $d['aplica'];
            // Un borrador puede dejar indicadores sin calificar (puntaje null)
            $puntaje = isset($d['puntaje']) && $d['puntaje'] !== '' ? (int) $d['puntaje'] : null;
            if ($aplica && $puntaje === null && $estado === 'FINALIZADA') {
                return ['error' => "Falta calificar «{$cat[$idInd]['NOMBRE']}». Guárdala como borrador o califícalo."];
            }
            if ($aplica && $puntaje !== null && !in_array($puntaje, [0, 20, 55, 100], true)) {
                return ['error' => 'puntaje debe ser 0, 20, 55 o 100'];
            }
            $nEval = isset($d['nEvaluados']) && $d['nEvaluados'] !== '' ? max(0, (int) $d['nEvaluados']) : null;
            $nHall = isset($d['nHallazgo'])  && $d['nHallazgo']  !== '' ? max(0, (int) $d['nHallazgo'])  : null;
            // Indicadores por zona: el total del ICA es la suma de corrales y potreros
            $zonas = array_fill_keys(array_keys(self::COLS_ZONA), null);
            if ($cat[$idInd]['POR_ZONA'] && is_array($d['zonas'] ?? null)) {
                foreach ($zonas as $k => $_) {
                    $v = $d['zonas'][$k] ?? null;
                    $zonas[$k] = $v !== null && $v !== '' ? max(0, (int) $v) : null;
                }
                foreach (['Corral' => 'corrales', 'Potrero' => 'potreros'] as $z => $nombreZona) {
                    if ($zonas["hall$z"] !== null && $zonas["hall$z"] > ($zonas["eval$z"] ?? 0)) {
                        return ['error' => "En «{$cat[$idInd]['NOMBRE']}» ({$nombreZona}) el conteo no puede superar el total revisado"];
                    }
                }
                $suma = fn($a, $b) => $a === null && $b === null ? null : (int) $a + (int) $b;
                if (array_filter($zonas, fn($v) => $v !== null)) {
                    $nEval = $suma($zonas['evalCorral'], $zonas['evalPotrero']);
                    $nHall = $suma($zonas['hallCorral'], $zonas['hallPotrero']);
                }
            }
            if ($nEval !== null && $nHall !== null && $nHall > $nEval) {
                return ['error' => "En «{$cat[$idInd]['NOMBRE']}» el conteo no puede superar el total evaluado"];
            }
            $detalles[] = [
                'idIndicador' => $idInd,
                'tipoMedida'  => $cat[$idInd]['TIPO_MEDIDA'],
                'codigo'      => $cat[$idInd]['CODIGO'],
                'nombre'      => $cat[$idInd]['NOMBRE'],
                'puntaje'     => $puntaje,
                'aplica'      => $aplica,
                'soporteDoc'  => $d['soporteDoc'] ?? null,
                'observacion' => isset($d['observacion']) ? mb_substr((string) $d['observacion'], 0, 500) : null,
                'nEvaluados'  => $nEval,
                'nHallazgo'   => $nHall,
                'zonas'       => $zonas,
            ];
        }

        // RSPP y ASI: el estado manda; "tieneRspp/tieneAsi" solo para clientes viejos.
        $doc = function (string $p) use ($data): array {
            $estado = strtoupper((string) ($data[$p . 'Estado'] ?? ''));
            if (!in_array($estado, self::ESTADOS_DOC, true)) {
                $estado = !empty($data['tiene' . ucfirst($p)]) ? 'VIGENTE' : 'NO_SABE';
            }
            $fecha = fn($k) => isset($data[$k]) && preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $data[$k]) ? $data[$k] : null;
            $checks = array_filter(array_map(fn($c) => preg_replace('/[^A-Z0-9_]/', '', strtoupper((string) $c)), (array) ($data[$p . 'Checks'] ?? [])));
            return [
                'estado' => $estado,
                'numero' => isset($data[$p . 'Numero']) ? (mb_substr(trim((string) $data[$p . 'Numero']), 0, 60) ?: null) : null,
                'fecha'  => $fecha($p . 'Fecha'),
                'vence'  => $fecha($p . 'Vence'),
                'checks' => $checks ? mb_substr(implode(',', array_unique($checks)), 0, 400) : null,
                'obs'    => isset($data[$p . 'Obs']) ? (mb_substr(trim((string) $data[$p . 'Obs']), 0, 500) ?: null) : null,
            ];
        };
        $rspp = $doc('rspp');
        $asi  = $doc('asi');
        $entero = fn($k) => isset($data[$k]) && $data[$k] !== '' && $data[$k] !== null ? max(0, (int) $data[$k]) : null;
        $muestra = array_values(array_unique(array_filter(array_map('intval', (array) ($data['animalesMuestra'] ?? [])))));

        return [
            'rsppDoc'   => $rspp,
            'asiDoc'    => $asi,
            'grupos'    => [
                'ic' => $entero('invCrias'), 'ij' => $entero('invJovenes'), 'ia' => $entero('invAdultos'),
                'mc' => $entero('mueCrias'), 'mj' => $entero('mueJovenes'), 'ma' => $entero('mueAdultos'),
                'am' => $muestra ? mb_substr(implode(',', $muestra), 0, 4000) : null,
            ],
            'especie'   => strtoupper($data['especie'] ?? 'CAPRINO'),
            'fecha'     => $data['fechaEvaluacion']   ?? date('Y-m-d'),
            'tipoProd'  => $data['tipoProductor']     ?? null,
            'sistema'   => $data['sistemaProductivo'] ?? null,
            'numAnim'   => $data['numAnimales']       ?? null,
            'muestra'   => $data['tamanoMuestra']     ?? null,
            'rspp'      => $rspp['estado'] === 'VIGENTE' ? 1 : 0,
            'asi'       => $asi['estado'] === 'VIGENTE' ? 1 : 0,
            'obs'       => $data['observaciones']     ?? null,
            'evaluadores' => isset($data['evaluadores']) ? (mb_substr(trim((string) $data['evaluadores']), 0, 400) ?: null) : null,
            'estado'    => $estado,
            'detalles'  => $detalles,
        ];
    }

    private function paramsCabecera(array $in, array $r): array
    {
        return [
            'fec' => $in['fecha'], 'tp' => $in['tipoProd'], 'sis' => $in['sistema'],
            'na' => $in['numAnim'], 'ms' => $in['muestra'], 'rspp' => $in['rspp'], 'asi' => $in['asi'],
            'pr' => $r['puntRecursos'], 'pa' => $r['puntAnimal'], 'pg' => $r['puntGestion'],
            'pt' => $r['puntTotal'], 'clas' => $r['clasificacion'], 'obs' => $in['obs'],
            'evs' => $in['evaluadores'], 'est' => $in['estado'],
            're' => $in['rsppDoc']['estado'], 'rn' => $in['rsppDoc']['numero'], 'rf' => $in['rsppDoc']['fecha'],
            'rv' => $in['rsppDoc']['vence'], 'rc' => $in['rsppDoc']['checks'], 'ro' => $in['rsppDoc']['obs'],
            'ae' => $in['asiDoc']['estado'], 'an' => $in['asiDoc']['numero'], 'af' => $in['asiDoc']['fecha'],
            'av' => $in['asiDoc']['vence'], 'ac' => $in['asiDoc']['checks'], 'ao' => $in['asiDoc']['obs'],
        ] + $in['grupos'];
    }

    private function insertarDetalle(int $idEval, array $detalles): void
    {
        foreach ($detalles as $d) {
            $this->connection->executeStatement(
                "INSERT INTO EVAL_BIENESTAR_DETALLE
                   (id_evaluacion, id_indicador, puntaje, aplica, soporte_doc, observacion, n_evaluados, n_hallazgo,
                    n_eval_corral, n_hall_corral, n_eval_potrero, n_hall_potrero)
                 VALUES (:ie, :ind, :pun, :ap, :sd, :ob, :ne, :nh, :zec, :zhc, :zep, :zhp)",
                [
                    'ie' => $idEval, 'ind' => $d['idIndicador'],
                    'pun' => $d['aplica'] ? $d['puntaje'] : null,
                    'ap' => $d['aplica'] ? 1 : 0,
                    'sd' => $d['soporteDoc'], 'ob' => $d['observacion'],
                    'ne' => $d['nEvaluados'], 'nh' => $d['nHallazgo'],
                    'zec' => $d['zonas']['evalCorral'], 'zhc' => $d['zonas']['hallCorral'],
                    'zep' => $d['zonas']['evalPotrero'], 'zhp' => $d['zonas']['hallPotrero'],
                ]
            );
        }
    }

    private function errorOracle(\Doctrine\DBAL\Exception $e): JsonResponse
    {
        $msg = $e->getPrevious()?->getMessage() ?? $e->getMessage();
        preg_match('/ORA-\d+:\s*(.*?)(?:\nORA-|\z)/s', $msg, $m);
        return $this->json(['error' => trim($m[1] ?? $msg)], Response::HTTP_UNPROCESSABLE_ENTITY);
    }

    /**
     * Cuenta animales según el último registro de una tabla por animal.
     * Devuelve ['total' => N, 'cumple' => M] donde "cumple" son los que
     * tienen el valor de $col dentro de $valoresOk (por defecto 1 o 2).
     */
    private function ultimoPorAnimal(string $tabla, string $col, string $colFecha, array $valoresOk = [1, 2]): array
    {
        $in = implode(',', array_map('intval', $valoresOk));
        $sql = "SELECT COUNT(*) AS total,
                       SUM(CASE WHEN u.val IN ({$in}) THEN 1 ELSE 0 END) AS cumple
                  FROM (
                        SELECT id_animal, {$col} AS val,
                               ROW_NUMBER() OVER (PARTITION BY id_animal ORDER BY {$colFecha} DESC) rn
                          FROM {$tabla}
                         WHERE {$col} IS NOT NULL
                       ) u
                 WHERE u.rn = 1";
        $row = $this->connection->fetchAssociative($sql);

        return [
            'total'  => (int) ($row['TOTAL'] ?? 0),
            'cumple' => (int) ($row['CUMPLE'] ?? 0),
        ];
    }

    private function mapIndicador(array $r): array
    {
        $num = fn($v) => $v !== null ? (float) $v : null;
        return [
            'idIndicador'       => (int) $r['ID_INDICADOR'],
            'codigo'            => $r['CODIGO'],
            'nombre'            => $r['NOMBRE'],
            'tipoMedida'        => $r['TIPO_MEDIDA'],
            'soloConfinamiento' => (bool) $r['SOLO_CONFINAMIENTO'],
            'esDocumental'      => (bool) $r['ES_DOCUMENTAL'],
            'esBinario'         => (bool) $r['ES_BINARIO'],
            'fuenteModulo'      => $r['FUENTE_MODULO'],
            'orden'             => (int) $r['ORDEN'],
            'referencia'        => $r['REFERENCIA'],
            'pregunta'          => $r['PREGUNTA'],
            'metodo'            => $r['METODO'],
            'criterios'         => [
                100 => $r['CRIT_100'],
                55  => $r['CRIT_55'],
                20  => $r['CRIT_20'],
                0   => $r['CRIT_0'],
            ],
            'medicion'          => $r['MEDICION'],
            'cortes'            => [100 => $num($r['CORTE_100']), 55 => $num($r['CORTE_55']), 20 => $num($r['CORTE_20'])],
            'unidad'            => $r['UNIDAD'],
            'porZona'           => (bool) $r['POR_ZONA'],
        ];
    }

    private function mapFoto(array $r): array
    {
        return [
            'idFoto'      => (int) $r['ID_FOTO'],
            'idIndicador' => $r['ID_INDICADOR'] !== null ? (int) $r['ID_INDICADOR'] : null,
            'descripcion' => $r['DESCRIPCION'],
            'documento'   => $r['DOCUMENTO'] ?? null,
            'fecha'       => $r['FECHA_REGISTRO'],
        ];
    }

    private function mapDoc(array $r, string $p): array
    {
        return [
            'estado' => $r[$p . '_ESTADO'] ?? ((bool) $r['TIENE_' . $p] ? 'VIGENTE' : 'NO_SABE'),
            'numero' => $r[$p . '_NUMERO'] ?? null,
            'fecha'  => $r[$p . '_FECHA'] ?? null,
            'vence'  => $r[$p . '_VENCE'] ?? null,
            'checks' => !empty($r[$p . '_CHECKS']) ? explode(',', $r[$p . '_CHECKS']) : [],
            'obs'    => $r[$p . '_OBS'] ?? null,
        ];
    }

    private function mapPuntaje(array $r): array
    {
        return [
            'tipoMedida' => $r['TIPO_MEDIDA'],
            'puntaje'    => $r['PUNTAJE'] !== null ? (int) $r['PUNTAJE'] : null,
            'aplica'     => (bool) $r['APLICA'],
        ];
    }

    private function mapCabecera(array $r): array
    {
        $int = fn($v) => $v !== null ? (int) $v : null;
        return [
            'id'                => (int) $r['ID_EVALUACION'],
            'especie'           => $r['ESPECIE'],
            'fechaEvaluacion'   => $r['FECHA_EVALUACION'],
            'tipoProductor'     => $r['TIPO_PRODUCTOR'],
            'sistemaProductivo' => $r['SISTEMA_PRODUCTIVO'],
            'numAnimales'       => $r['NUM_ANIMALES'] !== null ? (int) $r['NUM_ANIMALES'] : null,
            'tamanoMuestra'     => $r['TAMANO_MUESTRA'] !== null ? (int) $r['TAMANO_MUESTRA'] : null,
            'tieneRspp'         => (bool) $r['TIENE_RSPP'],
            'tieneAsi'          => (bool) $r['TIENE_ASI'],
            'puntRecursos'      => $r['PUNT_RECURSOS'] !== null ? (float) $r['PUNT_RECURSOS'] : null,
            'puntAnimal'        => $r['PUNT_ANIMAL'] !== null ? (float) $r['PUNT_ANIMAL'] : null,
            'puntGestion'       => $r['PUNT_GESTION'] !== null ? (float) $r['PUNT_GESTION'] : null,
            'puntTotal'         => $r['PUNT_TOTAL'] !== null ? (float) $r['PUNT_TOTAL'] : null,
            'clasificacion'     => $r['CLASIFICACION'],
            'evaluadores'       => $r['EVALUADORES'] ?? null,
            'estado'            => $r['ESTADO'] ?? 'FINALIZADA',
            'numFotos'          => isset($r['NUM_FOTOS']) ? (int) $r['NUM_FOTOS'] : null,
            'grupos'            => [
                'inventario' => ['CRIAS' => $int($r['INV_CRIAS'] ?? null), 'JOVENES' => $int($r['INV_JOVENES'] ?? null), 'ADULTOS' => $int($r['INV_ADULTOS'] ?? null)],
                'muestra'    => ['CRIAS' => $int($r['MUE_CRIAS'] ?? null), 'JOVENES' => $int($r['MUE_JOVENES'] ?? null), 'ADULTOS' => $int($r['MUE_ADULTOS'] ?? null)],
            ],
            'animalesMuestra'   => !empty($r['ANIMALES_MUESTRA']) ? array_map('intval', explode(',', $r['ANIMALES_MUESTRA'])) : [],
            'rspp'              => $this->mapDoc($r, 'RSPP'),
            'asi'               => $this->mapDoc($r, 'ASI'),
        ];
    }
}
