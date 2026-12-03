<?php

namespace App\Controller;

use App\Entity\User;
use App\Service\AuditoriaService;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api/pesaje')]
class PesajeController extends AbstractController
{
    public function __construct(
        private Connection $connection,
        private AuditoriaService $auditoria,
    ) {}

    #[Route('', name: 'api_pesaje_list', methods: ['GET'])]
    public function list(Request $request): JsonResponse
    {
        $animalId = $request->query->get('animal');
        $sql = "SELECT p.id_pesaje, p.id_animal, a.nombre as nombre_animal,
                       a.codigo_identificacion, p.fecha_pesaje, p.peso_kg,
                       p.edad_dias, p.ganancia_diaria_kg, p.condicion_corporal,
                       p.metodo_pesaje, p.observaciones
                FROM PESAJE p JOIN ANIMAL a ON p.id_animal = a.id_animal";
        $params = [];

        if ($animalId) {
            $sql .= ' WHERE p.id_animal = :animalId';
            $params['animalId'] = (int) $animalId;
        }

        $sql .= ' ORDER BY p.fecha_pesaje DESC';

        $rows = $this->connection->fetchAllAssociative($sql, $params);

        $data = array_map(fn($row) => [
            'id'               => (int) $row['ID_PESAJE'],
            'idAnimal'         => (int) $row['ID_ANIMAL'],
            'nombreAnimal'     => $row['NOMBRE_ANIMAL'],
            'codigoAnimal'     => $row['CODIGO_IDENTIFICACION'],
            'fechaPesaje'      => $row['FECHA_PESAJE'],
            'pesoKg'           => (float) $row['PESO_KG'],
            'edadDias'         => $row['EDAD_DIAS'] !== null ? (int) $row['EDAD_DIAS'] : null,
            'gananciaDiariaKg' => $row['GANANCIA_DIARIA_KG'] !== null ? (float) $row['GANANCIA_DIARIA_KG'] : null,
            'condicionCorporal'=> $row['CONDICION_CORPORAL'] !== null ? (float) $row['CONDICION_CORPORAL'] : null,
            'metodoPesaje'     => $row['METODO_PESAJE'],
            'observaciones'    => $row['OBSERVACIONES'],
        ], $rows);

        return $this->json(['data' => $data]);
    }

    #[Route('', name: 'api_pesaje_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data      = json_decode($request->getContent(), true) ?? [];
        $idAnimal  = $data['idAnimal']    ?? null;
        $fecha     = $data['fechaPesaje'] ?? date('Y-m-d');
        $pesoKg    = $data['pesoKg']      ?? null;
        $condicion = $data['condicionCorporal'] ?? null;
        $metodo    = $data['metodoPesaje'] ?? null;
        $obs       = $data['observaciones'] ?? null;

        if (!$idAnimal || $pesoKg === null) {
            return $this->json(['error' => 'Campos requeridos: idAnimal, pesoKg'], Response::HTTP_BAD_REQUEST);
        }

        $user = $this->getUser();
        $uReg = $user instanceof User ? $user->getId() : 1;

