<?php

namespace App\Service;

/**
 * Motor de cálculo de la metodología de bienestar animal (MEBA - ICA v3.0).
 *
 * Cada indicador puntúa 0, 20, 55 o 100. Se agrupan en tres tipos de medida
 * con peso fijo: Recursos 35 %, Animal 55 %, Gestión 10 %. El puntaje de cada
 * grupo es el promedio de sus indicadores aplicables; el total es la suma
 * ponderada (renormalizada si algún grupo no tiene indicadores aplicables).
 */
class BienestarService
{
    public const PESOS = [
        'RECURSOS' => 0.35,
        'ANIMAL'   => 0.55,
        'GESTION'  => 0.10,
    ];

    /**
     * @param array<int,array{tipoMedida:string,puntaje:int|null,aplica:bool,codigo?:string,nombre?:string}> $detalles
     *
     * @return array{
     *   puntRecursos: float|null,
     *   puntAnimal: float|null,
     *   puntGestion: float|null,
     *   puntTotal: float,
     *   clasificacion: string,
     *   pendientes: array<int,array{codigo:string,nombre:string,puntaje:int}>,
     *   rango: array{sinCalificar:int,minimo:float,maximo:float,clasificacionMin:string,clasificacionMax:string}
     * }
     */
    public function calcular(array $detalles, bool $tieneRspp, bool $tieneAsi): array
    {
        $sumas  = ['RECURSOS' => 0.0, 'ANIMAL' => 0.0, 'GESTION' => 0.0];
        $conteo = ['RECURSOS' => 0,   'ANIMAL' => 0,   'GESTION' => 0];

        foreach ($detalles as $d) {
            // No aplica o sin calificar (borrador): no entra en el promedio
            if (empty($d['aplica']) || $d['puntaje'] === null) {
                continue;
            }
            $grupo = $d['tipoMedida'];
            if (!isset($sumas[$grupo])) {
                continue;
            }
            $sumas[$grupo]  += (float) $d['puntaje'];
            $conteo[$grupo] += 1;
        }

        $promedios = [];
        foreach ($sumas as $grupo => $suma) {
            $promedios[$grupo] = $conteo[$grupo] > 0
                ? round($suma / $conteo[$grupo], 2)
                : null;
        }

        // Total ponderado, renormalizado sobre los grupos que sí tienen datos.
        $acum = 0.0;
        $pesoUsado = 0.0;
        foreach (self::PESOS as $grupo => $peso) {
            if ($promedios[$grupo] !== null) {
                $acum      += $promedios[$grupo] * $peso;
                $pesoUsado += $peso;
            }
        }
        $total = $pesoUsado > 0 ? round($acum / $pesoUsado, 2) : 0.0;

        // Indicadores aplicables que aún no llegan a 100 (lo que falta para el máximo).
        $pendientes = [];
        foreach ($detalles as $d) {
            if (!empty($d['aplica']) && $d['puntaje'] !== null && (int) $d['puntaje'] < 100) {
                $pendientes[] = [
                    'codigo'  => $d['codigo'] ?? '',
                    'nombre'  => $d['nombre'] ?? ($d['codigo'] ?? ''),
                    'puntaje' => (int) $d['puntaje'],
                ];
            }
        }

        return [
            'puntRecursos'  => $promedios['RECURSOS'],
            'puntAnimal'    => $promedios['ANIMAL'],
            'puntGestion'   => $promedios['GESTION'],
            'puntTotal'     => $total,
            'clasificacion' => $this->clasificar($total, $tieneRspp, $tieneAsi),
            'pendientes'    => $pendientes,
            'rango'         => $this->rango($detalles, $tieneRspp, $tieneAsi),
        ];
    }

    /**
     * Entre qué valores puede quedar el total cuando faltan indicadores: el mínimo
     * supone que todos los pendientes sacan 0 y el máximo que todos sacan 100.
     * Con la evaluación completa, los dos son iguales al total.
     */
    public function rango(array $detalles, bool $tieneRspp, bool $tieneAsi): array
    {
        $suma = $calificados = $faltan = array_fill_keys(array_keys(self::PESOS), 0);
        foreach ($detalles as $d) {
            $g = $d['tipoMedida'];
            if (empty($d['aplica']) || !isset($suma[$g])) {
                continue;
            }
            if ($d['puntaje'] === null) {
                $faltan[$g]++;
            } else {
                $suma[$g] += (int) $d['puntaje'];
                $calificados[$g]++;
            }
        }
        $min = $max = $peso = 0.0;
        foreach (self::PESOS as $g => $p) {
            $n = $calificados[$g] + $faltan[$g];
            if ($n === 0) {
                continue;
            }
            $min  += $p * $suma[$g] / $n;
            $max  += $p * ($suma[$g] + 100 * $faltan[$g]) / $n;
            $peso += $p;
        }
        $min = $peso > 0 ? round($min / $peso, 2) : 0.0;
        $max = $peso > 0 ? round($max / $peso, 2) : 0.0;

        return [
            'sinCalificar'     => array_sum($faltan),
            'minimo'           => $min,
            'maximo'           => $max,
            'clasificacionMin' => $this->clasificar($min, $tieneRspp, $tieneAsi),
            'clasificacionMax' => $this->clasificar($max, $tieneRspp, $tieneAsi),
        ];
    }

    /**
     * Clasificación final del predio (Tabla 3 del MEBA).
     * EXCELENTE exige además RSPP + ASI; sin ellos el tope es ALTO.
     */
    public function clasificar(float $total, bool $tieneRspp, bool $tieneAsi): string
    {
        if ($total >= 90 && $tieneRspp && $tieneAsi) {
            return 'EXCELENTE';
        }
        if ($total >= 75) {
            return 'ALTO';
        }
        if ($total >= 50) {
            return 'MEDIO';
        }
        return 'BAJO';
    }
}
