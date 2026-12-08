<?php

namespace App\Controller;

use App\Entity\User;
use App\Doctrine\TextoLargo;
use App\Service\AuditoriaService;
use App\Service\Imagen;
use App\Service\Miniatura;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

#[Route('/api/animales')]
class AnimalController extends AbstractController
{
    /** Estado productivo de la hembra (complementa al estado general). */
    public const ESTADOS_PRODUCTIVOS = ['produccion', 'seca', 'prenada', 'cabretona', 'cabrita'];

    public const PROPOSITOS = ['Leche', 'Carne', 'Doble propósito', 'Reproducción', 'Cría'];

    /** Último peso registrado en Pesaje. */
    private const SQL_PESO_ACTUAL = '(SELECT p.peso_kg FROM PESAJE p WHERE p.id_animal = a.id_animal
                          ORDER BY p.fecha_pesaje DESC, p.id_pesaje DESC FETCH FIRST 1 ROWS ONLY) AS peso_actual';

    /** Fecha de ingreso y padres: la chapeta del padre registrado o, si no lo está, el código anotado. */
    private const SQL_ORIGEN = "TO_CHAR(a.fecha_ingreso, 'YYYY-MM-DD') AS ingreso,
                          (SELECT MAX(g.id_padre) FROM GENEALOGIA g WHERE g.id_animal = a.id_animal) AS id_padre,
                          (SELECT MAX(g.id_madre) FROM GENEALOGIA g WHERE g.id_animal = a.id_animal) AS id_madre,
                          NVL((SELECT NVL(NVL(MAX(p.chapeta_nueva), MAX(p.chapeta_vieja)), MAX(p.codigo_identificacion))
                                 FROM GENEALOGIA g JOIN ANIMAL p ON p.id_animal = g.id_padre WHERE g.id_animal = a.id_animal), a.padre_ref) AS codigo_padre,
                          NVL((SELECT NVL(NVL(MAX(m.chapeta_nueva), MAX(m.chapeta_vieja)), MAX(m.codigo_identificacion))
                                 FROM GENEALOGIA g JOIN ANIMAL m ON m.id_animal = g.id_madre WHERE g.id_animal = a.id_animal), a.madre_ref) AS codigo_madre";

    public function __construct(
        private Connection $connection,
        private AuditoriaService $auditoria,
    ) {}

    #[Route('', name: 'api_animales_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $sexo   = $request->query->get('sexo');
        $estado = $request->query->get('estado');

        $sql    = "SELECT a.id_animal, a.codigo_identificacion, a.chapeta_nueva, a.chapeta_vieja,
                          a.nombre, a.fecha_nacimiento,
                          a.sexo, a.id_raza, r.nombre_raza, a.color_pelaje,
                          a.peso_nacimiento_kg, a.estado, a.motivo_estado, a.fecha_cambio_estado,
                          a.estado_productivo, a.id_corral, c.nombre AS nombre_corral, c.tipo AS tipo_corral, c.lote AS lote_corral,
                          a.foto_url, a.proposito, " . TextoLargo::sql('a.observaciones') . ', ' . self::SQL_ORIGEN . ", " . self::SQL_PESO_ACTUAL . "
                   FROM ANIMAL a
                   LEFT JOIN RAZA r ON a.id_raza = r.id_raza
                   LEFT JOIN CORRAL c ON a.id_corral = c.id_corral
                   WHERE 1=1";
        $params = [];

        if ($sexo) {
            $sql .= ' AND a.sexo = :sexo';
            $params['sexo'] = $sexo;
        }
        if ($estado === 'todos') {
            // también los muertos
        } elseif ($estado) {
            $sql .= ' AND a.estado = :estado';
            $params['estado'] = $estado;
        } else {
            $sql .= " AND a.estado != 'muerto'";
        }

        $sql .= ' ORDER BY a.codigo_identificacion';

        $rows = TextoLargo::completar($this->connection, $this->connection->fetchAllAssociative($sql, $params), 'ANIMAL', 'id_animal');

        // Fotos de cada cabra para el carrusel de la lista (la principal primero)
        $fotos = [];
        foreach ($this->connection->fetchAllAssociative(
            'SELECT f.id_animal, f.tipo_vista, f.ruta FROM ANIMAL_FOTO f JOIN ANIMAL a ON a.id_animal = f.id_animal
              ORDER BY f.id_animal, CASE WHEN f.ruta = a.foto_url THEN 0 ELSE 1 END, f.id_foto'
        ) as $f) {
            $fotos[(int) $f['ID_ANIMAL']][] = ['url' => $f['RUTA'], 'tipoVista' => $f['TIPO_VISTA']];
        }

        $data = array_map(fn($row) => [
            'id'             => (int) $row['ID_ANIMAL'],
            'codigo'         => $row['CODIGO_IDENTIFICACION'],
            'chapetaNueva'   => $row['CHAPETA_NUEVA'],
            'chapetaVieja'   => $row['CHAPETA_VIEJA'],
            'nombre'         => $row['NOMBRE'],
            'fechaNacimiento'=> $row['FECHA_NACIMIENTO'],
            'sexo'           => $row['SEXO'],
            'idRaza'         => (int) $row['ID_RAZA'],
            'nombreRaza'     => $row['NOMBRE_RAZA'],
            'colorPelaje'    => $row['COLOR_PELAJE'],
            'pesoNacimiento' => $row['PESO_NACIMIENTO_KG'] !== null ? (float) $row['PESO_NACIMIENTO_KG'] : null,
            'estado'         => $row['ESTADO'],
            'motivoEstado'   => $row['MOTIVO_ESTADO'],
            'fechaCambioEstado' => $row['FECHA_CAMBIO_ESTADO'],
            'estadoProductivo'  => $row['ESTADO_PRODUCTIVO'],
            'idCorral'       => $row['ID_CORRAL'] !== null ? (int) $row['ID_CORRAL'] : null,
            'nombreCorral'   => $row['NOMBRE_CORRAL'],
            'tipoCorral'     => $row['TIPO_CORRAL'],
            'loteCorral'     => $row['LOTE_CORRAL'],
            'observaciones'  => $row['OBSERVACIONES'],
            'fotoUrl'        => $row['FOTO_URL'],
            'proposito'      => $row['PROPOSITO'],
            'pesoActual'     => $row['PESO_ACTUAL'] !== null ? (float) $row['PESO_ACTUAL'] : null,
            'fechaIngreso'   => $row['INGRESO'],
            'codigoPadre'    => $row['CODIGO_PADRE'],
            'codigoMadre'    => $row['CODIGO_MADRE'],
            'idPadre'        => $row['ID_PADRE'] !== null ? (int) $row['ID_PADRE'] : null,
            'idMadre'        => $row['ID_MADRE'] !== null ? (int) $row['ID_MADRE'] : null,
            'fotos'          => $fotos[(int) $row['ID_ANIMAL']] ?? [],
        ], $rows);

        return $this->json(['data' => $data]);
    }

    #[Route('/{id}', name: 'api_animales_show', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function show(int $id): JsonResponse
    {
        $row = $this->connection->fetchAssociative(
            'SELECT a.*, r.nombre_raza, c.nombre AS nombre_corral, c.tipo AS tipo_corral, c.lote AS lote_corral, ' . self::SQL_ORIGEN . ', ' . self::SQL_PESO_ACTUAL . '
             FROM ANIMAL a
             LEFT JOIN RAZA r ON a.id_raza = r.id_raza
             LEFT JOIN CORRAL c ON a.id_corral = c.id_corral
             WHERE a.id_animal = :id',
            ['id' => $id]
        );

        if (!$row) {
            return $this->json(['error' => 'Animal no encontrado'], Response::HTTP_NOT_FOUND);
        }

        return $this->json(['data' => [
            'id'             => (int) $row['ID_ANIMAL'],
            'codigo'         => $row['CODIGO_IDENTIFICACION'],
            'chapetaNueva'   => $row['CHAPETA_NUEVA'],
            'chapetaVieja'   => $row['CHAPETA_VIEJA'],
            'nombre'         => $row['NOMBRE'],
            'fechaNacimiento'=> $row['FECHA_NACIMIENTO'],
            'sexo'           => $row['SEXO'],
            'idRaza'         => (int) $row['ID_RAZA'],
            'nombreRaza'     => $row['NOMBRE_RAZA'],
            'colorPelaje'    => $row['COLOR_PELAJE'],
            'pesoNacimiento' => $row['PESO_NACIMIENTO_KG'] !== null ? (float) $row['PESO_NACIMIENTO_KG'] : null,
            'estado'         => $row['ESTADO'],
            'motivoEstado'   => $row['MOTIVO_ESTADO'],
            'fechaCambioEstado' => $row['FECHA_CAMBIO_ESTADO'],
            'estadoProductivo'  => $row['ESTADO_PRODUCTIVO'],
            'idCorral'       => $row['ID_CORRAL'] !== null ? (int) $row['ID_CORRAL'] : null,
            'nombreCorral'   => $row['NOMBRE_CORRAL'],
            'tipoCorral'     => $row['TIPO_CORRAL'],
            'loteCorral'     => $row['LOTE_CORRAL'],
            'observaciones'  => $row['OBSERVACIONES'],
            'fotoUrl'        => $row['FOTO_URL'],
            'proposito'      => $row['PROPOSITO'],
            'pesoActual'     => $row['PESO_ACTUAL'] !== null ? (float) $row['PESO_ACTUAL'] : null,
            'fechaIngreso'   => $row['INGRESO'],
            'codigoPadre'    => $row['CODIGO_PADRE'],
            'codigoMadre'    => $row['CODIGO_MADRE'],
            'idPadre'        => $row['ID_PADRE'] !== null ? (int) $row['ID_PADRE'] : null,
            'idMadre'        => $row['ID_MADRE'] !== null ? (int) $row['ID_MADRE'] : null,
        ]]);
    }

    #[Route('', name: 'api_animales_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data     = json_decode($request->getContent(), true) ?? [];
        $chapNueva = $data['chapetaNueva'] ?? $data['chapeta_nueva'] ?? null;
        $chapVieja = $data['chapetaVieja'] ?? $data['chapeta_vieja'] ?? null;
        $chapNueva = $chapNueva !== null ? trim($chapNueva) : null;
        $chapVieja = $chapVieja !== null ? trim($chapVieja) : null;
        $chapNueva = $chapNueva ?: null;
        $chapVieja = $chapVieja ?: null;
        // codigo principal: identificacion explícita, o la chapeta nueva, o la vieja
        $codigo   = $data['codigo'] ?? $data['codigo_identificacion'] ?? $data['codigoIdentificacion'] ?? $data['identificacion'] ?? $chapNueva ?? $chapVieja ?? null;
        $nombre   = self::limpiarNombre($data['nombre'] ?? null);
        $sexo     = $data['sexo']   ?? null;
        $idRaza   = $data['idRaza'] ?? $data['razaId'] ?? $data['id_raza'] ?? null;
        $fechaNac = $data['fechaNacimiento'] ?? $data['fecha_nacimiento'] ?? null;
        $fechaNac = $fechaNac ?: null;
        $color    = $data['colorPelaje'] ?? $data['color_pelaje'] ?? null;
        $pesoNac  = $data['pesoNacimiento'] ?? $data['peso_nacimiento_kg'] ?? null;
        $estado   = $data['estado'] ?? 'activo';
        $motivo   = $data['motivoEstado'] ?? $data['motivo_estado'] ?? null;
        $estProd  = $data['estadoProductivo'] ?? $data['estado_productivo'] ?? null;
        $idCorral = $data['idCorral'] ?? $data['id_corral'] ?? null;
        $obs      = $data['observaciones'] ?? null;
        $proposito = self::limpiarProposito($data['proposito'] ?? null);
        $fotoData = $data['fotoUrl'] ?? $data['foto_url'] ?? null;

        if ((!$chapNueva && !$chapVieja) || !$sexo || !$idRaza) {
            return $this->json(['error' => 'Campos requeridos: al menos una chapeta, sexo e idRaza'], Response::HTTP_BAD_REQUEST);
        }

        if (!in_array($sexo, ['macho', 'hembra'])) {
            return $this->json(['error' => "sexo debe ser 'macho' o 'hembra'"], Response::HTTP_BAD_REQUEST);
        }

        // El estado productivo solo aplica a hembras
        $estProd = $sexo === 'hembra' && in_array($estProd, self::ESTADOS_PRODUCTIVOS, true) ? $estProd : null;

        if ($ocupada = $this->chapetaOcupada([$codigo, $chapNueva, $chapVieja])) {
            return $this->json(['error' => $ocupada], Response::HTTP_CONFLICT);
        }

        $padres = $this->leerPadres($data);
        $errorDatos = is_string($padres) ? $padres : self::errorIngreso($data['fechaIngreso'] ?? null, $fechaNac);
        if ($errorDatos) {
            return $this->json(['error' => $errorDatos], Response::HTTP_BAD_REQUEST);
        }

        $fotoUrl = $this->guardarFoto($fotoData);

        $user = $this->getUser();
        $usuarioReg = $user instanceof User ? $user->getId() : 1;

        // La fecha de nacimiento es opcional
        $fecExpr = $fechaNac ? "TO_DATE(:fec, 'YYYY-MM-DD')" : 'NULL';

        try {
            $params = [
                'codigo'   => $codigo,
                'chapn'    => $chapNueva,
                'chapv'    => $chapVieja,
                'nombre'   => $nombre,
                'sexo'     => $sexo,
                'raza'     => $idRaza,
                'color'    => $color,
                'peso'     => $pesoNac,
                'estado'   => $estado,
                'motivo'   => $estado !== 'activo' ? $motivo : null,
                'estprod'  => $estProd,
                'corral'   => $idCorral ?: null,
                'obs'      => $obs,
                'foto'     => $fotoUrl,
                'ureg'     => $usuarioReg,
                'prop'     => $proposito,
                'ingreso'  => ($data['fechaIngreso'] ?? null) ?: null,
            ];
            if ($fechaNac) {
                $params['fec'] = $fechaNac;
            }
            $this->connection->executeStatement(
                "INSERT INTO ANIMAL (codigo_identificacion, chapeta_nueva, chapeta_vieja, nombre, fecha_nacimiento, sexo, id_raza, color_pelaje, peso_nacimiento_kg, estado, motivo_estado, estado_productivo, id_corral, observaciones, foto_url, usuario_registro, proposito, fecha_ingreso, fecha_cambio_estado)
                 VALUES (:codigo, :chapn, :chapv, :nombre, $fecExpr, :sexo, :raza, :color, :peso, :estado, :motivo, :estprod, :corral, :obs, :foto, :ureg, :prop, TO_DATE(:ingreso, 'YYYY-MM-DD'), "
                 . ($estado !== 'activo' ? 'CURRENT_TIMESTAMP' : 'NULL') . ")",
                $params
            );
        } catch (\Throwable $e) {
            return $this->errorGuardar($e);
        }

        $newId = (int) $this->connection->fetchOne(
            'SELECT id_animal FROM ANIMAL WHERE codigo_identificacion = :c',
            ['c' => $codigo]
        );
        $this->agregarAGaleria($newId, $fotoUrl);
        $this->guardarPadres($newId, $padres);
        $avisoPeso = $this->registrarPesoActual($newId, $data['pesoActual'] ?? null);

        try {
            $this->auditoria->registrar(
                tabla: 'ANIMAL',
                operacion: 'CREAR',
                idRegistro: $newId,
                descripcion: "Registro de la {$this->auditoria->cabra($newId)}",
                datosNuevos: $this->fichaAuditoria($newId),
            );
        } catch (\Throwable) {}

        return $this->json([
            'success' => true,
            'message' => 'Animal creado correctamente',
            'aviso'   => $avisoPeso,
            'data'    => ['id' => $newId, 'codigo' => $codigo, 'nombre' => $nombre, 'fotoUrl' => $fotoUrl, 'aviso' => $avisoPeso],
        ], Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_animales_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $data     = json_decode($request->getContent(), true) ?? [];
        $nombre   = self::limpiarNombre($data['nombre'] ?? null);
        $sexo     = $data['sexo']   ?? null;
        $idRaza   = $data['idRaza'] ?? $data['razaId'] ?? $data['id_raza'] ?? null;
        $color    = $data['colorPelaje'] ?? $data['color_pelaje'] ?? null;
        $estado   = $data['estado'] ?? null;
        $motivo   = $data['motivoEstado'] ?? $data['motivo_estado'] ?? null;
        $idCorral = $data['idCorral'] ?? $data['id_corral'] ?? null;
        $chapNueva = array_key_exists('chapetaNueva', $data) ? (trim((string) $data['chapetaNueva']) ?: null) : null;
        $chapVieja = array_key_exists('chapetaVieja', $data) ? (trim((string) $data['chapetaVieja']) ?: null) : null;
        $fechaNac = $data['fechaNacimiento'] ?? $data['fecha_nacimiento'] ?? null;
        $obs      = $data['observaciones'] ?? null;
        $proposito = self::limpiarProposito($data['proposito'] ?? null);
        $fotoData = $data['fotoUrl'] ?? $data['foto_url'] ?? null;

        $oldRow = $this->connection->fetchAssociative(
            'SELECT * FROM ANIMAL WHERE id_animal = :id',
            ['id' => $id]
        );
        if (!$oldRow) {
            return $this->json(['error' => 'Animal no encontrado'], Response::HTTP_NOT_FOUND);
        }
        $antes = $this->fichaAuditoria($id);

        // Si la petición trae "nombre" (aunque sea vacío) se guarda tal cual: así se puede
        // quitar el nombre a una cabra que solo se identifica por la chapeta.
        $sets  = (array_key_exists('nombre', $data) ? 'nombre = :nombre' : 'nombre = NVL(:nombre, nombre)') . ", sexo = NVL(:sexo, sexo), id_raza = NVL(:raza, id_raza),
                  estado = NVL(:estado, estado)";
        $params = [
            'nombre' => $nombre, 'sexo' => $sexo, 'raza' => $idRaza,
            'estado' => $estado, 'id' => $id,
        ];
        // Los opcionales que vienen en la petición se guardan tal cual, también si se borraron
        if (array_key_exists('colorPelaje', $data) || array_key_exists('color_pelaje', $data)) {
            $sets .= ', color_pelaje = :color';
            $params['color'] = $color ?: null;
        }
        if (array_key_exists('observaciones', $data)) {
            $sets .= ', observaciones = :obs';
            $params['obs'] = $obs ?: null;
        }
        if (array_key_exists('fechaIngreso', $data)) {
            $nacimiento = array_key_exists('fechaNacimiento', $data) ? $fechaNac : substr((string) $oldRow['FECHA_NACIMIENTO'], 0, 10);
            if ($e = self::errorIngreso($data['fechaIngreso'], $nacimiento)) {
                return $this->json(['error' => $e], Response::HTTP_BAD_REQUEST);
            }
            $sets .= ", fecha_ingreso = TO_DATE(:ingreso, 'YYYY-MM-DD')";
            $params['ingreso'] = $data['fechaIngreso'] ?: null;
        }
        $padres = $this->leerPadres($data, $id);
        if (is_string($padres)) {
            return $this->json(['error' => $padres], Response::HTTP_BAD_REQUEST);
        }

        // Chapetas (solo si vienen en la petición)
        if (array_key_exists('chapetaNueva', $data)) {
            $sets .= ', chapeta_nueva = :chapn';
            $params['chapn'] = $chapNueva;
        }
        if (array_key_exists('chapetaVieja', $data)) {
            $sets .= ', chapeta_vieja = :chapv';
            $params['chapv'] = $chapVieja;
        }
        // El código sigue a la chapeta: si no, el número anterior quedaría ocupado para siempre.
        if (isset($params['chapn']) || isset($params['chapv'])) {
            $nuevaFinal = array_key_exists('chapn', $params) ? $chapNueva : $oldRow['CHAPETA_NUEVA'];
            $viejaFinal = array_key_exists('chapv', $params) ? $chapVieja : $oldRow['CHAPETA_VIEJA'];
            $codigo = $nuevaFinal ?: $viejaFinal;
            if ($ocupada = $this->chapetaOcupada([$codigo, $nuevaFinal, $viejaFinal], $id)) {
                return $this->json(['error' => $ocupada], Response::HTTP_CONFLICT);
            }
            $sets .= ', codigo_identificacion = :codigo';
            $params['codigo'] = $codigo;
        }

        if (array_key_exists('proposito', $data)) {
            $sets .= ', proposito = :prop';
            $params['prop'] = $proposito;
        }
        if (array_key_exists('pesoNacimiento', $data)) {
            $sets .= ', peso_nacimiento_kg = :pesonac';
            $params['pesonac'] = $data['pesoNacimiento'] ?: null;
        }

        // Estado productivo (permite limpiarlo enviando null; solo aplica a hembras)
        if (array_key_exists('estadoProductivo', $data)) {
            $estProd = $data['estadoProductivo'];
            $sexoFinal = $sexo ?? ($oldRow['SEXO'] ?? null);
            $sets .= ', estado_productivo = :estprod';
            $params['estprod'] = $sexoFinal === 'hembra' && in_array($estProd, self::ESTADOS_PRODUCTIVOS, true) ? $estProd : null;
        }

        // Corral (permite asignar o desasignar enviando null)
        if (array_key_exists('idCorral', $data) || array_key_exists('id_corral', $data)) {
            $sets .= ', id_corral = :corral';
            $params['corral'] = $idCorral ?: null;
        }

        // Fecha de nacimiento (opcional)
        if (array_key_exists('fechaNacimiento', $data) || array_key_exists('fecha_nacimiento', $data)) {
            if ($fechaNac) {
                $sets .= ", fecha_nacimiento = TO_DATE(:fec, 'YYYY-MM-DD')";
                $params['fec'] = $fechaNac;
            } else {
                $sets .= ', fecha_nacimiento = NULL';
            }
        }

        // Estado: registrar motivo y fecha de cambio cuando cambia a un estado no-activo
        if ($estado !== null) {
            $sets .= ', motivo_estado = :motivo';
            $params['motivo'] = $estado !== 'activo' ? $motivo : null;
            $estadoAnterior = $oldRow['ESTADO'] ?? null;
            if ($estado !== 'activo' && $estado !== $estadoAnterior) {
                $sets .= ', fecha_cambio_estado = CURRENT_TIMESTAMP';
            }
        }

        // Actualizar foto solo si se envió una nueva imagen base64
        $fotoUrl = null;
        if ($fotoData && str_starts_with($fotoData, 'data:image')) {
            $fotoUrl = $this->guardarFoto($fotoData);
            $sets .= ', foto_url = :foto';
            $params['foto'] = $fotoUrl;
        }

        try {
            $this->connection->executeStatement(
                "UPDATE ANIMAL SET $sets WHERE id_animal = :id",
                $params
            );
        } catch (\Throwable $e) {
            return $this->errorGuardar($e);
        }
        $this->agregarAGaleria($id, $fotoUrl);
        $this->guardarPadres($id, $padres);
        $avisoPeso = $this->registrarPesoActual($id, $data['pesoActual'] ?? null);

        try {
            $this->auditoria->registrar(
                tabla: 'ANIMAL',
                operacion: 'ACTUALIZAR',
                idRegistro: $id,
                descripcion: "Actualización de la {$this->auditoria->cabra($id)}",
                datosAnt: $antes,
                datosNuevos: $this->fichaAuditoria($id),
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Animal actualizado', 'fotoUrl' => $fotoUrl, 'aviso' => $avisoPeso]);
    }

    /**
     * Elimina la cabra y todo lo suyo (pesajes, leche, salud, FAMACHA, clasificación
     * lineal, partos y fotos). La chapeta queda libre para volver a usarla.
     * Para una cabra que murió o se vendió se cambia el estado, no se elimina.
     * En los registros de otras cabras (crías o montas) solo se quita la referencia.
     */
    #[Route('/{id}', name: 'api_animales_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id): JsonResponse
    {
        $oldRow = $this->connection->fetchAssociative(
            'SELECT * FROM ANIMAL WHERE id_animal = :id',
            ['id' => $id]
        );
        if (!$oldRow) {
            return $this->json(['error' => 'Animal no encontrado'], Response::HTTP_NOT_FOUND);
        }

        $publico = $this->getParameter('kernel.project_dir') . '/public';
        $privado = rtrim($_ENV['APP_UPLOADS_DIR'] ?? $_SERVER['APP_UPLOADS_DIR']
            ?? $this->getParameter('kernel.project_dir') . '/var/uploads', '/');
        $archivos = array_map(fn($r) => $publico . $r, array_filter(
            [...$this->connection->fetchFirstColumn('SELECT ruta FROM ANIMAL_FOTO WHERE id_animal = :id', ['id' => $id]), $oldRow['FOTO_URL']],
            fn($r) => str_starts_with((string) $r, '/uploads/animales/')
        ));
        foreach ($this->connection->fetchFirstColumn(
            'SELECT f.ruta_archivo FROM EVAL_LINEAL_FOTO f JOIN EVALUACION_LINEAL e ON e.id_evaluacion = f.id_evaluacion WHERE e.id_animal = :id',
            ['id' => $id]
        ) as $r) {
            $archivos[] = $privado . '/' . $r;
        }

        // Para la auditoría: qué cabra era y cuántos registros se fueron con ella
        $cabra = $this->auditoria->cabra($id);
        $ficha = $this->fichaAuditoria($id);
        foreach (['Pesajes' => 'PESAJE', 'Registros de leche' => 'PRODUCCION_LECHE', 'Registros de salud' => 'SALUD', 'FAMACHA' => 'FAMACHA',
            'Clasificaciones lineales' => 'EVALUACION_LINEAL', 'Fotos' => 'ANIMAL_FOTO'] as $titulo => $tabla) {
            if ($n = (int) $this->connection->fetchOne("SELECT COUNT(*) FROM {$tabla} WHERE id_animal = :id", ['id' => $id])) {
                $ficha[$titulo . ' borrados'] = $n;
            }
        }
        if ($n = (int) $this->connection->fetchOne('SELECT COUNT(*) FROM REPRODUCCION WHERE id_hembra = :id', ['id' => $id])) {
            $ficha['Montas y partos borrados'] = $n;
        }

        $this->connection->beginTransaction();
        try {
            foreach ([
                'UPDATE GENEALOGIA SET id_padre = NULL WHERE id_padre = :id',
                'UPDATE GENEALOGIA SET id_madre = NULL WHERE id_madre = :id',
                'UPDATE REPRODUCCION SET id_macho = NULL WHERE id_macho = :id',
                'DELETE FROM GENEALOGIA WHERE id_animal = :id',
                'UPDATE ANIMAL SET id_reproduccion_origen = NULL WHERE id_reproduccion_origen IN (SELECT id_reproduccion FROM REPRODUCCION WHERE id_hembra = :id)',
                'DELETE FROM REPRODUCCION WHERE id_hembra = :id',
                'DELETE FROM PESAJE WHERE id_animal = :id',
                'DELETE FROM PRODUCCION_LECHE WHERE id_animal = :id',
                'DELETE FROM SALUD WHERE id_animal = :id',
                'DELETE FROM FAMACHA WHERE id_animal = :id',
                'DELETE FROM EVALUACION_LINEAL WHERE id_animal = :id', // detalle, medidas y fotos caen en cascada
                'DELETE FROM ANIMAL WHERE id_animal = :id',            // ANIMAL_FOTO cae en cascada
            ] as $sql) {
                $this->connection->executeStatement($sql, ['id' => $id]);
            }
            $this->connection->commit();
        } catch (\Throwable) {
            $this->connection->rollBack();
            return $this->json(['error' => 'No se pudo eliminar la cabra. No se borró ningún dato.'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        foreach ($archivos as $abs) {
            Miniatura::borrarFoto($abs);
        }
        @rmdir($publico . '/uploads/animales/' . $id);

        try {
            $this->auditoria->registrar(
                tabla: 'ANIMAL',
                operacion: 'ELIMINAR',
                idRegistro: $id,
                descripcion: "Eliminación de la {$cabra}",
                datosAnt: $ficha,
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Animal eliminado']);
    }

    // ------------------------------------------------------------------
    // Galería de fotos por vista (carrusel). ANIMAL.foto_url es la principal.
    // ------------------------------------------------------------------
    public const VISTAS_FOTO = ['LATERAL', 'FRONTAL', 'POSTERIOR', 'CABEZA', 'UBRE', 'TESTICULOS', 'PATAS', 'OTRA'];

    #[Route('/{id}/fotos', name: 'api_animales_fotos', methods: ['GET'], requirements: ['id' => '\d+'])]
    public function fotos(int $id): JsonResponse
    {
        return $this->json(['data' => $this->listarFotos($id)]);
    }

    /**
     * Sube una foto a la galería. Acepta multipart (file + tipoVista) o JSON
     * con {foto: "data:image/...;base64,...", tipoVista}. principal=1 la deja
     * además como foto principal del animal.
     */
    #[Route('/{id}/fotos', name: 'api_animales_fotos_subir', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function subirFotoGaleria(int $id, Request $request): JsonResponse
    {
        if (!$this->connection->fetchOne('SELECT 1 FROM ANIMAL WHERE id_animal = :id', ['id' => $id])) {
            return $this->json(['error' => 'Animal no encontrado'], Response::HTTP_NOT_FOUND);
        }
        $json = str_contains((string) $request->headers->get('Content-Type'), 'application/json')
            ? (json_decode($request->getContent(), true) ?? []) : [];
        $vista = strtoupper((string) ($request->request->get('tipoVista') ?? $json['tipoVista'] ?? 'OTRA'));
        if (!in_array($vista, self::VISTAS_FOTO, true)) {
            return $this->json(['error' => 'Tipo de foto inválido'], Response::HTTP_BAD_REQUEST);
        }
        $descripcion = $request->request->get('descripcion') ?? $json['descripcion'] ?? null;
        $principal = filter_var($request->request->get('principal') ?? $json['principal'] ?? false, FILTER_VALIDATE_BOOLEAN);

        $dirRel = '/uploads/animales/' . $id;
        $dirAbs = $this->getParameter('kernel.project_dir') . '/public' . $dirRel;
        if (!is_dir($dirAbs) && !mkdir($dirAbs, 0775, true) && !is_dir($dirAbs)) {
            return $this->json(['error' => 'No se pudo crear la carpeta de fotos'], Response::HTTP_INTERNAL_SERVER_ERROR);
        }

        $file = $request->files->get('file');
        if ($file) {
            if (!($ext = Imagen::extensionDeArchivo($file->getPathname()))) {
                return $this->json(['error' => 'El archivo debe ser una foto (JPG, PNG, WebP o HEIC)'], Response::HTTP_BAD_REQUEST);
            }
            $nombre = uniqid(strtolower($vista) . '_', true) . '.' . $ext;
            try {
                $file->move($dirAbs, $nombre);
            } catch (\Throwable) {
                return $this->json(['error' => 'Error al guardar la imagen'], Response::HTTP_INTERNAL_SERVER_ERROR);
            }
        } else {
            $b64 = (string) ($json['foto'] ?? '');
            if (!preg_match('/^data:image\/(jpeg|jpg|png|webp);base64,(.+)$/i', $b64, $m) || ($bin = base64_decode($m[2], true)) === false) {
                return $this->json(['error' => 'No se recibió la imagen'], Response::HTTP_BAD_REQUEST);
            }
            if (!($ext = Imagen::extension($bin))) {
                return $this->json(['error' => 'El archivo debe ser una foto (JPG, PNG, WebP o HEIC)'], Response::HTTP_BAD_REQUEST);
            }
            $nombre = uniqid(strtolower($vista) . '_', true) . '.' . $ext;
            file_put_contents($dirAbs . '/' . $nombre, $bin);
        }
        Miniatura::crear($dirAbs . '/' . $nombre);
        $ruta = $dirRel . '/' . $nombre;

        $user = $this->getUser();
        $this->connection->executeStatement(
            'INSERT INTO ANIMAL_FOTO (id_animal, tipo_vista, ruta, descripcion, usuario_registro) VALUES (:ia, :tv, :ru, :de, :ur)',
            ['ia' => $id, 'tv' => $vista, 'ru' => $ruta,
             'de' => $descripcion ? mb_substr(trim((string) $descripcion), 0, 200) : null,
             'ur' => $user instanceof User ? $user->getId() : null]
        );
        // Si no tenía foto principal (o se pidió), esta queda como principal
        $actual = $this->connection->fetchOne('SELECT foto_url FROM ANIMAL WHERE id_animal = :id', ['id' => $id]);
        if ($principal || !$actual) {
            $this->connection->executeStatement('UPDATE ANIMAL SET foto_url = :f WHERE id_animal = :id', ['f' => $ruta, 'id' => $id]);
        }

        $this->auditarFoto('CREAR', $id, 'Foto agregada a', $vista);

        return $this->json(['success' => true, 'data' => $this->listarFotos($id)], Response::HTTP_CREATED);
    }

    /** Deja una foto de la galería como principal del animal. */
    #[Route('/fotos/{idFoto}/principal', name: 'api_animales_fotos_principal', methods: ['PUT'], requirements: ['idFoto' => '\d+'])]
    public function fotoPrincipal(int $idFoto): JsonResponse
    {
        $f = $this->connection->fetchAssociative('SELECT id_animal, ruta FROM ANIMAL_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        if (!$f) {
            return $this->json(['error' => 'Foto no encontrada'], Response::HTTP_NOT_FOUND);
        }
        $this->connection->executeStatement('UPDATE ANIMAL SET foto_url = :r WHERE id_animal = :ia', ['r' => $f['RUTA'], 'ia' => $f['ID_ANIMAL']]);

        return $this->json(['success' => true, 'data' => $this->listarFotos((int) $f['ID_ANIMAL'])]);
    }

    #[Route('/fotos/{idFoto}', name: 'api_animales_fotos_eliminar', methods: ['DELETE'], requirements: ['idFoto' => '\d+'])]
    public function eliminarFotoGaleria(int $idFoto): JsonResponse
    {
        $f = $this->connection->fetchAssociative('SELECT id_animal, ruta, tipo_vista FROM ANIMAL_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        if (!$f) {
            return $this->json(['error' => 'Foto no encontrada'], Response::HTTP_NOT_FOUND);
        }
        $idAnimal = (int) $f['ID_ANIMAL'];
        $this->connection->executeStatement('DELETE FROM ANIMAL_FOTO WHERE id_foto = :id', ['id' => $idFoto]);
        $abs = $this->getParameter('kernel.project_dir') . '/public' . $f['RUTA'];
        if (str_starts_with((string) $f['RUTA'], '/uploads/animales/') && is_file($abs)) {
            Miniatura::borrarFoto($abs);
        }
        // Si era la principal, pasa a la siguiente de la galería (o queda sin foto)
        $actual = $this->connection->fetchOne('SELECT foto_url FROM ANIMAL WHERE id_animal = :id', ['id' => $idAnimal]);
        if ($actual === $f['RUTA']) {
            $otra = $this->connection->fetchOne(
                'SELECT ruta FROM ANIMAL_FOTO WHERE id_animal = :id ORDER BY id_foto FETCH FIRST 1 ROWS ONLY', ['id' => $idAnimal]
            );
            $this->connection->executeStatement('UPDATE ANIMAL SET foto_url = :f WHERE id_animal = :id', ['f' => $otra ?: null, 'id' => $idAnimal]);
        }

        $this->auditarFoto('ELIMINAR', $idAnimal, 'Foto eliminada de', (string) $f['TIPO_VISTA']);

        return $this->json(['success' => true, 'data' => $this->listarFotos($idAnimal)]);
    }

    private function auditarFoto(string $operacion, int $idAnimal, string $texto, string $vista): void
    {
        try {
            $datos = ['Vista' => $vista];
            $this->auditoria->registrar(tabla: 'ANIMAL_FOTO', operacion: $operacion, idRegistro: $idAnimal,
                descripcion: "{$texto} la {$this->auditoria->cabra($idAnimal)}",
                datosAnt: $operacion === 'ELIMINAR' ? $datos : [], datosNuevos: $operacion === 'CREAR' ? $datos : []);
        } catch (\Throwable) {}
    }

    /** La ficha con títulos legibles, para comparar antes y después en la auditoría. */
    private function fichaAuditoria(int $id): array
    {
        $r = $this->connection->fetchAssociative(
            "SELECT a.*, r.nombre_raza, c.nombre AS nombre_corral, TO_CHAR(a.fecha_nacimiento, 'YYYY-MM-DD') AS nacimiento, "
            . self::SQL_ORIGEN . ', ' . self::SQL_PESO_ACTUAL . '
               FROM ANIMAL a LEFT JOIN RAZA r ON r.id_raza = a.id_raza LEFT JOIN CORRAL c ON c.id_corral = a.id_corral
              WHERE a.id_animal = :id', ['id' => $id]
        );
        return !$r ? [] : [
            'Chapeta nueva' => $r['CHAPETA_NUEVA'], 'Chapeta vieja' => $r['CHAPETA_VIEJA'], 'Nombre' => $r['NOMBRE'],
            'Sexo' => $r['SEXO'], 'Raza' => $r['NOMBRE_RAZA'], 'Fecha de nacimiento' => $r['NACIMIENTO'], 'Fecha de ingreso' => $r['INGRESO'],
            'Color' => $r['COLOR_PELAJE'], 'Propósito' => $r['PROPOSITO'], 'Peso al nacer (kg)' => $r['PESO_NACIMIENTO_KG'],
            'Peso actual (kg)' => $r['PESO_ACTUAL'], 'Corral' => $r['NOMBRE_CORRAL'], 'Estado' => $r['ESTADO'], 'Motivo del estado' => $r['MOTIVO_ESTADO'],
            'Tipo de estado' => $r['ESTADO_PRODUCTIVO'], 'Padre' => $r['CODIGO_PADRE'], 'Madre' => $r['CODIGO_MADRE'],
            'Observaciones' => $r['OBSERVACIONES'] !== null ? mb_substr((string) $r['OBSERVACIONES'], 0, 300) : null,
        ];
    }

    private static function errorIngreso(?string $ingreso, ?string $nacimiento): ?string
    {
        if (!$ingreso) {
            return null;
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $ingreso)) {
            return 'La fecha de ingreso no es válida.';
        }
        return $nacimiento && $ingreso < $nacimiento ? 'La fecha de ingreso no puede ser anterior a la de nacimiento.' : null;
    }

    /**
     * Padre y madre de la ficha. Si se eligió un animal (idPadre / idMadre) o el código es
     * de uno registrado, se vincula en la genealogía; si no, se guarda el código escrito.
     * Devuelve solo los que cambiaron: ['padre' => ['id' => ?int, 'ref' => ?string]], o un mensaje de error.
     */
    private function leerPadres(array $data, ?int $id = null): array|string
    {
        $actual = $id ? $this->fichaAuditoria($id) : [];
        $vinculo = $id ? $this->connection->fetchAssociative('SELECT id_padre, id_madre FROM GENEALOGIA WHERE id_animal = :id', ['id' => $id]) : [];
        $nacimiento = ($data['fechaNacimiento'] ?? null) ?: ($actual['Fecha de nacimiento'] ?? null);
        $cambios = [];
        foreach (['padre' => ['codigoPadre', 'Padre', 'macho', 'idPadre'], 'madre' => ['codigoMadre', 'Madre', 'hembra', 'idMadre']] as $cual => [$campo, $titulo, $sexo, $campoId]) {
            $elegido = (int) ($data[$campoId] ?? 0);
            if (!$elegido && !array_key_exists($campo, $data)) {
                continue;
            }
            $codigo = trim((string) ($data[$campo] ?? ''));
            if ($elegido ? $elegido === (int) ($vinculo['ID_' . strtoupper($cual)] ?? 0) : $codigo === (string) ($actual[$titulo] ?? '')) {
                continue;
            }
            if (mb_strlen($codigo) > 50) {
                return "El código " . ($cual === 'padre' ? 'del padre' : 'de la madre') . ' es demasiado largo.';
            }
            $columnas = "id_animal, sexo, TO_CHAR(fecha_nacimiento, 'YYYY-MM-DD') AS nacimiento, NVL(NVL(chapeta_nueva, chapeta_vieja), codigo_identificacion) AS chapeta";
            if ($elegido) {
                $encontrados = $this->connection->fetchAllAssociative("SELECT {$columnas} FROM ANIMAL WHERE id_animal = :p AND id_animal <> :id", ['p' => $elegido, 'id' => $id ?? 0]);
                if (!$encontrados) {
                    return ($cual === 'padre' ? 'El padre elegido' : 'La madre elegida') . ' ya no está en el sistema.';
                }
                $codigo = $encontrados[0]['CHAPETA'];
            } else {
                $encontrados = $codigo === '' ? [] : $this->connection->fetchAllAssociative(
                    "SELECT {$columnas} FROM ANIMAL
                  WHERE UPPER(:c) IN (UPPER(codigo_identificacion), UPPER(chapeta_nueva), UPPER(chapeta_vieja)) AND id_animal <> :id
                  ORDER BY CASE WHEN UPPER(chapeta_nueva) = UPPER(:c) THEN 0 ELSE 1 END, id_animal",
                    ['c' => $codigo, 'id' => $id ?? 0]
                );
            }
            $validos = array_values(array_filter($encontrados, fn($a) => $a['SEXO'] === $sexo));
            if ($encontrados && !$validos) {
                return $cual === 'padre' ? "La chapeta {$codigo} es de una hembra: no puede ser el padre." : "La chapeta {$codigo} es de un macho: no puede ser la madre.";
            }
            $idPadre = $validos ? (int) $validos[0]['ID_ANIMAL'] : null;
            if ($idPadre && $nacimiento && $validos[0]['NACIMIENTO'] && $validos[0]['NACIMIENTO'] >= $nacimiento) {
                return "La chapeta {$codigo} nació el mismo día o después que este animal: no puede ser " . ($cual === 'padre' ? 'el padre.' : 'la madre.');
            }
            if ($idPadre && $id && $this->connection->fetchOne(
                'SELECT COUNT(*) FROM GENEALOGIA WHERE id_animal = :p
                  START WITH id_padre = :id OR id_madre = :id
                  CONNECT BY NOCYCLE id_padre = PRIOR id_animal OR id_madre = PRIOR id_animal', ['p' => $idPadre, 'id' => $id]
            )) {
                return "La chapeta {$codigo} es de una cría o descendiente de este animal.";
            }
            $cambios[$cual] = ['id' => $idPadre, 'ref' => $idPadre || $codigo === '' ? null : $codigo];
        }
        return $cambios;
    }

    private function guardarPadres(int $id, array $cambios): void
    {
        foreach ($cambios as $cual => $c) { // $cual solo puede ser 'padre' o 'madre'
            $this->connection->executeStatement("UPDATE ANIMAL SET {$cual}_ref = :r WHERE id_animal = :id", ['r' => $c['ref'], 'id' => $id]);
            $filas = $this->connection->executeStatement("UPDATE GENEALOGIA SET id_{$cual} = :p WHERE id_animal = :id", ['p' => $c['id'], 'id' => $id]);
            if (!$filas && $c['id']) {
                $this->connection->executeStatement("INSERT INTO GENEALOGIA (id_animal, id_{$cual}) VALUES (:id, :p)", ['id' => $id, 'p' => $c['id']]);
            }
        }
    }

    private function listarFotos(int $idAnimal): array
    {
        $principal = $this->connection->fetchOne('SELECT foto_url FROM ANIMAL WHERE id_animal = :id', ['id' => $idAnimal]);
        $orden = "CASE tipo_vista WHEN 'LATERAL' THEN 1 WHEN 'FRONTAL' THEN 2 WHEN 'POSTERIOR' THEN 3 WHEN 'CABEZA' THEN 4
                  WHEN 'UBRE' THEN 5 WHEN 'TESTICULOS' THEN 5 WHEN 'PATAS' THEN 6 ELSE 7 END";
        $filas = $this->connection->fetchAllAssociative(
            "SELECT id_foto, tipo_vista, ruta, descripcion, TO_CHAR(fecha_registro, 'YYYY-MM-DD') AS fecha
               FROM ANIMAL_FOTO WHERE id_animal = :id ORDER BY CASE WHEN ruta = :pr THEN 0 ELSE 1 END, {$orden}, id_foto",
            ['id' => $idAnimal, 'pr' => $principal ?: '-']
        );
        $fotos = array_map(fn($r) => [
            'idFoto'      => (int) $r['ID_FOTO'],
            'tipoVista'   => $r['TIPO_VISTA'],
            'url'         => $r['RUTA'],
            'descripcion' => $r['DESCRIPCION'],
            'fecha'       => $r['FECHA'],
            'principal'   => $r['RUTA'] === $principal,
        ], $filas);
        return $fotos;
    }

    /** La foto que llega dentro del formulario (base64) también va a la galería. */
    private function agregarAGaleria(int $idAnimal, ?string $ruta): void
    {
        if (!$ruta) {
            return;
        }
        $user = $this->getUser();
        $this->connection->executeStatement(
            "INSERT INTO ANIMAL_FOTO (id_animal, tipo_vista, ruta, usuario_registro) VALUES (:ia, 'OTRA', :ru, :ur)",
            ['ia' => $idAnimal, 'ru' => $ruta, 'ur' => $user instanceof User ? $user->getId() : null]
        );
    }

    /**
     * El "peso actual" del formulario se guarda como pesaje de hoy, si cambió.
     * Devuelve un aviso cuando el pesaje no se pudo guardar (la cabra sí quedó guardada).
     */
    private function registrarPesoActual(int $idAnimal, mixed $peso): ?string
    {
        if ($peso === null || $peso === '' || (float) $peso <= 0) {
            return null;
        }
        $peso = round((float) $peso, 2);
        $hoy = (new \DateTimeImmutable('now', new \DateTimeZone('America/Bogota')))->format('Y-m-d');
        $ultimo = $this->connection->fetchAssociative(
            "SELECT id_pesaje, peso_kg, TO_CHAR(fecha_pesaje, 'YYYY-MM-DD') AS fecha FROM PESAJE
              WHERE id_animal = :id ORDER BY fecha_pesaje DESC, id_pesaje DESC FETCH FIRST 1 ROWS ONLY",
            ['id' => $idAnimal]
        );
        if ($ultimo && (float) $ultimo['PESO_KG'] === $peso) {
            return null;
        }
        $user = $this->getUser();
        try {
            if ($ultimo && $ultimo['FECHA'] === $hoy) {
                // Segundo peso del mismo día: corrige el anterior y recalcula la ganancia (el trigger solo actúa al insertar)
                $this->connection->executeStatement(
                    'UPDATE PESAJE y SET y.peso_kg = :p, y.ganancia_diaria_kg =
                        (SELECT ROUND((:p - x.peso_kg) / GREATEST(TRUNC(y.fecha_pesaje - x.fecha_pesaje), 1), 3) FROM PESAJE x
                          WHERE x.id_animal = y.id_animal AND x.fecha_pesaje < y.fecha_pesaje
                          ORDER BY x.fecha_pesaje DESC FETCH FIRST 1 ROWS ONLY)
                      WHERE y.id_pesaje = :id',
                    ['p' => $peso, 'id' => $ultimo['ID_PESAJE']]
                );
            } else {
                $this->connection->executeStatement(
                    "INSERT INTO PESAJE (id_animal, fecha_pesaje, peso_kg, observaciones, usuario_registro)
                     VALUES (:id, TO_DATE(:f, 'YYYY-MM-DD'), :p, 'Registrado desde la ficha de la cabra', :ur)",
                    ['id' => $idAnimal, 'f' => $hoy, 'p' => $peso, 'ur' => $user instanceof User ? $user->getId() : 1]
                );
            }
        } catch (\Throwable $e) {
            preg_match('/ORA-200\d\d:\s*(.*?)(?:\nORA-|\z)/s', $e->getMessage(), $m);
            return 'El peso actual no se guardó: ' . trim($m[1] ?? 'revise que sea mayor que 0 y menor que 200 kg.');
        }
        return null;
    }

    /** Mensaje si otra cabra ya tiene alguna de estas chapetas; null si están libres. */
    private function chapetaOcupada(array $chapetas, ?int $exceptoId = null): ?string
    {
        // Misma regla que los índices únicos: código con código, nueva con nueva y vieja con vieja
        [$codigo, $nueva, $vieja] = $chapetas;
        $otra = $this->connection->fetchAssociative(
            'SELECT codigo_identificacion, chapeta_nueva, chapeta_vieja, nombre, estado FROM ANIMAL
              WHERE (codigo_identificacion = :c OR chapeta_nueva = :n OR chapeta_vieja = :v) AND id_animal <> :id
              FETCH FIRST 1 ROWS ONLY',
            ['c' => $codigo, 'n' => $nueva, 'v' => $vieja, 'id' => $exceptoId ?? 0]
        );
        if (!$otra) {
            return null;
        }
        $numero = match (true) {
            $nueva !== null && $otra['CHAPETA_NUEVA'] === $nueva => $nueva,
            $vieja !== null && $otra['CHAPETA_VIEJA'] === $vieja => $vieja,
            default => $codigo,
        };
        $nombre = self::limpiarNombre($otra['NOMBRE']);
        $datos = array_filter([
            $nombre, $otra['CHAPETA_NUEVA'] ? "nueva {$otra['CHAPETA_NUEVA']}" : null,
            $otra['CHAPETA_VIEJA'] ? "vieja {$otra['CHAPETA_VIEJA']}" : null, "estado {$otra['ESTADO']}",
        ]);
        return "La chapeta {$numero} ya la tiene otra cabra (" . implode(', ', $datos) . ').';
    }

    private function errorGuardar(\Throwable $e): JsonResponse
    {
        $msg = $e->getMessage();
        return match (true) {
            str_contains($msg, 'ORA-00001') || str_contains($msg, 'unique constraint')
                => $this->json(['error' => 'Esa chapeta ya está registrada en otra cabra.'], Response::HTTP_CONFLICT),
            str_contains($msg, 'ORA-02291')
                => $this->json(['error' => 'La raza o el corral seleccionado no existe.'], Response::HTTP_BAD_REQUEST),
            str_contains($msg, 'ORA-02290') || str_contains($msg, 'ORA-01438') || str_contains($msg, 'check constraint')
                => $this->json(['error' => 'Valor inválido: revisa el peso al nacimiento (debe ser > 0 y < 10 kg).'], Response::HTTP_BAD_REQUEST),
            default => $this->json(['error' => 'Error al guardar el animal. Verifica los datos e intenta de nuevo.'], Response::HTTP_INTERNAL_SERVER_ERROR),
        };
    }

    private static function limpiarProposito(mixed $p): ?string
    {
        return in_array($p, self::PROPOSITOS, true) ? $p : null;
    }

    private function guardarFoto(?string $fotoData): ?string
    {
        if (!$fotoData || !str_starts_with($fotoData, 'data:image')) {
            return null;
        }

        // data:image/jpeg;base64,/9j/4AAQ...
        if (!preg_match('/^data:image\/(jpeg|jpg|png|webp|gif);base64,(.+)$/i', $fotoData, $m)) {
            return null;
        }

        $binData  = base64_decode($m[2], true);
        if ($binData === false || !($ext = Imagen::extension($binData))) {
            return null;
        }

        $dir      = $this->getParameter('kernel.project_dir') . '/public/uploads/animales';
        if (!is_dir($dir)) {
            mkdir($dir, 0775, true);
        }

        $filename = uniqid('animal_', true) . '.' . $ext;
        file_put_contents($dir . '/' . $filename, $binData);
        Miniatura::crear($dir . '/' . $filename);

        return '/uploads/animales/' . $filename;
    }

    /** Nombre opcional: vacío, "." o "-" significa que la cabra solo tiene chapeta. */
    private static function limpiarNombre(mixed $n): ?string
    {
        $n = trim((string) ($n ?? ''));
        return ($n === '' || preg_match('/^[.\-_ ]+$/', $n)) ? null : mb_substr($n, 0, 100);
    }
}