        try {
            $this->connection->executeStatement(
                "INSERT INTO PESAJE (id_animal, fecha_pesaje, peso_kg, condicion_corporal, metodo_pesaje, observaciones, usuario_registro)
                 VALUES (:id, TO_DATE(:f, 'YYYY-MM-DD'), :p, :cc, :met, :obs, :ur)",
                [
                    'id'  => $idAnimal,
                    'f'   => $fecha,
                    'p'   => $pesoKg,
                    'cc'  => $condicion,
                    'met' => $metodo,
                    'obs' => $obs,
                    'ur'  => $uReg,
                ]
            );
        } catch (\Doctrine\DBAL\Exception $e) {
            $msg = $e->getPrevious()?->getMessage() ?? $e->getMessage();
            preg_match('/ORA-\d+:\s*(.*?)(?:\nORA-|\z)/s', $msg, $m);
            return $this->json(['error' => trim($m[1] ?? $msg)], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        $this->recalcular((int) $idAnimal);

        $newId = (int) $this->connection->fetchOne(
            'SELECT MAX(id_pesaje) FROM PESAJE WHERE id_animal = :id AND fecha_pesaje = TO_DATE(:f, \'YYYY-MM-DD\')',
            ['id' => $idAnimal, 'f' => $fecha]
        );

        try {
            $this->auditoria->registrar(
                tabla: 'PESAJE',
                operacion: 'CREAR',
                idRegistro: $newId ?: null,
                descripcion: "Registro de pesaje de la {$this->auditoria->cabra($idAnimal)} - {$pesoKg} kg",
                datosNuevos: [
                    'idAnimal'         => $idAnimal,
                    'fechaPesaje'      => $fecha,
                    'pesoKg'           => $pesoKg,
                    'condicionCorporal'=> $condicion,
                    'metodoPesaje'     => $metodo,
                    'observaciones'    => $obs,
                ],
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Pesaje registrado'], Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_pesaje_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $d    = json_decode($request->getContent(), true) ?? [];
        $fila = fn() => $this->connection->fetchAssociative('SELECT * FROM PESAJE WHERE id_pesaje = :id', ['id' => $id]);
        $antes = $fila();
        if (!$antes) {
            return $this->json(['error' => 'Ese registro ya no existe. Actualice la lista.'], Response::HTTP_NOT_FOUND);
        }
        $idAnimal = (int) ($d['idAnimal'] ?? $antes['ID_ANIMAL']);
        $fecha    = ($d['fechaPesaje'] ?? null) ?: substr((string) $antes['FECHA_PESAJE'], 0, 10);
        $peso     = (float) ($d['pesoKg'] ?? $antes['PESO_KG']);
        if ($peso <= 0) {
            return $this->json(['error' => 'El peso debe ser mayor que 0.'], Response::HTTP_BAD_REQUEST);
        }
        $nacimiento = $this->connection->fetchOne("SELECT TO_CHAR(fecha_nacimiento, 'YYYY-MM-DD') FROM ANIMAL WHERE id_animal = :id", ['id' => $idAnimal]);
        if ($nacimiento && $fecha < $nacimiento) {
            return $this->json(['error' => 'La fecha de pesaje no puede ser anterior a la fecha de nacimiento del animal'], Response::HTTP_UNPROCESSABLE_ENTITY);
        }

        try {
            $this->connection->executeStatement(
                "UPDATE PESAJE SET id_animal = :a, fecha_pesaje = TO_DATE(:f, 'YYYY-MM-DD'), peso_kg = :p,
                        condicion_corporal = :cc, metodo_pesaje = :met, observaciones = :obs
                  WHERE id_pesaje = :id",
                [
                    'a' => $idAnimal, 'f' => $fecha, 'p' => $peso, 'cc' => $d['condicionCorporal'] ?? null,
                    'met' => $d['metodoPesaje'] ?? null, 'obs' => $d['observaciones'] ?? null, 'id' => $id,
                ]
            );
        } catch (\Doctrine\DBAL\Exception $e) {
            $msg = $e->getPrevious()?->getMessage() ?? $e->getMessage();
            preg_match('/ORA-\d+:\s*(.*?)(?:\nORA-|\z)/s', $msg, $m);
            return $this->json(['error' => trim($m[1] ?? $msg)], Response::HTTP_UNPROCESSABLE_ENTITY);
        }
        $this->recalcular($idAnimal);
        if ($idAnimal !== (int) $antes['ID_ANIMAL']) {
            $this->recalcular((int) $antes['ID_ANIMAL']);
        }

        try {
            $this->auditoria->registrar(tabla: 'PESAJE', operacion: 'ACTUALIZAR', idRegistro: $id,
                descripcion: "Corrección de un pesaje de la {$this->auditoria->cabra($idAnimal)} - {$peso} kg", datosAnt: $antes, datosNuevos: $fila());
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Pesaje actualizado']);
    }

    /** La ganancia diaria depende del pesaje anterior: se rehace al agregar, corregir o borrar uno. */
    private function recalcular(int $idAnimal): void
    {
        $this->connection->executeStatement(
            'UPDATE /*+ NO_PARALLEL */ PESAJE y SET
                y.ganancia_diaria_kg = (SELECT ROUND((y.peso_kg - x.peso_kg) / GREATEST(TRUNC(y.fecha_pesaje - x.fecha_pesaje), 1), 3)
                    FROM PESAJE x WHERE x.id_animal = y.id_animal AND x.fecha_pesaje < y.fecha_pesaje
                    ORDER BY x.fecha_pesaje DESC, x.id_pesaje DESC FETCH FIRST 1 ROWS ONLY),
                y.edad_dias = (SELECT TRUNC(y.fecha_pesaje - a.fecha_nacimiento) FROM ANIMAL a WHERE a.id_animal = y.id_animal)
              WHERE y.id_animal = :id',
            ['id' => $idAnimal]
        );
    }

    #[Route('/{id}', name: 'api_pesaje_delete', methods: ['DELETE'], requirements: ['id' => '\d+'])]
    public function delete(int $id): JsonResponse
    {
        $oldRow = $this->connection->fetchAssociative(
            'SELECT * FROM PESAJE WHERE id_pesaje = :id',
            ['id' => $id]
        );

        if (!$oldRow) {
            return $this->json(['error' => 'Ese registro ya no existe. Actualice la lista.'], Response::HTTP_NOT_FOUND);
        }

        $this->connection->executeStatement(
            'DELETE FROM PESAJE WHERE id_pesaje = :id',
            ['id' => $id]
        );
        $this->recalcular((int) $oldRow['ID_ANIMAL']);

        try {
            $this->auditoria->registrar(
                tabla: 'PESAJE',
                operacion: 'ELIMINAR',
                idRegistro: $id,
                descripcion: "Eliminación de un pesaje de la {$this->auditoria->cabra($oldRow['ID_ANIMAL'] ?? 0)}",
                datosAnt: $oldRow ?: [],
            );
        } catch (\Throwable) {}

        return $this->json(['success' => true, 'message' => 'Pesaje eliminado']);
    }
}
