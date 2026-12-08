# Servidor de AWS (producción)

| Dato | Valor |
|---|---|
| Dirección | `https://capriva.duckdns.org` (DuckDNS; la IP se cambia en duckdns.org) |
| IP elástica (fija) | `3.95.12.233`: por http o https redirige al dominio, salvo `/api/` y `/uploads/` por http, que siguen abiertos para la APK anterior |
| Instancia | `c7i-flex.large` (2 vCPU, 3,7 GB RAM), Ubuntu 24.04, us-east-1 |
| SSH | `ssh -i caprino-aws.pem ubuntu@3.95.12.233` |
| Web | `/var/www/frontend-nuevo` (build de `frontend-web`) |
| API | `/var/www/caprino-nuevo/backend-symfony` (PHP 8.5-FPM + nginx) |
| Fotos de las cabras | `/var/www/caprino-datos/publico` (`public/uploads` de la API es un enlace a esa carpeta) |
| Fotos de evidencia | `/var/www/caprino-datos/uploads` (`APP_UPLOADS_DIR`) |
| Copia de las fotos | Tabla `FOTO_RESPALDO` en Oracle (ver más abajo) |
| Servicio ML | systemd `caprino-ml`, `127.0.0.1:8001`, código en `/var/www/caprino-nuevo/ml-service` |
| IA generativa | systemd `ollama`, `127.0.0.1:11434`, modelo `qwen2.5:1.5b-instruct` |
| Base de datos | Oracle Autonomous (wallet en `/Caprino-Wallet`) |
| Firewall | `ufw` activo: entra solo SSH (22), HTTP (80) y HTTPS (443); la IA y Ollama solo escuchan dentro del servidor |
| Certificado | Let's Encrypt con certbot (webroot `/var/www/certbot`), se renueva solo y recarga nginx |

## Versión anterior y cómo volver a ella

El 8 de diciembre de 2026 se pasó a Symfony 8.2, PHP 8.5, React 19 y Python con scikit-learn 1.9. La versión
anterior quedó intacta y PHP 8.2-FPM sigue instalado:

- Código anterior: `/var/www/caprino` y `/var/www/frontend`.
- Volver a ella: `sudo bash /root/capriva-volver.sh` (restaura nginx y el servicio ML; tarda segundos).
- Las fotos ya no dependen de esa carpeta: las dos versiones usan `/var/www/caprino-datos/publico`. La carpeta original quedó como `public/uploads.viejo-20261208` hasta retirar la versión anterior.
- Retiro previsto de la versión anterior y de PHP 8.2: semana del 15 de diciembre de 2026, si no aparecen problemas.

En la consola del servidor el `php` por defecto sigue siendo 8.2. Para la API nueva se usa `php8.5`:

```bash
cd /var/www/caprino-nuevo/backend-symfony
sudo -u www-data TNS_ADMIN=/Caprino-Wallet php8.5 bin/console <comando> --env=prod
php8.5 /usr/local/bin/composer install --no-dev
```

PHP viene del repositorio oficial `packages.sury.org/php` (el PPA `ondrej/php` quedó obsoleto). La extensión `oci8`
de PHP 8.5 se compiló con `pecl download oci8`, `phpize8.5` y
`./configure --with-php-config=/usr/bin/php-config8.5 --with-oci8=instantclient,/opt/oracle/instantclient_21_14`.

## Scripts

Se ejecutan desde este equipo. La llave se busca en `~/Descargas/Claves/caprino-aws.pem`
(se cambia con `CAPRIVA_LLAVE=...`; el servidor con `CAPRIVA_SERVIDOR=...`). Las rutas del servidor están en
`_comun.sh`.

- `desplegar-backend.sh`: sube `src`, `config` y `composer.lock`, instala dependencias, limpia la caché y recarga PHP (con respaldo previo).
- `desplegar-web.sh`: compila `frontend-web` y lo publica.
- `desplegar-ml.sh`: sube el servicio de ML, instala dependencias y lo reinicia.
- `ejecutar-sql.sh archivo.sql`: corre un parche de `base-de-datos/esquemas` con sqlplus en UTF-8.

## Copia de seguridad de las fotos

Las fotos solo existen en el disco del servidor. Para no perderlas si la instancia se daña, se copian a Oracle
(tabla `FOTO_RESPALDO`, parche 25). Solo se suben las nuevas o cambiadas, así que repetirlo tarda segundos:

```bash
cd /var/www/caprino-nuevo/backend-symfony
R="sudo -u www-data TNS_ADMIN=/Caprino-Wallet php8.5 -d memory_limit=512M bin/console --env=prod"
$R app:respaldar-fotos                # copia las nuevas o cambiadas
$R app:restaurar-fotos --verificar    # compara el respaldo con el disco, sin escribir
$R app:restaurar-fotos                # devuelve al disco las que falten (nunca borra)
```

Las fotos borradas del disco se quedan en el respaldo; `app:respaldar-fotos --limpiar` las quita. Para un servidor
nuevo basta con instalar la API, apuntar `APP_UPLOADS_DIR` y correr `app:restaurar-fotos`.

La primera copia (529 fotos, 112 MB) se hizo el 8 de diciembre de 2026 y se comprobó restaurándola completa en
carpetas vacías. Se repite sola todos los días a las 3 a. m. (hora de Colombia) con cron (`config/cron-capriva-respaldo-fotos` →
`/etc/cron.d/capriva-respaldo-fotos`); el resultado queda en `/var/log/capriva-respaldo-fotos.log`.

## Configuración del servidor (`config/`)

Copias de lo que está instalado, para reconstruir el servidor si hace falta:

- `nginx-caprino.conf` → `/etc/nginx/sites-available/caprino` (https del dominio, http → https y redirección de la IP).
- `nginx-snippet-capriva-app.conf` y `nginx-snippet-capriva-cabeceras.conf` → `/etc/nginx/snippets/` (la app y las cabeceras de seguridad).
- `php-99-caprino.ini` → `/etc/php/8.5/fpm/conf.d/` (fotos de hasta 10 MB).
- `php-fpm-pool-env.conf` → línea `env[TNS_ADMIN]` del pool de PHP-FPM.
- En `/etc/php/8.5/fpm/php-fpm.conf`: `process_control_timeout = 20s`, para que recargar PHP al desplegar espere los guardados en curso.
- `caprino-ml.service` → `/etc/systemd/system/`.
- `caprino-ml.service.d-ollama.conf` → `/etc/systemd/system/caprino-ml.service.d/ollama.conf`.
- `caprino-ml.service.d-nuevo.conf` → `/etc/systemd/system/caprino-ml.service.d/nuevo.conf` (código de la versión nueva).
- `ollama.service.d-capriva.conf` → `/etc/systemd/system/ollama.service.d/capriva.conf`.
- `cron-capriva-respaldo-fotos` → `/etc/cron.d/capriva-respaldo-fotos` (copia diaria de las fotos).

Ollama se instaló con el instalador oficial (`curl -fsSL https://ollama.com/install.sh | sh`) y el modelo con
`ollama pull qwen2.5:1.5b-instruct`. En CPU un análisis de genealogía tarda de 2 a 3,5 minutos y se ve
mientras se escribe; por eso `MlService.php` espera hasta 420 s.

## Costos

La instancia consume créditos de AWS (≈ 62 USD/mes encendida). Si no se usa, se puede detener desde la
consola: la IP elástica se conserva y todo arranca solo al encenderla.
