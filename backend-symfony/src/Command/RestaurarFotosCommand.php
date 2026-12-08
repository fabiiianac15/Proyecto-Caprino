<?php

namespace App\Command;

use App\Service\RespaldoFotos;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Devuelve al disco las fotos guardadas en Oracle. Por defecto solo escribe
 * las que faltan o están dañadas; nunca borra nada del disco.
 * Con --verificar solo compara, sin escribir.
 */
#[AsCommand(name: 'app:restaurar-fotos', description: 'Devuelve al disco las fotos guardadas en el respaldo de Oracle')]
class RestaurarFotosCommand extends Command
{
    public function __construct(private RespaldoFotos $respaldo)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('verificar', null, InputOption::VALUE_NONE, 'Solo comparar el respaldo con el disco, sin escribir nada');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $verificar = (bool) $input->getOption('verificar');
        $bien = $faltan = $distintas = $escritas = $errores = 0;

        foreach ($this->respaldo->listado() as $fila) {
            $ruta = $fila['RUTA'] ?? $fila['ruta'];
            $hash = $fila['HASH_SHA256'] ?? $fila['hash_sha256'];
            $abs = $this->respaldo->destino($ruta);
            if (!$abs) {
                $output->writeln("<comment>Ruta sin carpeta de destino: {$ruta}</comment>");
                $errores++;
                continue;
            }

            if (is_file($abs)) {
                if (hash_file('sha256', $abs) === $hash) {
                    $bien++;
                    continue;
                }
                $distintas++;
            } else {
                $faltan++;
            }
            if ($verificar) {
                $output->writeln(is_file($abs) ? "  distinta: {$ruta}" : "  falta: {$ruta}", OutputInterface::VERBOSITY_VERBOSE);
                continue;
            }

            [$contenido, $h] = $this->respaldo->leer($ruta) ?? [null, null];
            if ($contenido === null || hash('sha256', $contenido) !== $h) {
                $output->writeln("<error>El respaldo de {$ruta} no está completo</error>");
                $errores++;
                continue;
            }
            if (!is_dir(dirname($abs)) && !@mkdir(dirname($abs), 0775, true)) {
                $output->writeln("<error>No se pudo crear la carpeta de {$abs}</error>");
                $errores++;
                continue;
            }
            if (file_put_contents($abs, $contenido) === false) {
                $output->writeln("<error>No se pudo escribir {$abs}</error>");
                $errores++;
                continue;
            }
            $escritas++;
        }

        $output->writeln(sprintf(
            '%s: iguales en disco: %d | faltaban: %d | distintas: %d | escritas: %d | errores: %d',
            $verificar ? 'Verificación' : 'Restauración',
            $bien, $faltan, $distintas, $escritas, $errores,
        ));

        return $errores ? Command::FAILURE : Command::SUCCESS;
    }
}
