# Repository Instructions (`ops-ui`)

## Scope
Standalone, strictly read-only operator diagnostics dashboard (`AGPL-3.0-or-later`) built with React 19, TypeScript, Vite, and Vitest. Talks exclusively to the isolated `suyori.ops.v1.OpsService` listener.

## Architectural Rules
- Keep `ops-ui` 100% read-only: never add mutation buttons, write actions, conflict resolution forms, or configuration editors. Suyori configuration is managed declaratively via YAML files or the Kubernetes operator.
- Never call `suyori.api.v1.*` Public API services from `ops-ui`; restrict all RPC traffic strictly to the seven read-only methods on `suyori.ops.v1.OpsService`.
- Bind `ops-ui` on an internal/loopback network boundary (`127.0.0.1:8090` or restricted Kubernetes NetworkPolicy) separate from the public client listener.
- Remain strictly protocol-generic; never reference private repositories, unofficial scrapers, or commercial debrid providers.

## Workflow
- Run `npm run typecheck`, `npm test`, and `npm run build` before committing, keep `package-lock.json` updated, and sign commits (`git commit -S`).
