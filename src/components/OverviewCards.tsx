import type { SectionTab } from "../App.tsx";
import type { OpsSnapshotResult } from "../api/opsSnapshot.ts";
import { summarizeQueues } from "../diagnostics.ts";
import { InfrastructureTable } from "./InfrastructureTable.tsx";
import { MediaRelayPanel } from "./MediaRelayPanel.tsx";
import { QuotaSummary } from "./Quota.tsx";
import { Health, Icon, Timestamp, Unavailable } from "./Status.tsx";

interface OverviewProps {
  snapshot: OpsSnapshotResult;
  select: (section: SectionTab) => void;
}

export function OverviewCards({ snapshot, select }: OverviewProps) {
  const { overview, backends, plugins, trackers, traces } = snapshot;
  const totals = trackers?.length ? summarizeQueues(trackers) : null;
  const unavailable = trackers
    ? "No trackers configured"
    : "Trackers unavailable";
  return (
    <>
      <div className="heading">
        <div className="inline">
          <h1>System overview</h1>
          {overview && <Health state={overview.overallHealth} />}
        </div>
        {overview ? (
          <p>
            Core {overview.serverVersion} · Contract {overview.contractVersion}{" "}
            · {overview.haMode ? "HA enabled" : "Single node"} · Started{" "}
            <Timestamp value={overview.startedAt} />
          </p>
        ) : (
          <Unavailable subject="System overview" />
        )}
      </div>

      <section className="metrics" aria-label="Current activity">
        <article>
          <h2>
            <Icon name="plugins" /> Plugins
          </h2>
          <strong>{overview?.pluginsTotal ?? "—"}</strong>
          <p>
            {overview
              ? `${overview.pluginsDegraded} degraded · ${overview.pluginsUnhealthy} unhealthy`
              : "Unavailable"}
          </p>
        </article>
        <article>
          <h2>
            <Icon name="traces" /> Active sessions
          </h2>
          <strong>{overview?.activePlaybackSessions ?? "—"}</strong>
          <p>
            {overview
              ? `${overview.activeWatchTogetherRooms} Watch Together ${overview.activeWatchTogetherRooms === 1 ? "room" : "rooms"}`
              : "Unavailable"}
          </p>
        </article>
        <article>
          <h2>
            <Icon name="sync" /> Pending outbox
          </h2>
          <strong>{totals?.pending.toLocaleString() ?? "—"}</strong>
          <p>{totals ? "Tracker deliveries" : unavailable}</p>
        </article>
        <article>
          <h2>
            <Icon name="alert" /> Failed outbox
          </h2>
          <strong className={totals?.failed ? "danger" : undefined}>
            {totals?.failed.toLocaleString() ?? "—"}
          </strong>
          <p>{totals ? "Tracker dead letters" : unavailable}</p>
        </article>
      </section>

      <div className="overview-grid">
        <section className="panel" aria-label="Provider quotas">
          <div className="section-heading">
            <h2>Provider quotas</h2>
            <button
              type="button"
              className="link"
              onClick={() => select("plugins")}
            >
              All plugins <Icon name="arrow" />
            </button>
          </div>
          <p>Last reported buckets. A reset time does not confirm a refill.</p>
          <QuotaSummary plugins={plugins} />
        </section>
        <InfrastructureTable backends={backends} />
      </div>

      <MediaRelayPanel
        overview={overview}
        backends={backends}
        traces={traces}
        select={select}
      />

      <div className="panel spread">
        <span>
          Open sync conflicts{" "}
          <strong>{overview?.openSyncConflicts ?? "—"}</strong>
        </span>
        <button type="button" className="link" onClick={() => select("sync")}>
          Inspect queues <Icon name="arrow" />
        </button>
      </div>
    </>
  );
}
