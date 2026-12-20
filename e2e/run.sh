#!/usr/bin/env bash
# No published ports or upstream network access. Core and the plugins use
# the same independently released images as the deployment test stack.
set -euo pipefail
cd "$(dirname "$0")/.."
engine=${1:-docker}
case $engine in docker|podman) ;; *) exit 2 ;; esac
core=ghcr.io/suyori-project/core@sha256:3b3874b6bc90764a5cd66e9f5e20ad6457b0fd3c0cd683e53d1e09a0c6ab03e6
runner=ghcr.io/suyori-project/plugin-runner@sha256:e4347718635842b7a0552da6c280134720deec12a303247fcd9d946d20d6d0c9
postgres=docker.io/library/postgres@sha256:84962f84a57fd2e6333de040999ad81cb6497e10bbf428579955fec06c5db325
runtime=$(mktemp -d)
stack="ops-$(openssl rand -hex 6)"
browser="localhost/$stack-browser"
ui="localhost/$stack-ui"
cleanup() {
  "$engine" rm -fv "$stack-"{provider,core,runner,ops-ui,postgres} >/dev/null 2>&1 || true
  "$engine" network rm "$stack" >/dev/null 2>&1 || true
  "$engine" image rm "$browser" "$ui" >/dev/null 2>&1 || true
  rm -rf -- "$runtime"
}
trap cleanup EXIT
trap 'exit 130' INT TERM
bash e2e/prepare.sh "$runtime"
"$engine" build -t "$ui" .
"$engine" build -t "$browser" e2e
"$engine" network create --internal "$stack" >/dev/null

launch() {
  local service=$1
  shift
  "$engine" run -d --name "$stack-$service" --network "$stack" \
    --network-alias "$service" "$@" >/dev/null
}

# Only print readiness and test results. Keep service logs private.
wait_for() {
  local service=$1
  shift
  for _ in {1..60}; do
    if "$engine" exec "$stack-$service" "$@" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  echo "$service readiness check failed" >&2
  return 1
}

launch provider --shm-size=512m "$browser"
launch postgres -e POSTGRES_USER=suyori -e POSTGRES_DB=suyori \
  -e POSTGRES_PASSWORD_FILE=/run/secrets/postgres_password \
  -v "$runtime/postgres_password:/run/secrets/postgres_password:ro" \
  -v "$runtime/tls:/etc/postgres-tls:ro" "$postgres" /bin/sh -ec '
    cp /etc/postgres-tls/server.key /tmp/server.key
    chmod 0600 /tmp/server.key
    chown postgres:postgres /tmp/server.key
    exec docker-entrypoint.sh postgres -c ssl=on \
      -c ssl_cert_file=/etc/postgres-tls/server.crt -c ssl_key_file=/tmp/server.key'
wait_for postgres pg_isready -h 127.0.0.1 -U suyori -d suyori
launch runner -v "$PWD/e2e/config:/etc/suyori:ro" \
  -e SUYORI_RUNNER_CONFIG=/etc/suyori/runner.yaml "$runner"
wait_for provider node -e 'fetch("http://runner:50051/healthz", {signal: AbortSignal.timeout(2000)}).then(r => process.exit(r.ok ? 0 : 1))'
launch core -v "$PWD/e2e/config:/etc/suyori:ro" -v "$runtime/core:/run/secrets:ro" \
  "$core" --config /etc/suyori/server.yaml
launch ops-ui "$ui"

wait_for provider node probe.mjs
"$engine" exec -i "$stack-postgres" psql -v ON_ERROR_STOP=1 -U suyori -d suyori < e2e/seed.sql
"$engine" exec "$stack-provider" ./node_modules/.bin/playwright test dashboard --workers=1 --reporter=line
"$engine" stop "$stack-core" >/dev/null
"$engine" exec "$stack-provider" ./node_modules/.bin/playwright test outage --workers=1 --reporter=line
"$engine" start "$stack-core" >/dev/null
wait_for provider node probe.mjs
"$engine" exec "$stack-provider" ./node_modules/.bin/playwright test recovery --workers=1 --reporter=line
