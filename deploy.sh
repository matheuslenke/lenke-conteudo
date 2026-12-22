#!/usr/bin/env bash
# Reconstrói a imagem e dispara o deploy do compose "conteudo" (projeto Conteúdo Lenke) no Dokploy.
set -euo pipefail
cd "$(dirname "$0")"
set -a; source /home/dev/.env; set +a
docker build -q --build-arg APP_COMMIT="$(git rev-parse --short HEAD)" -t lenke-conteudo:latest . >/dev/null
curl -fsS -o /dev/null -X POST -H "x-api-key: $DOKPLOY_TOKEN" -H 'content-type: application/json' \
  https://deploy.prontera.tech/api/compose.deploy -d '{"composeId":"rPOpxlNub0DE_3iXQ-Qq-"}'
echo "deploy disparado → https://conteudo.prontera.tech"
