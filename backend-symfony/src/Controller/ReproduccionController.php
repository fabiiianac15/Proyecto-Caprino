<?php

namespace App\Controller;

use App\Entity\User;
use App\Doctrine\TextoLargo;
use App\Service\AuditoriaService;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/reproduccion')]
class ReproduccionController extends AbstractController
{
    public function __construct(
        private Connection $connection,
        private AuditoriaService $auditoria,
    ) {}

    #[Route('', name: 'api_reproduccion_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $resultado = $request->query->get('resultado');
        $idHembra  = $request->query->get('idHembra') ?? $request->query->get('hembra') ?? $request->query->get('animal');

        $sql    = "SELECT r.id_reproduccion, r.id_hembra, r.id_macho,
                          h.nombre as nombre_hembra, h.codigo_identificacion as codigo_hembra,
                          m.nombre as nombre_macho,  m.codigo_identificacion as codigo_macho,
                          r.tipo_servicio, r.fecha_servicio, r.fecha_parto_estimada,
                          r.fecha_parto_real, r.tipo_parto, r.numero_crias,
                          r.resultado, r.dificultad_parto, " . TextoLargo::sql('r.observaciones') . "
                   FROM REPRODUCCION r
                   JOIN ANIMAL h ON r.id_hembra = h.id_animal
                   LEFT JOIN ANIMAL m ON r.id_macho = m.id_animal
                   WHERE 1=1";
        $params = [];

        if ($resultado) {
            $sql .= ' AND r.resultado = :resultado';
            $params['resultado'] = $resultado;
        }
        if ($idHembra) {
            $sql .= ' AND r.id_hembra = :idHembra';
            $params['idHembra'] = (int) $idHembra;
        }

        $sql .= ' ORDER BY r.fecha_servicio DESC';

        $rows = TextoLargo::completar($this->connection, $this->connection->fetchAllAssociative($sql, $params), 'REPRODUCCION', 'id_reproduccion');

        $data = array_map(fn($row) => [
            'id'                 => (int) $row['ID_REPRODUCCION'],
            'idHembra'           => (int) $row['ID_HEMBRA'],
            'nombreHembra'       => $row['NOMBRE_HEMBRA'],
            'codigoHembra'       => $row['CODIGO_HEMBRA'],
            'idMacho'            => $row['ID_MACHO'] !== null ? (int) $row['ID_MACHO'] : null,
            'nombreMacho'        => $row['NOMBRE_MACHO'],
            'codigoMacho'        => $row['CODIGO_MACHO'],
            'tipoServicio'       => $row['TIPO_SERVICIO'],
            'fechaServicio'      => $row['FECHA_SERVICIO'],
            'fechaPartoEstimada' => $row['FECHA_PARTO_ESTIMADA'],
            'fechaPartoReal'     => $row['FECHA_PARTO_REAL'],
            'tipoParto'          => $row['TIPO_PARTO'],
            'numeroCrias'        => $row['NUMERO_CRIAS'] !== null ? (int) $row['NUMERO_CRIAS'] : null,
            'resultado'          => $row['RESULTADO'],
            'dificultadParto'    => $row['DIFICULTAD_PARTO'],
            'observaciones'      => $row['OBSERVACIONES'],
        ], $rows);

