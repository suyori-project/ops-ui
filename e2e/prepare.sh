#!/usr/bin/env bash
set -euo pipefail

# The containing directory is private (mktemp -d). Give the unprivileged
# container users read access only to their respective mounted files.
cd "$1"
umask 077
mkdir core tls
openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
  -addext "basicConstraints=critical,CA:TRUE" -addext "keyUsage=critical,keyCertSign,cRLSign" \
  -days 2 -subj /CN=Ops-Test-CA -out core/ca.crt -keyout ca.key 2>/dev/null
openssl req -new -newkey ec -pkeyopt ec_paramgen_curve:prime256v1 -nodes \
  -subj /CN=postgres -out server.csr -keyout tls/server.key 2>/dev/null
printf 'subjectAltName=DNS:postgres\nextendedKeyUsage=serverAuth\n' > extensions
openssl x509 -req -in server.csr -days 1 -extfile extensions \
  -CA core/ca.crt -CAkey ca.key -CAcreateserial -out tls/server.crt 2>/dev/null
python3 - <<'PY'
from pathlib import Path
from secrets import token_hex

password = token_hex(32)
Path("postgres_password").write_text(password)
Path("core/postgres_dsn").write_text(
    f"postgres://suyori:{password}@postgres:5432/suyori?sslrootcert=/run/secrets/ca.crt"
)
for name in ("token_kek", "session_signing_key"):
    Path("core", name).write_text(token_hex(32))
PY
chmod 0755 core tls
chmod 0644 core/* tls/* postgres_password
