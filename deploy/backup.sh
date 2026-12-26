#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
umask 077
out="backups/$(date -u +%Y%m%dT%H%M%SZ)"
mkdir -p backups
mkdir "$out"
compose(){ docker compose --env-file .env.docker "$@"; }
compose stop web
trap 'compose start web' EXIT
compose exec -T db pg_dump -U eprest_ops -d eprest -Fc > "$out/eprest.dump"
compose exec -T db pg_restore -l < "$out/eprest.dump" >/dev/null
compose run --no-deps -T --rm --entrypoint tar web -C /var/lib/eprest -czf - files > "$out/arquivos.tar.gz"
tar -tzf "$out/arquivos.tar.gz" >/dev/null
(cd "$out" && sha256sum eprest.dump arquivos.tar.gz > SHA256SUMS)
echo "Backup concluído em $out. Proteja a chave separadamente."
