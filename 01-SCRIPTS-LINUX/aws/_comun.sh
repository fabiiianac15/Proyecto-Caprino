#!/usr/bin/env bash
# Variables comunes de los scripts de AWS. Se pueden cambiar con variables de entorno:
#   CAPRIVA_SERVIDOR=3.95.12.233  CAPRIVA_LLAVE=~/Descargas/Claves/caprino-aws.pem
SERVIDOR="${CAPRIVA_SERVIDOR:-3.95.12.233}"
LLAVE="${CAPRIVA_LLAVE:-$HOME/Descargas/Claves/caprino-aws.pem}"
HOST="ubuntu@$SERVIDOR"
SSH_OPC=(-i "$LLAVE" -o BatchMode=yes -o ServerAliveInterval=30)
RAIZ="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# Rutas en el servidor (desde el 2026-12-08: versión con PHP 8.5 en carpetas *-nuevo).
# La versión anterior (PHP 8.2, /var/www/caprino y /var/www/frontend) queda de respaldo:
# para volver a ella, en el servidor: sudo bash /root/capriva-volver.sh
BACKEND=/var/www/caprino-nuevo/backend-symfony
WEB=/var/www/frontend-nuevo
ML=/var/www/caprino-nuevo/ml-service
PHP=php8.5
remoto() { ssh "${SSH_OPC[@]}" "$HOST" "$@"; }
