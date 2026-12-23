# Suyori Ops UI

Standalone, strictly read-only operator diagnostics dashboard for [Suyori](https://github.com/suyori-project), licensed under `AGPL-3.0-or-later`.

`ops-ui` connects exclusively to the isolated `suyori.ops.v1.OpsService` listener (`server.ops_listen`, port `9090` by default) over ConnectRPC JSON. It contains zero configuration forms, zero mutation controls, and zero calls to the Public Client API.

## Reading diagnostics

- **Overview** shows Core health, active playback sessions, Watch Together rooms, infrastructure backends, media relay readiness and telemetry (when reported by Core), and tracker outbox totals.
- **Plugin Health** shows manifests, circuit breakers, request and error counts, and each provider’s reported quota. A missing bucket or limit is distinct from zero remaining. After a reset time passes, the last reported amount stays visible until Core observes a new value.
- **Sync & Conflicts** separates pending tracker deliveries from failed items in the dead-letter queue. Counts cover configured library trackers. Open conflicts identify the field and affected records while keeping personal values private.
- **Playback Traces** filters the latest 50 traces locally. Combine a full or partial trace ID, delivery mode and any decision outcome. Expand a match to inspect every step, including rejected candidates.
- **Effective Config** displays the redacted YAML and its SHA-256 fingerprint.

Refresh reads Core’s current observations. If a request fails, its panel reports unavailable and the other panels remain usable.

## Development

```bash
npm ci
npm run typecheck
npm run check:agnosticism
npm test
npm run build
```

Run the local development server against an isolated `suyori-core` ops listener (`http://127.0.0.1:9090` by default):

```bash
SUYORI_OPS_TARGET=http://127.0.0.1:9090 npm run dev
```

The browser uses the same-origin proxy. In containers, set `SUYORI_OPS_UPSTREAM` (default `core:9090`) and keep port 8090 on an internal network or loopback. The proxy exposes `/healthz` and forwards the seven read-only OpsService methods. Browser-local endpoint overrides are ignored.

### Browser checks

Run `bash e2e/run.sh` with Docker or `bash e2e/run.sh podman` with Podman. The harness also uses Python 3 and OpenSSL. It builds the dashboard image and runs Playwright in a separate container against pinned Core, plugin runner and TLS PostgreSQL images on an isolated network. No ports are published. A local HTTP fixture supplies provider quota and rate-limit responses. Seeded test rows exercise tracker failures, conflicts and fallback traces across a Core restart.

## Documentation & Contracts

- Operator setup and deployment guides: [`suyori-project/docs`](https://github.com/suyori-project/docs)
- Read-only `OpsService` wire contract (`suyori.ops.v1.OpsService`): [`suyori-project/contracts`](https://github.com/suyori-project/contracts)
- Contribution guidelines: [`CONTRIBUTING.md`](https://github.com/suyori-project/.github/blob/main/CONTRIBUTING.md)
