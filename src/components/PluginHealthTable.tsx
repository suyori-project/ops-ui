import {
  formatCircuitBreakerLabel,
  formatErrorRate,
  type PluginStatusRecord,
} from "../api/opsClient.ts";
import { Quota } from "./Quota.tsx";
import { Health, Timestamp, Unavailable } from "./Status.tsx";

function PluginInfo({
  plugin,
  id,
}: {
  plugin: PluginStatusRecord;
  id: string;
}) {
  const { manifest } = plugin;
  const name = manifest?.name;
  return (
    <>
      <strong>{name || id}</strong>
      {name && name !== id && <code className="sub">{id}</code>}
      {manifest ? (
        <details>
          <summary>Manifest</summary>
          <div>
            Version {manifest.version || "unknown"} · {manifest.contractVersion}
          </div>
          <div>{manifest.licenseSpdx}</div>
          <div>
            {manifest.categories
              .map((c) => c.replace("PLUGIN_CATEGORY_", "").toLowerCase())
              .join(", ")}
          </div>
        </details>
      ) : (
        <span className="sub">Manifest unavailable</span>
      )}
    </>
  );
}

export function PluginHealthTable({
  plugins,
}: {
  plugins?: PluginStatusRecord[];
}) {
  return (
    <>
      <div className="heading">
        <h1>Plugin health</h1>
        <p>
          Quotas reflect the last reported buckets. Refresh reads Core’s
          observations without probing a provider.
        </p>
      </div>
      {!plugins ? (
        <Unavailable subject="Plugin health" />
      ) : !plugins.length ? (
        <p className="empty">No plugins reported.</p>
      ) : (
        <section
          className="panel table-scroll"
          aria-label="Plugin health"
          tabIndex={0}
        >
          <table className="plugins">
            <thead>
              <tr>
                <th>Plugin</th>
                <th>Health &amp; breaker</th>
                <th>RPC activity</th>
                <th>Provider quota</th>
              </tr>
            </thead>
            <tbody>
              {plugins.map((plugin, i) => {
                const id = plugin.manifest?.id || `Unknown plugin ${i + 1}`;
                const breaker = formatCircuitBreakerLabel(
                  plugin.circuitBreaker,
                );
                return (
                  <tr key={id}>
                    <th scope="row">
                      <PluginInfo plugin={plugin} id={id} />
                    </th>
                    <td data-label="Health &amp; breaker">
                      <Health state={plugin.health} />
                      <div className="sub">
                        Breaker{" "}
                        <code className={breaker === "OPEN" ? "danger" : ""}>
                          {breaker}
                        </code>
                      </div>
                      {plugin.lastError && (
                        <div className="sub warning">{plugin.lastError}</div>
                      )}
                    </td>
                    <td data-label="RPC activity">
                      <div>
                        {plugin.totalRequests.toLocaleString()}{" "}
                        {plugin.totalRequests === 1 ? "request" : "requests"}
                      </div>
                      <div>
                        {plugin.totalErrors.toLocaleString()}{" "}
                        {plugin.totalErrors === 1 ? "error" : "errors"}
                        {plugin.totalRequests > 0 &&
                          ` · ${formatErrorRate(plugin.totalRequests, plugin.totalErrors)}`}
                      </div>
                      <span className="sub">
                        Last check · <Timestamp value={plugin.lastCheckedAt} />
                      </span>
                    </td>
                    <td data-label="Provider quota">
                      {!plugin.rateLimits.length && (
                        <span className="muted">No quota reported</span>
                      )}
                      {plugin.rateLimits.map((bucket, j) => (
                        <Quota
                          key={`${j}-${bucket.bucketName}`}
                          plugin={id}
                          bucket={bucket}
                        />
                      ))}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      )}
    </>
  );
}
