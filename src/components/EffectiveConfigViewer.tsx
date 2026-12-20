import type { EffectiveConfigSnapshot } from "../api/types.ts";
import { Timestamp, Unavailable } from "./Status.tsx";

export function EffectiveConfigViewer({
  config,
}: {
  config?: EffectiveConfigSnapshot;
}) {
  if (!config) return <Unavailable subject="Effective configuration" />;
  return (
    <>
      <div className="heading">
        <h1>Effective configuration</h1>
        <p>
          Redacted by Core · {config.schemaVersion} · Loaded{" "}
          <Timestamp value={config.loadedAt} />
        </p>
      </div>
      <section className="panel" aria-label="Effective configuration">
        <div className="section-heading">
          <h2>Active YAML</h2>
          {config.configSha256 && (
            <code className="muted">SHA-256 {config.configSha256}</code>
          )}
        </div>
        {config.redactedYaml ? (
          <pre tabIndex={0} aria-label="Redacted YAML configuration">
            <code>{config.redactedYaml}</code>
          </pre>
        ) : (
          <p className="empty">No configuration reported.</p>
        )}
      </section>
    </>
  );
}
