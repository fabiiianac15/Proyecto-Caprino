#!/usr/bin/env bash
# Sube el backend (src, config y dependencias) al servidor, limpia la caché de Symfony y recarga PHP.
# Antes guarda una copia de src, config y composer.lock en ~/respaldo-AAAAMMDD-HHMM del servidor.
set -euo pipefail
source "$(dirname "$0")/_comun.sh"
R="respaldo-$(date +%Y%m%d-%H%M)"
remoto "mkdir -p ~/$R && cp -a $BACKEND/src $BACKEND/config $BACKEND/composer.lock ~/$R/"
rsync -az --delete -e "ssh ${SSH_OPC[*]}" --exclude reference.php --exclude schema.json \
  "$RAIZ/backend-symfony/src/" "$HOST:$BACKEND/src/"
rsync -az -e "ssh ${SSH_OPC[*]}" --exclude reference.php --exclude schema.json \
  "$RAIZ/backend-symfony/config/" "$HOST:$BACKEND/config/"
rsync -az -e "ssh ${SSH_OPC[*]}" "$RAIZ/backend-symfony/composer.json" "$RAIZ/backend-symfony/composer.lock" "$HOST:$BACKEND/"
remoto "cd $BACKEND && $PHP /usr/local/bin/composer install --no-dev --optimize-autoloader --classmap-authoritative --no-interaction --no-progress --no-scripts -q \
  && sudo rm -rf var/cache/prod \
  && sudo -u www-data env TNS_ADMIN=/Caprino-Wallet APP_ENV=prod APP_DEBUG=0 $PHP bin/console cache:clear -q \
  && sudo systemctl reload $PHP-fpm && curl -s -m 15 https://capriva.duckdns.org/api/health"
echo; echo "Backend desplegado. Respaldo en el servidor: ~/$R"
