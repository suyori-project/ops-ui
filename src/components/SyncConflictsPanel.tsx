import type { SyncConflict, SyncQueueSummary } from "../api/opsClient.ts";

export interface SyncConflictsPanelProps {
  trackers: SyncQueueSummary[];
  conflicts: SyncConflict[];
}

/**
 * Strictly read-only sync outbox status and open conflicts viewer.
 * Conflicts are resolved by profile owners via the Public Client API or CLI.
 */
export function SyncConflictsPanel({
  trackers,
  conflicts,
}: SyncConflictsPanelProps) {
  return (
    <div className="stack">
      <section className="panel" aria-label="Sync queues">
        <div className="section-heading">
          <div>
            <h2>Tracker Sync Queues</h2>
            <p className="muted">
              Durable outbox queue depth and per-tracker synchronization status.
            </p>
          </div>
          <span className="pill pill-neutral">{trackers.length} trackers</span>
        </div>

        {trackers.length === 0 ? (
          <p className="muted">No library sync trackers configured.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Plugin ID</th>
                  <th>Pending Outbox</th>
                  <th>Failed Outbox</th>
                  <th>Open Conflicts</th>
                  <th>Last Successful Sync</th>
                </tr>
              </thead>
              <tbody>
                {trackers.map((t) => (
                  <tr key={t.pluginId}>
                    <td>
                      <code>{t.pluginId}</code>
                    </td>
                    <td className="mono">{t.pendingOutboxItems}</td>
                    <td className="mono">
                      <span
                        className={
                          t.failedOutboxItems > 0 ? "error-text" : undefined
                        }
                      >
                        {t.failedOutboxItems}
                      </span>
                    </td>
                    <td className="mono">{t.openConflicts}</td>
                    <td className="muted">
                      {t.lastSuccessfulSyncAt
                        ? new Date(t.lastSuccessfulSyncAt).toLocaleString()
                        : "Never"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel" aria-label="Open sync conflicts">
        <div className="section-heading">
          <div>
            <h2>Open Sync Conflicts (Read-Only)</h2>
            <p className="muted">
              Detected local vs. remote tracker divergences across profiles.
            </p>
          </div>
          <span
            className={`pill ${conflicts.length > 0 ? "pill-warn" : "pill-ok"}`}
          >
            {conflicts.length} open
          </span>
        </div>

        {conflicts.length === 0 ? (
          <p className="muted">No open sync conflicts.</p>
        ) : (
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Conflict ID</th>
                  <th>Profile</th>
                  <th>Canonical Media</th>
                  <th>Plugin</th>
                  <th>Field</th>
                  <th>Local</th>
                  <th>Remote</th>
                  <th>Detected</th>
                </tr>
              </thead>
              <tbody>
                {conflicts.map((conflict) => (
                  <tr key={conflict.conflictId}>
                    <td className="mono">{conflict.conflictId}</td>
                    <td className="mono">{conflict.profileId}</td>
                    <td className="mono">
                      {conflict.media?.canonicalId || "—"}
                    </td>
                    <td>
                      <code>{conflict.pluginId}</code>
                    </td>
                    <td>
                      <code>{conflict.fieldName}</code>
                    </td>
                    <td className="mono">{conflict.localValue}</td>
                    <td className="mono">{conflict.remoteValue}</td>
                    <td className="muted">
                      {conflict.detectedAt
                        ? new Date(conflict.detectedAt).toLocaleString()
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
