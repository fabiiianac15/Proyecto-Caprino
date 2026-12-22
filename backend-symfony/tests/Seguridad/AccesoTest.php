<?php

namespace App\Tests\Seguridad;

use App\Entity\User;
use App\Security\UserChecker;
use PHPUnit\Framework\Attributes\DataProvider;
use Symfony\Bundle\FrameworkBundle\Test\WebTestCase;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\Security\Core\Exception\CustomUserMessageAccountStatusException;

/**
 * PS-01: control de acceso (OWASP A01 y A07). No toca la base de datos: el token se
 * rechaza antes de buscar al usuario. Las rutas se leen del enrutador, así que una
 * ruta nueva queda cubierta sin escribir otra prueba.
 */
class AccesoTest extends WebTestCase
{
    private const PUBLICAS = ['/api/auth/login', '/api/health'];

    private static function b64(string $t): string
    {
        return rtrim(strtr(base64_encode($t), '+/', '-_'), '=');
    }

    private static function token(array $cabecera, array $datos, string $secreto): string
    {
        $base = self::b64(json_encode($cabecera)) . '.' . self::b64(json_encode($datos));
        return $base . '.' . ($cabecera['alg'] === 'none' ? '' : self::b64(hash_hmac('sha256', $base, $secreto, true)));
    }

    public function testNingunaRutaDeLaApiRespondeSinToken(): void
    {
        $cliente = static::createClient();
        $abiertas = [];
        $revisadas = 0;
        foreach (static::getContainer()->get('router')->getRouteCollection() as $ruta) {
            if (!str_starts_with($ruta->getPath(), '/api')) {
                continue;
            }
            // Un valor que cumpla el formato de cada parámetro; si no, el enrutador daría 404
            $url = preg_replace_callback('/\{(\w+)\}/', fn ($m) => preg_match('#^(?:' . ($ruta->getRequirement($m[1]) ?? '.+') . ')$#', '1') ? '1' : 'abc', $ruta->getPath());
            if (in_array($url, self::PUBLICAS, true)) {
                continue;
            }
            foreach ($ruta->getMethods() ?: ['GET'] as $metodo) {
                $cliente->request($metodo, $url, server: ['CONTENT_TYPE' => 'application/json'], content: '{}');
                $revisadas++;
                if ($cliente->getResponse()->getStatusCode() !== 401) {
                    $abiertas[] = "$metodo $url → " . $cliente->getResponse()->getStatusCode();
                }
            }
        }
        fwrite(STDERR, "\n[PS-01] rutas revisadas sin token: $revisadas; abiertas: " . count($abiertas) . "\n");
        self::assertGreaterThan(50, $revisadas);
        self::assertSame([], $abiertas);
    }

    public static function tokensFalsos(): iterable
    {
        $datos = ['username' => 'admin@ejemplo.com', 'roles' => ['ROLE_ADMIN'], 'iat' => time(), 'exp' => time() + 3600];
        yield 'basura' => [fn () => 'esto.no.es'];
        yield 'sin firma (alg none)' => [fn () => self::token(['alg' => 'none', 'typ' => 'JWT'], $datos, '')];
        yield 'firmado con otra clave' => [fn () => self::token(['alg' => 'HS256', 'typ' => 'JWT'], $datos, str_repeat('x', 64))];
        yield 'vencido' => [fn (string $s) => self::token(['alg' => 'HS256', 'typ' => 'JWT'], ['iat' => time() - 9000, 'exp' => time() - 5000] + $datos, $s)];
    }

    #[DataProvider('tokensFalsos')]
    public function testTokenFalsoSeRechaza(\Closure $token): void
    {
        $cliente = static::createClient();
        $cliente->request('GET', '/api/animales', server: ['HTTP_AUTHORIZATION' => 'Bearer ' . $token($_SERVER['JWT_SECRET'] ?? $_ENV['JWT_SECRET'])]);
        self::assertResponseStatusCodeSame(401);
    }

    public function testUsuariosYAuditoriaSoloParaElAdministrador(): void
    {
        static::createClient();
        $mapa = static::getContainer()->get('security.access_map');
        foreach (['/api/usuarios', '/api/usuarios/1', '/api/auditoria'] as $url) {
            self::assertSame(['ROLE_ADMIN'], $mapa->getPatterns(Request::create($url))[0]);
        }
    }

    public function testCuentaDesactivadaNoEntra(): void
    {
        $this->expectException(CustomUserMessageAccountStatusException::class);
        (new UserChecker())->checkPreAuth((new User())->setEstado('inactivo'));
    }
}
