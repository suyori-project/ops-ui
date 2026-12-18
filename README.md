# Suyori Ops UI

Standalone, strictly read-only operator diagnostics dashboard for [Suyori](https://github.com/suyori-project), licensed under `AGPL-3.0-or-later`.

`ops-ui` connects exclusively to the isolated `suyori.ops.v1.OpsService` listener (`server.ops_listen`, port `9090` by default) over ConnectRPC JSON. It contains zero configuration forms, zero mutation controls, and zero calls to the Public Client API.

## Views

- **System Overview**: Server version, contract version, HA mode status, overall health, plugin summary counts, active playback sessions, Watch Together rooms, and open sync conflicts.
- **Infrastructure Backends**: All six modular infrastructure subsystems (`event_bus`, `client_transport`, `distributed_cache`, `presence_store`, `outbox_queue`, `lease_coordinator`) with HA capability, health, and durability/ordering details.
- **Plugin Health**: Manifest metadata, health state, circuit breaker status (`CLOSED`, `HALF_OPEN`, `OPEN`), rate-limit buckets, request/error counters, and last error messages.
- **Sync & Conflicts**: Per-tracker outbox queue depth and a read-only view of open sync conflicts.
- **Playback Traces**: Expandable `FallbackTrace` decision logs explaining candidate ranking and delivery mode negotiation.
- **Effective Configuration**: Secret-redacted active YAML configuration and SHA-256 fingerprint.

## Development

```bash
npm ci
npm run typecheck
npm test
npm run build
```

Run the local development server against an isolated `suyori-core` ops listener (`http://127.0.0.1:9090` by default):

```bash
SUYORI_OPS_TARGET=http://127.0.0.1:9090 npm run dev
```

In container deployments, `nginx.conf.template` proxies `/suyori.ops.v1.OpsService/` to `SUYORI_OPS_UPSTREAM` (default `core:9090`) and exposes `/healthz`.

## Documentation & Contracts

- Operator setup and deployment guides: [`suyori-project/docs`](https://github.com/suyori-project/docs)
- Read-only `OpsService` wire contract (`suyori.ops.v1.OpsService`): [`suyori-project/contracts`](https://github.com/suyori-project/contracts)
- Contribution guidelines: [`CONTRIBUTING.md`](https://github.com/suyori-project/.github/blob/main/CONTRIBUTING.md)
