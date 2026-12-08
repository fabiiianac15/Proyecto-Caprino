<?php

namespace App\Command;

use App\Service\RespaldoFotos;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Input\InputOption;
use Symfony\Component\Console\Output\OutputInterface;

/**
 * Copia en Oracle las fotos nuevas o cambiadas. Las que ya están iguales no
 * se vuelven a subir, así que se puede correr todos los días.
 * Las fotos borradas del disco se conservan en el respaldo, salvo con --limpiar.
 */
#[AsCommand(name: 'app:respaldar-fotos', description: 'Copia en Oracle las fotos nuevas o cambiadas del servidor')]
class RespaldarFotosCommand extends Command
{
    public function __construct(private RespaldoFotos $respaldo)
    {
        parent::__construct();
    }

    protected function configure(): void
    {
        $this->addOption('limpiar', null, InputOption::VALUE_NONE, 'Quitar del respaldo las fotos que ya no existen en el disco');
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $inicio = microtime(true);
        $this->respaldo->crearTablaSiFalta();

        $enDisco = $this->respaldo->archivosEnDisco();
        $ya = $this->respaldo->respaldados();
        $nuevas = $cambiadas = $iguales = $errores = 0;
        $bytes = 0;

        foreach ($enDisco as $ruta => $abs) {
            $hash = @hash_file('sha256', $abs);
            if ($hash === false) {
                $output->writeln("<error>No se pudo leer {$abs}</error>");
                $errores++;
                continue;
            }
            if (($ya[$ruta] ?? null) === $hash) {
                $iguales++;
                continue;
            }
            try {
                $this->respaldo->guardar($ruta, $abs, $hash, isset($ya[$ruta]));
                isset($ya[$ruta]) ? $cambiadas++ : $nuevas++;
                $bytes += (int) filesize($abs);
            } catch (\Throwable $e) {
                $output->writeln("<error>{$ruta}: {$e->getMessage()}</error>");
                $errores++;
            }
        }

        $borradas = 0;
        $soloEnRespaldo = array_diff_key($ya, $enDisco);
        if ($input->getOption('limpiar')) {
            foreach (array_keys($soloEnRespaldo) as $ruta) {
                $this->respaldo->borrar($ruta);
                $borradas++;
            }
        }

        $output->writeln(sprintf(
            '[%s] Fotos en disco: %d | nuevas: %d | cambiadas: %d | ya estaban: %d | subido: %.1f MB | errores: %d | solo en el respaldo: %d%s | %.0f s',
            date('Y-m-d H:i'),
            count($enDisco), $nuevas, $cambiadas, $iguales, $bytes / 1048576, $errores,
            count($soloEnRespaldo), $borradas ? " (quitadas: {$borradas})" : '',
            microtime(true) - $inicio,
        ));

        return $errores ? Command::FAILURE : Command::SUCCESS;
    }
}
