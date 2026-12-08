<?php

namespace App\Controller;

use App\Entity\User;
use App\Service\AuditoriaService;
use Doctrine\DBAL\Connection;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\Routing\Attribute\Route;

/**
 * Cuentas de usuario. El registro público está cerrado: solo un administrador
 * crea cuentas, cambia roles, las desactiva o asigna una contraseña nueva.
 * El acceso a /api/usuarios exige ROLE_ADMIN (ver security.yaml).
 */
#[Route('/api/usuarios')]
class UsuarioController extends AbstractController
{
    private const ROLES   = ['administrador', 'zootecnista', 'veterinario', 'tecnico'];
    private const ESTADOS = ['activo', 'inactivo'];

    public function __construct(
        private Connection $connection,
        private AuditoriaService $auditoria,
    ) {}

    #[Route('', name: 'api_usuarios_list', methods: ['GET'])]
    public function list(): JsonResponse
    {
        $filas = $this->connection->fetchAllAssociative(
            "SELECT id_usuario, nombre_completo, email, rol, estado, telefono,
                    TO_CHAR(ultimo_acceso - INTERVAL '5' HOUR, 'YYYY-MM-DD\"T\"HH24:MI:SS') AS ultimo_acceso,
                    TO_CHAR(fecha_creacion, 'YYYY-MM-DD') AS fecha_creacion
               FROM USUARIO ORDER BY CASE estado WHEN 'activo' THEN 0 ELSE 1 END, nombre_completo"
        );

        return $this->json(array_map(fn(array $f) => [
            'id'             => (int) $f['ID_USUARIO'],
            'nombre'         => $f['NOMBRE_COMPLETO'],
            'email'          => $f['EMAIL'],
            'rol'            => $f['ROL'],
            'estado'         => $f['ESTADO'],
            'telefono'       => $f['TELEFONO'],
            'ultimo_acceso'  => $f['ULTIMO_ACCESO'],
            'fecha_creacion' => $f['FECHA_CREACION'],
        ], $filas));
    }

