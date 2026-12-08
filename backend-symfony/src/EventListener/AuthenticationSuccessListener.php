<?php

namespace App\EventListener;

use App\Entity\User;
use Doctrine\DBAL\Connection;
use Lexik\Bundle\JWTAuthenticationBundle\Event\AuthenticationSuccessEvent;
use Symfony\Component\EventDispatcher\Attribute\AsEventListener;

#[AsEventListener(event: 'lexik_jwt_authentication.on_authentication_success')]
class AuthenticationSuccessListener
{
    public function __construct(private Connection $connection) {}

    public function __invoke(AuthenticationSuccessEvent $event): void
    {
        $data = $event->getData();
        $user = $event->getUser();

        if (!$user instanceof User) {
            return;
        }

        $data['success'] = true;
        $data['message'] = 'Login exitoso';
        $data['user'] = [
            'id'     => $user->getId(),
            'nombre' => $user->getNombreCompleto(),
            'email'  => $user->getEmail(),
            'rol'    => $user->getRol(),
        ];

        $event->setData($data);

        // Para que el administrador vea quién usa el sistema (pantalla Usuarios)
        try {
            $this->connection->executeStatement('UPDATE USUARIO SET ultimo_acceso = SYSTIMESTAMP WHERE id_usuario = :id', ['id' => $user->getId()]);
        } catch (\Throwable) {
            // Un fallo aquí no debe impedir la entrada
        }
    }
}
