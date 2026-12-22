<?php

namespace App\Tests\Unidad;

use App\Service\BienestarService;
use PHPUnit\Framework\Attributes\TestWith;
use PHPUnit\Framework\TestCase;

/** PU-API-01: puntaje de bienestar MEBA (Recursos 35 %, Animal 55 %, Gestión 10 %). */
class BienestarServiceTest extends TestCase
{
    private static function ind(string $grupo, ?int $puntaje, bool $aplica = true): array
    {
        return ['tipoMedida' => $grupo, 'puntaje' => $puntaje, 'aplica' => $aplica, 'codigo' => 'X'];
    }

    public function testPonderaLosTresGrupos(): void
    {
        $r = (new BienestarService())->calcular([
            self::ind('RECURSOS', 100), self::ind('RECURSOS', 20), self::ind('ANIMAL', 55), self::ind('GESTION', 100),
        ], true, true);
        self::assertSame([60.0, 55.0, 100.0], [$r['puntRecursos'], $r['puntAnimal'], $r['puntGestion']]);
        self::assertSame(61.25, $r['puntTotal']);   // 60·0,35 + 55·0,55 + 100·0,10
        self::assertSame('MEDIO', $r['clasificacion']);
        self::assertCount(2, $r['pendientes']);
    }

    public function testLoQueNoAplicaNoBajaElPuntaje(): void
    {
        $r = (new BienestarService())->calcular([
            self::ind('RECURSOS', 100), self::ind('RECURSOS', 0, false), self::ind('ANIMAL', 100), self::ind('ANIMAL', null),
        ], true, true);
        self::assertSame(100.0, $r['puntTotal']);
        self::assertNull($r['puntGestion']);
    }

    public function testSinIndicadoresDaCero(): void
    {
        self::assertSame(0.0, (new BienestarService())->calcular([], true, true)['puntTotal']);
    }

    #[TestWith([90.0, true, true, 'EXCELENTE'])]
    #[TestWith([99.0, true, false, 'ALTO'])]
    #[TestWith([89.99, true, true, 'ALTO'])]
    #[TestWith([75.0, false, false, 'ALTO'])]
    #[TestWith([74.99, true, true, 'MEDIO'])]
    #[TestWith([50.0, true, true, 'MEDIO'])]
    #[TestWith([49.99, true, true, 'BAJO'])]
    public function testClasificacion(float $total, bool $rspp, bool $asi, string $nivel): void
    {
        self::assertSame($nivel, (new BienestarService())->clasificar($total, $rspp, $asi));
    }

    /** El borrador real de la granja: Recursos 76,54, Gestión 61,43 y 1 de 14 indicadores del animal, en 0. */
    public function testRangoDeUnaEvaluacionIncompleta(): void
    {
        $d = [self::ind('RECURSOS', 100), self::ind('RECURSOS', 55), self::ind('GESTION', 55), self::ind('ANIMAL', 0)];
        for ($i = 0; $i < 13; $i++) {
            $d[] = self::ind('ANIMAL', null);
        }
        $r = (new BienestarService())->rango($d, false, false);
        self::assertSame(13, $r['sinCalificar']);
        self::assertEqualsWithDelta(0.35 * 77.5 + 5.5, $r['minimo'], 0.01);
        self::assertEqualsWithDelta(0.35 * 77.5 + 5.5 + 0.55 * 1300 / 14, $r['maximo'], 0.01);
        self::assertSame(['BAJO', 'ALTO'], [$r['clasificacionMin'], $r['clasificacionMax']]);
    }

    public function testCompletaElRangoEsElTotal(): void
    {
        $r = (new BienestarService())->calcular([
            self::ind('RECURSOS', 100), self::ind('ANIMAL', 55), self::ind('ANIMAL', null, false), self::ind('GESTION', 20),
        ], true, true);
        self::assertSame(0, $r['rango']['sinCalificar']);
        self::assertSame([$r['puntTotal'], $r['puntTotal']], [$r['rango']['minimo'], $r['rango']['maximo']]);
    }

    public function testRangoSinIndicadores(): void
    {
        self::assertSame([0.0, 0.0], array_values(array_intersect_key(
            (new BienestarService())->rango([], true, true), ['minimo' => 1, 'maximo' => 1])));
    }
}
