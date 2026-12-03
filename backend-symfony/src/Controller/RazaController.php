<?php

namespace App\Controller;

use App\Doctrine\TextoLargo;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\Routing\Annotation\Route;

#[Route('/api')]
class RazaController extends AbstractController
{
    public function __construct(private Connection $connection) {}

    #[Route('/razas', name: 'api_razas', methods: ['GET'])]
    public function index(): JsonResponse
    {
        $rows = TextoLargo::completar($this->connection, $this->connection->fetchAllAssociative(
            "SELECT id_raza, nombre_raza, origen, aptitud, " . TextoLargo::sql('caracteristicas') . " FROM RAZA WHERE estado = 'activo' ORDER BY nombre_raza"
        ), 'RAZA', 'id_raza', 'caracteristicas');

        $data = array_map(fn($row) => [
            'id_raza'        => (int) $row['ID_RAZA'],
            'nombre_raza'    => $row['NOMBRE_RAZA'],
            'origen'         => $row['ORIGEN'],
            'caracteristicas'=> $row['CARACTERISTICAS'],
            'aptitud'        => $row['APTITUD'],
        ], $rows);

        return $this->json(['data' => $data]);
    }
}
