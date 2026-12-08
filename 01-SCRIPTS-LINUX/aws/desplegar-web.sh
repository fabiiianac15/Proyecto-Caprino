#!/usr/bin/env bash
# Compila frontend-web (la API queda en la misma dirección: /api) y lo sube al servidor.
set -euo pipefail
source "$(dirname "$0")/_comun.sh"
cd "$RAIZ/frontend-web"
VITE_API_URL=/api npx vite build
remoto "cp -a $WEB ~/respaldo-web-$(date +%Y%m%d-%H%M)"
rsync -az --delete -e "ssh ${SSH_OPC[*]}" dist/ "$HOST:$WEB/"
curl -s -o /dev/null -w "Web: HTTP %{http_code}\n" "https://capriva.duckdns.org/"
