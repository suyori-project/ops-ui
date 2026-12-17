import {
  formatHealthLabel,
  type HealthState,
  type SystemOverview,
} from "../api/opsClient.ts";

export interface OverviewCardsProps {
  overview: SystemOverview | null;
}

function healthClass(state?: HealthState): string {
  switch (state) {
    case "HEALTH_STATE_HEALTHY":
      return "pill-ok";
    case "HEALTH_STATE_DEGRADED":
      return "pill-warn";
    case "HEALTH_STATE_UNHEALTHY":
      return "pill-danger";
    default:
      return "pill-neutral";
  }
}

export function OverviewCards({ overview }: OverviewCardsProps) {
  if (!overview) {
    return (
      <div className="panel muted">
        Waiting for <code>OpsService.GetSystemOverview</code> snapshot...
      </div>
    );
  }

  return (
    <section className="cards-grid" aria-label="System overview">
      <article className="stat-card">
        <div className="stat-label">Overall Health</div>
        <div className="stat-value">
          <span className={`pill ${healthClass(overview.overallHealth)}`}>
            {formatHealthLabel(overview.overallHealth)}
          </span>
        </div>
        <div className="muted">
          HA Mode: <strong>{overview.haMode ? "Enabled" : "Single-Node"}</strong>
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Server & Contract</div>
        <div className="stat-value mono">{overview.serverVersion}</div>
        <div className="muted">
          Contract <code>{overview.contractVersion}</code>
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Plugins</div>
        <div className="stat-value">{overview.pluginsTotal}</div>
        <div className="muted">
          Degraded: {overview.pluginsDegraded} · Unhealthy:{" "}
          {overview.pluginsUnhealthy}
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Active Sessions</div>
        <div className="stat-value">{overview.activePlaybackSessions}</div>
        <div className="muted">
          Watch Together rooms: {overview.activeWatchTogetherRooms}
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-label">Open Sync Conflicts</div>
        <div className="stat-value">{overview.openSyncConflicts}</div>
        <div className="muted">
          {overview.startedAt
            ? `Started ${new Date(overview.startedAt).toLocaleString()}`
            : "Read-only diagnostics"}
        </div>
      </article>
    </section>
  );
}