    #[Route('', name: 'api_usuarios_create', methods: ['POST'])]
    public function create(Request $request): JsonResponse
    {
        $data     = json_decode($request->getContent(), true) ?? [];
        $nombre   = trim((string) ($data['nombre'] ?? ''));
        $email    = mb_strtolower(trim((string) ($data['email'] ?? '')));
        $password = (string) ($data['password'] ?? '');
        $rol      = (string) ($data['rol'] ?? 'tecnico');

        if ($error = $this->validar($nombre, $email, $rol)) {
            return $this->json(['error' => $error], Response::HTTP_BAD_REQUEST);
        }
        if (mb_strlen($password) < 8) {
            return $this->json(['error' => 'La contraseña debe tener al menos 8 caracteres.'], Response::HTTP_BAD_REQUEST);
        }
        if ((int) $this->connection->fetchOne('SELECT COUNT(*) FROM USUARIO WHERE LOWER(email) = :e', ['e' => $email]) > 0) {
            return $this->json(['error' => 'Ya existe una cuenta con ese correo.'], Response::HTTP_CONFLICT);
        }

        $this->connection->executeStatement(
            "INSERT INTO USUARIO (nombre_completo, email, password_hash, rol, estado) VALUES (:n, :e, :h, :r, 'activo')",
            ['n' => $nombre, 'e' => $email, 'h' => password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]), 'r' => $rol]
        );
        $id = (int) $this->connection->fetchOne('SELECT id_usuario FROM USUARIO WHERE LOWER(email) = :e', ['e' => $email]);

        $this->auditar('INSERT', $id, "Cuenta creada: {$email} ({$rol})", [], ['nombre' => $nombre, 'email' => $email, 'rol' => $rol]);

        return $this->json(['id' => $id, 'nombre' => $nombre, 'email' => $email, 'rol' => $rol, 'estado' => 'activo'], Response::HTTP_CREATED);
    }

    #[Route('/{id}', name: 'api_usuarios_update', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function update(int $id, Request $request): JsonResponse
    {
        $actual = $this->connection->fetchAssociative('SELECT nombre_completo, email, rol, estado FROM USUARIO WHERE id_usuario = :id', ['id' => $id]);
        if (!$actual) {
            return $this->json(['error' => 'Usuario no encontrado.'], Response::HTTP_NOT_FOUND);
        }

        $data   = json_decode($request->getContent(), true) ?? [];
        $nombre = trim((string) ($data['nombre'] ?? $actual['NOMBRE_COMPLETO']));
        $email  = mb_strtolower(trim((string) ($data['email'] ?? $actual['EMAIL'])));
        $rol    = (string) ($data['rol'] ?? $actual['ROL']);
        $estado = (string) ($data['estado'] ?? $actual['ESTADO']);

        if ($error = $this->validar($nombre, $email, $rol)) {
            return $this->json(['error' => $error], Response::HTTP_BAD_REQUEST);
        }
        if (!in_array($estado, self::ESTADOS, true)) {
            return $this->json(['error' => 'Estado no válido.'], Response::HTTP_BAD_REQUEST);
        }
        // El administrador no puede quitarse a sí mismo el acceso: la granja quedaría sin quien administre.
        if ($this->esUno($id) && ($rol !== 'administrador' || $estado !== 'activo')) {
            return $this->json(['error' => 'No puedes quitarte tu propio rol de administrador ni desactivar tu cuenta.'], Response::HTTP_BAD_REQUEST);
        }
        if ($email !== mb_strtolower($actual['EMAIL'])
            && (int) $this->connection->fetchOne('SELECT COUNT(*) FROM USUARIO WHERE LOWER(email) = :e AND id_usuario <> :id', ['e' => $email, 'id' => $id]) > 0) {
            return $this->json(['error' => 'Ya existe una cuenta con ese correo.'], Response::HTTP_CONFLICT);
        }

        $this->connection->executeStatement(
            'UPDATE USUARIO SET nombre_completo = :n, email = :e, rol = :r, estado = :s, fecha_modificacion = SYSTIMESTAMP WHERE id_usuario = :id',
            ['n' => $nombre, 'e' => $email, 'r' => $rol, 's' => $estado, 'id' => $id]
        );

        $antes = ['nombre' => $actual['NOMBRE_COMPLETO'], 'email' => $actual['EMAIL'], 'rol' => $actual['ROL'], 'estado' => $actual['ESTADO']];
        $despues = ['nombre' => $nombre, 'email' => $email, 'rol' => $rol, 'estado' => $estado];
        $this->auditar('UPDATE', $id, "Cuenta modificada: {$email}", $antes, $despues);

        return $this->json(['id' => $id] + $despues);
    }

    #[Route('/{id}/password', name: 'api_usuarios_password', methods: ['PUT'], requirements: ['id' => '\d+'])]
    public function password(int $id, Request $request): JsonResponse
    {
        $email = $this->connection->fetchOne('SELECT email FROM USUARIO WHERE id_usuario = :id', ['id' => $id]);
        if (!$email) {
            return $this->json(['error' => 'Usuario no encontrado.'], Response::HTTP_NOT_FOUND);
        }
        $password = (string) ((json_decode($request->getContent(), true) ?? [])['password'] ?? '');
        if (mb_strlen($password) < 8) {
            return $this->json(['error' => 'La contraseña debe tener al menos 8 caracteres.'], Response::HTTP_BAD_REQUEST);
        }

        $this->connection->executeStatement(
            'UPDATE USUARIO SET password_hash = :h, fecha_modificacion = SYSTIMESTAMP WHERE id_usuario = :id',
            ['h' => password_hash($password, PASSWORD_BCRYPT, ['cost' => 12]), 'id' => $id]
        );
        $this->auditar('UPDATE', $id, "Contraseña asignada por el administrador: {$email}");

        return $this->json(['success' => true]);
    }

    private function validar(string $nombre, string $email, string $rol): ?string
    {
        if ($nombre === '' || mb_strlen($nombre) > 200) {
            return 'Escribe el nombre completo.';
        }
        if (!filter_var($email, FILTER_VALIDATE_EMAIL) || mb_strlen($email) > 200) {
            return 'El correo no es válido.';
        }
        if (!in_array($rol, self::ROLES, true)) {
            return 'Rol no válido.';
        }
        return null;
    }

    private function esUno(int $id): bool
    {
        $yo = $this->getUser();
        return $yo instanceof User && $yo->getId() === $id;
    }

    private function auditar(string $op, int $id, string $descripcion, array $antes = [], array $despues = []): void
    {
        try {
            $this->auditoria->registrar(tabla: 'USUARIO', operacion: $op, idRegistro: $id, descripcion: $descripcion, datosAnt: $antes, datosNuevos: $despues);
        } catch (\Throwable) {
            // La auditoría nunca debe impedir la operación
        }
    }
}
