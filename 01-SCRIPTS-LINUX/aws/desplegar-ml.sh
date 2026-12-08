#!/usr/bin/env bash
# Sube el código Python del servicio de ML (sin venv ni modelo entrenado), instala
# las dependencias si cambiaron y lo reinicia.
set -euo pipefail
source "$(dirname "$0")/_comun.sh"
rsync -az -e "ssh ${SSH_OPC[*]}" --exclude venv --exclude __pycache__ --exclude modelo_guardado --exclude .env \
  "$RAIZ/ml-service/" "$HOST:$ML/"
remoto "cd $ML && venv/bin/pip install -q -r requirements.txt \
  && sudo systemctl restart caprino-ml && sleep 4 && systemctl is-active caprino-ml && curl -s localhost:8001/ml/ia-health"
echo
echo "Si cambió scikit-learn, reentrena el modelo desde Genealogía (o POST /api/genealogia/modelo/entrenar)."
