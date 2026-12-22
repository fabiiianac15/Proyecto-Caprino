<?php

namespace App\Tests\Unidad;

use App\Service\ClasificacionLinealService;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

/** PU-API-02: clasificación lineal (Apariencia 25, Estructura 15, Mamario 40, Patas 20). */
class ClasificacionLinealServiceTest extends TestCase
{
    /** 17 rasgos repartidos en las cuatro regiones, como en las hembras. */
    private static function catalogo(): array
    {
        $cat = [];
        foreach (['APARIENCIA' => [25, 4], 'ESTRUCTURA' => [15, 3], 'MAMARIO' => [40, 7], 'PATAS' => [20, 3]] as $region => [$pts, $n]) {
            for ($i = 0; $i < $n; $i++) {
                $cat[count($cat) + 1] = ['region' => $region, 'ptsRegion' => $pts];
            }
        }
        return $cat;
    }

    #[TestWith([3, 100.0, 'EXCELENTE'])]
    #[TestWith([2, 50.0, 'POBRE'])]
    #[TestWith([1, 10.0, 'POBRE'])]
    public function testTodosLosRasgosIguales(int $calificacion, float $total, string $categoria): void
    {
        $detalles = array_map(fn ($id) => ['idRasgo' => $id, 'calificacion' => $calificacion], array_keys(self::catalogo()));
        $r = (new ClasificacionLinealService())->calcular($detalles, self::catalogo());
        self::assertSame($total, $r['puntFinal']);
        self::assertSame($categoria, $r['categoria']);
    }

    public function testPuntosPropiosDelRasgoYRasgoDesconocido(): void
    {
        $r = (new ClasificacionLinealService())->calcular(
            [['idRasgo' => 1, 'calificacion' => 3], ['idRasgo' => 99, 'calificacion' => 3]],
            [1 => ['region' => 'PATAS', 'ptsRegion' => 20, 'ptsRasgo' => 8.0], 2 => ['region' => 'PATAS', 'ptsRegion' => 20, 'ptsRasgo' => 12.0]],
        );
        self::assertSame(8.0, $r['puntFinal']);
    }

    #[TestWith([90.0, 'EXCELENTE'])]
    #[TestWith([89.99, 'MUY_BUENO'])]
    #[TestWith([85.0, 'MUY_BUENO'])]
    #[TestWith([80.0, 'BUENO'])]
    #[TestWith([70.0, 'ACEPTABLE'])]
    #[TestWith([60.0, 'REGULAR'])]
    #[TestWith([59.99, 'POBRE'])]
    public function testCategorias(float $puntos, string $categoria): void
    {
        self::assertSame($categoria, (new ClasificacionLinealService())->categoria($puntos));
    }

    public function testIndicesZoometricos(): void
    {
        $i = (new ClasificacionLinealService())->indices(['LONG_CORP' => 72.0, 'PER_TOR' => 80.0, 'ALZ_CRUZ' => 70.0]);
        self::assertSame(['CORPORAL', 'PROPORCION'], array_column($i, 'codigo'));
        self::assertSame([90.0, 97.2], array_column($i, 'valor'));
    }
}
