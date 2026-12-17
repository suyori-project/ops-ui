import type { EffectiveConfigSnapshot } from "../api/opsClient.ts";

export interface EffectiveConfigViewerProps {
  config: EffectiveConfigSnapshot | null;
}

/**
 * Read-only viewer for the active secret-redacted declarative YAML configuration.
 * Intentionally omits any form inputs or editing controls.
 */
export function EffectiveConfigViewer({ config }: EffectiveConfigViewerProps) {
  if (!config) {
    return (
      <section className="panel" aria-label="Effective configuration">
        <h2>Effective Configuration (Redacted)</h2>
        <p className="muted">
          No active configuration snapshot loaded from{" "}
          <code>OpsService.GetEffectiveConfig</code>.
        </p>
      </section>
    );
  }

  return (
    <section className="panel" aria-label="Effective configuration">
      <div className="section-heading">
        <div>
          <h2>Effective Declarative Configuration (Read-Only)</h2>
          <p className="muted">
            All secret file references are redacted server-side before leaving{" "}
            <code>suyori-core</code>. Edit declarative YAML files or Kubernetes
            manifests to apply changes.
          </p>
        </div>
        <div className="badge-group">
          <span className="pill pill-neutral">{config.schemaVersion}</span>
          {config.configSha256 && (
            <span
              className="pill pill-info mono"
              title={config.configSha256}
            >
              SHA-256: {config.configSha256.slice(0, 16)}…
            </span>
          )}
        </div>
      </div>

      {config.loadedAt && (
        <div className="muted">
          Loaded at: {new Date(config.loadedAt).toLocaleString()}
        </div>
      )}

      <pre className="yaml-viewer" aria-label="Redacted YAML configuration">
        <code>{config.redactedYaml || "# Empty configuration"}</code>
      </pre>
    </section>
  );
}
