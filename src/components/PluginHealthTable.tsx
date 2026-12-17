import {
  formatCircuitBreakerLabel,
  formatErrorRate,
  formatHealthLabel,
  type CircuitBreakerState,
  type HealthState,
  type PluginStatusRecord,
} from "../api/opsClient.ts";

export interface PluginHealthTableProps {
  plugins: PluginStatusRecord[];
}

function healthPill(state: HealthState): string {
  if (state === "HEALTH_STATE_HEALTHY") return "pill-ok";
  if (state === "HEALTH_STATE_DEGRADED") return "pill-warn";
  if (state === "HEALTH_STATE_UNHEALTHY") return "pill-danger";
  return "pill-neutral";
}

function breakerPill(state: CircuitBreakerState): string {
  if (state === "CIRCUIT_BREAKER_STATE_CLOSED") return "pill-ok";
  if (state === "CIRCUIT_BREAKER_STATE_HALF_OPEN") return "pill-warn";
  if (state === "CIRCUIT_BREAKER_STATE_OPEN") return "pill-danger";
  return "pill-neutral";
}

export function PluginHealthTable({ plugins }: PluginHealthTableProps) {
  return (
    <section className="panel" aria-label="Plugin health">
      <div className="section-heading">
        <div>
          <h2>Out-of-Process Plugin Health</h2>
          <p className="muted">
            Manifest metadata, circuit breaker states, rate-limit buckets, and
            RPC error counters.
          </p>
        </div>
        <span className="pill pill-neutral">{plugins.length} plugins</span>
      </div>

      {plugins.length === 0 ? (
        <p className="muted">No plugins reported by OpsService.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Plugin</th>
                <th>Manifest</th>
                <th>Health</th>
                <th>Circuit Breaker</th>
                <th>Rate Limits</th>
                <th>Requests / Errors</th>
                <th>Last Error</th>
              </tr>
            </thead>
            <tbody>
              {plugins.map((plugin, idx) => {
                const id = plugin.manifest?.id || plugin.endpoint || `plugin-${idx}`;
                return (
                  <tr key={id}>
                    <td>
                      <strong>{plugin.manifest?.name || id}</strong>
                      <div className="muted mono">{id}</div>
                      <div className="muted mono">{plugin.endpoint}</div>
                    </td>
                    <td>
                      {plugin.manifest ? (
                        <div className="manifest-cell">
                          <span className="mono">
                            v{plugin.manifest.version || "?"} (
                            {plugin.manifest.contractVersion})
                          </span>
                          {plugin.manifest.licenseSpdx && (
                            <span className="pill pill-neutral">
                              {plugin.manifest.licenseSpdx}
                            </span>
                          )}
                          {plugin.manifest.categories.length > 0 && (
                            <div className="muted">
                              {plugin.manifest.categories
                                .map((c) => c.replace("PLUGIN_CATEGORY_", ""))
                                .join(", ")}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="muted">Unavailable</span>
                      )}
                    </td>
                    <td>
                      <span className={`pill ${healthPill(plugin.health)}`}>
                        {formatHealthLabel(plugin.health)}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`pill ${breakerPill(plugin.circuitBreaker)}`}
                      >
                        {formatCircuitBreakerLabel(plugin.circuitBreaker)}
                      </span>
                    </td>
                    <td>
                      {plugin.rateLimits.length === 0 ? (
                        <span className="muted">—</span>
                      ) : (
                        <ul className="compact-list">
                          {plugin.rateLimits.map((bucket) => (
                            <li key={bucket.bucketName} className="mono">
                              {bucket.bucketName}: {bucket.remaining}/
                              {bucket.limit}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className="mono">
                      <div>
                        {plugin.totalRequests} req / {plugin.totalErrors} err
                      </div>
                      <div className="muted">
                        {formatErrorRate(
                          plugin.totalRequests,
                          plugin.totalErrors,
                        )}{" "}
                        error rate
                      </div>
                    </td>
                    <td>
                      {plugin.lastError ? (
                        <span className="error-text mono">
                          {plugin.lastError}
                        </span>
                      ) : (
                        <span className="muted">None</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
