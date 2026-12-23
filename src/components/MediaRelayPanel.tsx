import type { SectionTab } from "../App.tsx";
import type {
  FallbackTrace,
  InfrastructureBackendStatus,
  SystemOverview,
} from "../api/types.ts";
import {
  formatByteCount,
  formatByteRate,
  formatHitRate,
  summarizeMediaRelay,
} from "../relayDiagnostics.ts";
import { Health, Icon, Unavailable } from "./Status.tsx";

interface MediaRelayPanelProps {
  overview?: SystemOverview;
  backends?: InfrastructureBackendStatus[];
  traces?: FallbackTrace[];
  select: (section: SectionTab) => void;
}

export function MediaRelayPanel({
  overview,
  backends,
  traces,
  select,
}: MediaRelayPanelProps) {
  const relay = summarizeMediaRelay(backends, traces);
  const traceSummary =
    relay.totalTraces !== undefined && relay.directStreamTraces !== undefined
      ? `${relay.directStreamTraces} / ${relay.totalTraces}`
      : "Unavailable";

  const hasSecondaryMetrics =
    relay.cacheHitRate !== undefined ||
    relay.revocationLagMs !== undefined ||
    relay.renewals !== undefined ||
    relay.concurrencyRejections !== undefined ||
    relay.upstreamErrors !== undefined ||
    relay.replicas !== undefined;

  return (
    <section className="panel" aria-label="Media relay">
      <div className="section-heading">
        <div className="inline">
          <h2>Media relay</h2>
          {relay.status === "reported" ? (
            <Health state={relay.readiness} />
          ) : relay.status === "unreported" ? (
            <span className="pill health unknown">Not reported</span>
          ) : null}
        </div>
        <button
          type="button"
          className="link"
          onClick={() => select("traces")}
        >
          Inspect traces <Icon name="arrow" />
        </button>
      </div>

      {relay.status === "unavailable" ? (
        <Unavailable subject="Media relay" />
      ) : (
        <>
          <p>
            {relay.status === "reported"
              ? "Server-mediated stream delivery health and telemetry reported by Core."
              : "No media relay subsystem reported by Core yet."}
          </p>

          <dl className="relay-stats">
            <div>
              <dt>Active streams</dt>
              <dd>
                {relay.activeStreams !== undefined
                  ? relay.activeStreams.toLocaleString()
                  : "Not reported"}
              </dd>
            </div>
            <div>
              <dt>Throughput</dt>
              <dd>
                {relay.bytesPerSecond !== undefined
                  ? formatByteRate(relay.bytesPerSecond)
                  : "Not reported"}
              </dd>
            </div>
            <div>
              <dt>Bytes relayed</dt>
              <dd>
                {relay.bytesRelayed !== undefined
                  ? formatByteCount(relay.bytesRelayed)
                  : "Not reported"}
              </dd>
            </div>
            <div>
              <dt>Direct stream traces</dt>
              <dd>
                {traceSummary}
                {overview && (
                  <span className="sub">
                    {overview.activePlaybackSessions}{" "}
                    {overview.activePlaybackSessions === 1
                      ? "active session"
                      : "active sessions"}
                  </span>
                )}
              </dd>
            </div>
          </dl>

          {relay.status === "reported" && hasSecondaryMetrics && (
            <div className="relay-meta">
              {relay.replicas !== undefined && (
                <span>Replicas: {relay.replicas.toLocaleString()}</span>
              )}
              {relay.cacheHitRate !== undefined && (
                <span>Cache hit: {formatHitRate(relay.cacheHitRate)}</span>
              )}
              {relay.revocationLagMs !== undefined && (
                <span>
                  Revocation lag: {Math.round(relay.revocationLagMs)} ms
                </span>
              )}
              {relay.renewals !== undefined && (
                <span>Renewals: {relay.renewals.toLocaleString()}</span>
              )}
              {relay.concurrencyRejections !== undefined && (
                <span>
                  Concurrency rejections:{" "}
                  {relay.concurrencyRejections.toLocaleString()}
                </span>
              )}
              {relay.upstreamErrors !== undefined && (
                <span className={relay.upstreamErrors > 0 ? "warning" : undefined}>
                  Upstream errors: {relay.upstreamErrors.toLocaleString()}
                </span>
              )}
            </div>
          )}

          {relay.status === "reported" && (
            <div className="relay-instances">
              {relay.instances.map((instance) => (
                <div key={instance.subsystem} className="relay-instance">
                  <div className="inline">
                    <code>{instance.subsystem}</code>
                    <span className="muted">
                      {instance.implementation || "Unknown backend"} ·{" "}
                      {instance.supportsHa ? "HA" : "Single node"}
                    </span>
                  </div>
                  <div className="inline">
                    {instance.telemetry.extraDetail.length > 0 && (
                      <span className="muted">
                        {instance.telemetry.extraDetail.join(", ")}
                      </span>
                    )}
                    <Health state={instance.state} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