        return $this->json(['data' => $data]);
    }

    #[Route('', name: 'api_reproduccion_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data         = json_decode($request->getContent(), true) ?? [];
        $idHembra     = $data['idHembra']    ?? null;
        $idMacho      = $data['idMacho']     ?? null;
        $tipoServicio = $data['tipoServicio'] ?? 'monta_natural';
        $fechaServicio= $data['fechaServicio'] ?? date('Y-m-d');
        $obs          = $data['observaciones'] ?? null;

        if (!$idHembra) {
            return $this->json(['error' => 'Campo requerido: idHembra'], Response::HTTP_BAD_REQUEST);
        }

        // La hembra debe ser hembra y el macho (si se indica) macho
        $sexoH = $this->connection->fetchOne('SELECT sexo FROM ANIMAL WHERE id_animal = :id', ['id' => $idHembra]);
        if ($sexoH === false) {
            return $this->json(['error' => 'La hembra elegida no existe'], Response::HTTP_BAD_REQUEST);
        }
        if (strtolower((string) $sexoH) !== 'hembra') {
            return $this->json(['error' => 'El animal elegido como hembra es un macho'], Response::HTTP_BAD_REQUEST);
        }
        if ($idMacho) {
            $sexoM = $this->connection->fetchOne('SELECT sexo FROM ANIMAL WHERE id_animal = :id', ['id' => $idMacho]);
            if ($sexoM === false || strtolower((string) $sexoM) !== 'macho') {
                return $this->json(['error' => 'El animal elegido como macho no es un macho'], Response::HTTP_BAD_REQUEST);
            }
        }
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', (string) $fechaServicio) || $fechaServicio > date('Y-m-d', strtotime('+1 day'))) {
            return $this->json(['error' => 'La fecha del servicio no es válida o es futura'], Response::HTTP_BAD_REQUEST);
        }

        $tiposValidos = ['monta_natural', 'inseminacion_artificial', 'transferencia_embrion'];
        if (!in_array($tipoServicio, $tiposValidos)) {
            $tipoServicio = 'monta_natural';
        }

        $user = $this->getUser();
        $uReg = $user instanceof User ? $user->getId() : 1;

        try {
            $this->connection->executeStatement(
                "INSERT INTO REPRODUCCION (id_hembra, id_macho, tipo_servicio, fecha_servicio, resultado, observaciones, usuario_registro)
                 VALUES (:h, :m, :ts, TO_DATE(:f, 'YYYY-MM-DD'), 'pendiente', :obs, :ur)",
                [
                    'h'   => $idHembra,
                    'm'   => $idMacho,
                    'ts'  => $tipoServicio,
                    'f'   => $fechaServicio,
                    'obs' => $obs,
                    'ur'  => $uReg,
                ]
            );
        } catch (\Doctrine\DBAL\Exception $e) {
            $msg = $e->getPrevious()?->getMessage() ?? $e->getMessage();
            preg_match('/ORA-\d+:\s*(.*?)(?:\nORA-|\z)/s', $msg, $m);
            return $this->json(['error' => trim($m[1] ?? $msg)], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $newId = (int) $this->connection->fetchOne(
            'SELECT MAX(id_reproduccion) FROM REPRODUCCION WHERE id_hembra = :h AND fecha_servicio = TO_DATE(:f, \'YYYY-MM-DD\')',
            ['h' => $idHembra, 'f' => $fechaServicio]
        );

        try {
            $this->auditoria->registrar(
                tabla: 'REPRODUCCION',
                operacion: 'CREAR',
                idRegistro: $newId ?: null,
                descripcion: "Registro de servicio reproductivo ({$tipoServicio}) de la {$this->auditoria->cabra($idHembra)}",
                datosNuevos: [
                    'idHembra'     => $idHembra,
                    'idMacho'      => $idMacho,
                    'tipoServicio' => $tipoServicio,
                    'fechaServicio'=> $fechaServicio,
                    'resultado'    => 'pendiente',
                    'observaciones'=> $obs,
                ],
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Reproducción registrada'], Response::HTTP_CREATED);
    }

    /**
     * Registra el parto de una hembra gestante y crea automáticamente las crías
     * como nuevos animales (ANIMAL) con su genealogía (padre/madre del servicio).
     * Las crías quedan registradas en "Mis cabras" para completar luego foto, chapeta, etc.
     */
    #[Route('/{id}/parto', name: 'api_reproduccion_parto', methods: ['POST'], requirements: ['id' => '\d+'])]
    public function registrarParto(int $id, Request $request): JsonResponse
    {
        $data        = json_decode($request->getContent(), true) ?? [];
        $fechaReal   = $data['fechaPartoReal'] ?? date('Y-m-d');
        $dificultad  = $data['dificultadParto'] ?? 'normal';
        $resultado   = $data['resultado'] ?? 'exitoso';
        $obs         = $data['observaciones'] ?? null;
        $crias       = is_array($data['crias'] ?? null) ? $data['crias'] : [];

        $dificultadesValidas = ['normal', 'asistido', 'distocico', 'cesarea'];
        if (!in_array($dificultad, $dificultadesValidas, true)) $dificultad = 'normal';
        $resultadosValidos = ['exitoso', 'aborto', 'mortinato', 'pendiente'];
        if (!in_array($resultado, $resultadosValidos, true)) $resultado = 'exitoso';

        $numCrias = count($crias);
        if ($numCrias < 1 || $numCrias > 3) {
            return $this->json(['error' => 'El número de crías debe estar entre 1 y 3.'], Response::HTTP_BAD_REQUEST);
        }

        $repro = $this->connection->fetchAssociative(
            'SELECT * FROM REPRODUCCION WHERE id_reproduccion = :id',
            ['id' => $id]
        );
        if (!$repro) {
            return $this->json(['error' => 'Registro reproductivo no encontrado'], Response::HTTP_NOT_FOUND);
        }

        $idHembra = (int) $repro['ID_HEMBRA'];
        $idMacho  = $repro['ID_MACHO'] !== null ? (int) $repro['ID_MACHO'] : null;

        // Raza heredada de la madre (las crías nacen de la madre del servicio)
        $idRazaMadre = (int) $this->connection->fetchOne(
            'SELECT id_raza FROM ANIMAL WHERE id_animal = :id', ['id' => $idHembra]
        );

        $tipoPartoMap = [1 => 'simple', 2 => 'doble', 3 => 'triple'];
        $tipoParto = $tipoPartoMap[$numCrias] ?? 'multiple';

        $user = $this->getUser();
        $uReg = $user instanceof User ? $user->getId() : 1;

        $criasCreadas = [];

        $this->connection->beginTransaction();
        try {
            // 1. Actualizar el registro reproductivo (el parto)
            $this->connection->executeStatement(
                "UPDATE REPRODUCCION SET
                    fecha_parto_real = TO_DATE(:fr, 'YYYY-MM-DD'),
                    numero_crias     = :nc,
                    tipo_parto       = :tp,
                    dificultad_parto = :dif,
                    resultado        = :res,
                    observaciones    = NVL(:obs, observaciones)
                  WHERE id_reproduccion = :id",
                [
                    'fr' => $fechaReal, 'nc' => $numCrias, 'tp' => $tipoParto,
                    'dif' => $dificultad, 'res' => $resultado, 'obs' => $obs, 'id' => $id,
                ]
            );

            // 2. Crear cada cría como ANIMAL + GENEALOGIA
            $n = 0;
            foreach ($crias as $cria) {
                $n++;
                $sexo = ($cria['sexo'] ?? 'hembra') === 'macho' ? 'macho' : 'hembra';
                $vivo = (bool) ($cria['vivo'] ?? true);
                $nombre = trim($cria['nombre'] ?? '') ?: null;
                // Código provisional único; el usuario asignará la chapeta real luego
                $codigo = 'CRIA-' . $id . '-' . $n;
                $estadoCria = $vivo ? 'activo' : 'muerto';
                $motivoCria = $vivo ? null : 'Cría nacida muerta (mortinato)';
                $estProdCria = $vivo && $sexo === 'hembra' ? 'cabrita' : null;

                $this->connection->executeStatement(
                    "INSERT INTO ANIMAL
                        (codigo_identificacion, nombre, fecha_nacimiento, sexo, id_raza,
                         estado, motivo_estado, fecha_cambio_estado, estado_productivo, id_reproduccion_origen, usuario_registro)
                     VALUES
                        (:cod, :nom, TO_DATE(:fn, 'YYYY-MM-DD'), :sexo, :raza,
                         :est, :mot, " . ($vivo ? 'NULL' : 'CURRENT_TIMESTAMP') . ", :estprod, :repro, :ureg)",
                    [
                        'cod' => $codigo, 'nom' => $nombre, 'fn' => $fechaReal, 'sexo' => $sexo,
                        'raza' => $idRazaMadre, 'est' => $estadoCria, 'mot' => $motivoCria, 'estprod' => $estProdCria,
                        'repro' => $id, 'ureg' => $uReg,
                    ]
                );

                $idCria = (int) $this->connection->fetchOne(
                    'SELECT id_animal FROM ANIMAL WHERE codigo_identificacion = :c', ['c' => $codigo]
                );

                // Genealogía: padre = macho del servicio (si hubo), madre = hembra del servicio
                $this->connection->executeStatement(
                    "INSERT INTO GENEALOGIA (id_animal, id_padre, id_madre)
                     VALUES (:a, :p, :m)",
                    ['a' => $idCria, 'p' => $idMacho, 'm' => $idHembra]
                );

                $criasCreadas[] = ['id' => $idCria, 'codigo' => $codigo, 'sexo' => $sexo, 'vivo' => $vivo];
            }

            // 3. Tras el parto la madre entra en lactancia
            $this->connection->executeStatement(
                "UPDATE ANIMAL SET estado_productivo = 'produccion' WHERE id_animal = :h",
                ['h' => $idHembra]
            );

            $this->connection->commit();
        } catch (\Throwable $e) {
            $this->connection->rollBack();
            $msg = $e->getPrevious()?->getMessage() ?? $e->getMessage();
            preg_match('/ORA-\d+:\s*(.*?)(?:\nORA-|\z)/s', $msg, $mm);
            return $this->json(
                ['error' => 'No se pudo registrar el parto: ' . trim($mm[1] ?? $msg)],
                Response::HTTP_UNPROCESSABLE_ENTITY
            );
        }

        try {
            $this->auditoria->registrar(
                tabla: 'REPRODUCCION',
                operacion: 'ACTUALIZAR',
                idRegistro: $id,
                descripcion: "Registro de parto ({$numCrias} cría(s)) y alta automática de crías de la {$this->auditoria->cabra($idHembra)}",
                datosNuevos: ['fechaPartoReal' => $fechaReal, 'numeroCrias' => $numCrias, 'crias' => $criasCreadas],
            );
        } catch (\Throwable) {}

        return $this->json([
            'success' => true,
            'message' => "Parto registrado. Se crearon {$numCrias} cría(s) automáticamente.",
            'crias'   => $criasCreadas,
        ], Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_reproduccion_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $data       = json_decode($request->getContent(), true) ?? [];
        $resultado      = $data['resultado']          ?? null;
        $numCrias       = $data['numeroCrias']        ?? null;
        $tipoParto      = $data['tipoParto']          ?? null;
        $fechaReal      = $data['fechaPartoReal']     ?? null;
        $fechaEstimada  = $data['fechaPartoEstimada'] ?? null;
        $dificultad     = $data['dificultadParto']    ?? null;
        $obs            = $data['observaciones']      ?? null;

        // Validar valores contra CHECK constraints
        // tipo_parto: simple = sencillo, doble = gemelar, triple = trillizo
        $resultadosValidos  = ['exitoso', 'aborto', 'mortinato', 'pendiente'];
        $tiposPartoValidos  = ['simple', 'doble', 'triple', 'multiple'];
        $dificultadesValidas = ['normal', 'asistido', 'distocico', 'cesarea'];
        if ($resultado  && !in_array($resultado,  $resultadosValidos))  $resultado  = null;
        if ($tipoParto  && !in_array($tipoParto,  $tiposPartoValidos))  $tipoParto  = null;
        if ($dificultad && !in_array($dificultad, $dificultadesValidas)) $dificultad = null;

        $oldRow = $this->connection->fetchAssociative(
            'SELECT * FROM REPRODUCCION WHERE id_reproduccion = :id',
            ['id' => $id]
        );

        if (!$oldRow) {
            return $this->json(['error' => 'Registro no encontrado'], Response::HTTP_NOT_FOUND);
        }

        $this->connection->executeStatement(
            "UPDATE REPRODUCCION SET
               resultado            = NVL(:res, resultado),
               numero_crias         = NVL(:nc, numero_crias),
               tipo_parto           = NVL(:tp, tipo_parto),
               fecha_parto_real     = CASE WHEN :fr IS NOT NULL THEN TO_DATE(:fr, 'YYYY-MM-DD') ELSE fecha_parto_real END,
               fecha_parto_estimada = CASE WHEN :fe IS NOT NULL THEN TO_DATE(:fe, 'YYYY-MM-DD') ELSE fecha_parto_estimada END,
               dificultad_parto     = NVL(:dif, dificultad_parto),
               observaciones        = NVL(:obs, observaciones)
             WHERE id_reproduccion = :id",
            [
                'res' => $resultado,
                'nc'  => $numCrias,
                'tp'  => $tipoParto,
                'fr'  => $fechaReal,
                'fe'  => $fechaEstimada,
                'dif' => $dificultad,
                'obs' => $obs,
                'id'  => $id,
            ]
        );

        // Diagnóstico de gestación positivo (aún sin parto): la hembra queda preñada
        if ($resultado === 'exitoso' && !$fechaReal && $oldRow['FECHA_PARTO_REAL'] === null) {
            $this->connection->executeStatement(
                "UPDATE ANIMAL SET estado_productivo = 'prenada' WHERE id_animal = :h",
                ['h' => (int) $oldRow['ID_HEMBRA']]
            );
        }

        try {
            $this->auditoria->registrar(
                tabla: 'REPRODUCCION',
                operacion: 'ACTUALIZAR',
                idRegistro: $id,
                descripcion: "Actualización de la monta de la {$this->auditoria->cabra($oldRow['ID_HEMBRA'])}",
                datosAnt: $oldRow,
                datosNuevos: $this->connection->fetchAssociative('SELECT * FROM REPRODUCCION WHERE id_reproduccion = :id', ['id' => $id]) ?: [],
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Reproducción actualizada']);
    }

    /** Borra la monta. Las crías que ya se registraron en el parto se quedan, con su padre y su madre. */
    #[Route('/{id}', name: 'api_reproduccion_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id): JsonResponse
    {
        $antes = $this->connection->fetchAssociative('SELECT * FROM REPRODUCCION WHERE id_reproduccion = :id', ['id' => $id]);
        if (!$antes) {
            return $this->json(['error' => 'Ese registro ya no existe. Actualice la lista.'], Response::HTTP_NOT_FOUND);
        }

        $this->connection->transactional(function () use ($id) {
            $this->connection->executeStatement('UPDATE ANIMAL SET id_reproduccion_origen = NULL WHERE id_reproduccion_origen = :id', ['id' => $id]);
            $this->connection->executeStatement('DELETE FROM REPRODUCCION WHERE id_reproduccion = :id', ['id' => $id]);
        });

        try {
            $this->auditoria->registrar(tabla: 'REPRODUCCION', operacion: 'ELIMINAR', idRegistro: $id,
                descripcion: "Eliminación de una monta de la {$this->auditoria->cabra($antes['ID_HEMBRA'])}", datosAnt: $antes);
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Monta eliminada']);
    }
}
