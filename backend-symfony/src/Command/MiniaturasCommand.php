<?php

namespace App\Command;

use App\Service\Miniatura;
use Symfony\Component\Console\Attribute\AsCommand;
use Symfony\Component\Console\Command\Command;
use Symfony\Component\Console\Input\InputInterface;
use Symfony\Component\Console\Output\OutputInterface;
use Symfony\Component\DependencyInjection\Attribute\Autowire;

#[AsCommand(name: 'app:miniaturas', description: 'Crea las miniaturas que falten de las fotos de las cabras')]
class MiniaturasCommand extends Command
{
    public function __construct(#[Autowire('%kernel.project_dir%')] private string $raiz)
    {
        parent::__construct();
    }

    protected function execute(InputInterface $input, OutputInterface $output): int
    {
        $n = $mal = 0;
        $dir = $this->raiz . '/public/uploads/animales';
        foreach (is_dir($dir) ? new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($dir, \FilesystemIterator::SKIP_DOTS)) : [] as $f) {
            $foto = $f->getPathname();
            if (str_ends_with($foto, '.mini.jpg') || is_file(Miniatura::ruta($foto))) {
                continue;
            }
            Miniatura::crear($foto) ? $n++ : $mal++;
        }
        $output->writeln("Miniaturas creadas: {$n}. No se pudieron crear: {$mal}.");

        return Command::SUCCESS;
    }
}
