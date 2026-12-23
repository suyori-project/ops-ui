import {
  DIAGNOSTIC_WINDOW,
  type SyncConflict,
  type SyncQueueSummary,
} from "../api/types.ts";
import { summarizeQueues } from "../diagnostics.ts";
import { Timestamp, Unavailable } from "./Status.tsx";

interface SyncProps {
  trackers?: SyncQueueSummary[];
  conflicts?: SyncConflict[];
}

function TrackerQueues({ trackers }: Pick<SyncProps, "trackers">) {
  if (!trackers) return <Unavailable subject="Tracker outbox" />;
  if (!trackers.length) return <p className="empty">No trackers configured.</p>;
  const { pending, failed } = summarizeQueues(trackers);
  return (
    <section className="panel" aria-label="Tracker outbox">
      <div className="section-heading">
        <h2>Tracker outbox</h2>
        <div className="inline">
          <span className="pill">{pending.toLocaleString()} pending</span>
          <span className={`pill ${failed ? "danger" : ""}`}>
            {failed.toLocaleString()} failed
          </span>
        </div>
      </div>
      <p>
        Pending includes items in delivery. Failed items have reached the
        dead-letter queue.
      </p>
      <div className="table-scroll" tabIndex={0}>
        <table>
          <thead>
            <tr>
              <th>Tracker</th>
              <th>Pending</th>
              <th>Failed</th>
              <th>Open conflicts</th>
              <th>Last successful sync</th>
            </tr>
          </thead>
          <tbody>
            {trackers.map((t) => (
              <tr key={t.pluginId}>
                <th scope="row">
                  <code>{t.pluginId}</code>
                </th>
                <td data-label="Pending">
                  {t.pendingOutboxItems.toLocaleString()}
                </td>
                <td
                  data-label="Failed"
                  className={t.failedOutboxItems ? "danger" : ""}
                >
                  {t.failedOutboxItems.toLocaleString()}
                </td>
                <td data-label="Open conflicts">
                  {t.openConflicts.toLocaleString()}
                </td>
                <td data-label="Last successful sync">
                  <Timestamp value={t.lastSuccessfulSyncAt} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function SyncConflictsPanel({ trackers, conflicts }: SyncProps) {
  return (
    <>
      <div className="heading">
        <h1>Sync &amp; conflicts</h1>
        <p>Outbox totals cover configured library trackers only.</p>
      </div>
      <TrackerQueues trackers={trackers} />
      <section className="panel" aria-label="Open sync conflicts">
        <div className="section-heading">
          <h2>Open sync conflicts</h2>
          <span className="muted">Up to {DIAGNOSTIC_WINDOW} records</span>
        </div>
        <p>Personal values stay in the profile owner’s inbox.</p>
        {!conflicts ? (
          <Unavailable subject="Open conflicts" />
        ) : !conflicts.length ? (
          <p className="empty">No open conflicts reported.</p>
        ) : (
          <div className="table-scroll" tabIndex={0}>
            <table>
              <thead>
                <tr>
                  <th>Tracker</th>
                  <th>Field</th>
                  <th>Detected</th>
                </tr>
              </thead>
              <tbody>
                {conflicts.map((conflict) => (
                  <tr key={conflict.conflictId}>
                    <th scope="row">
                      {conflict.pluginDisplayName ? (
                        <>
                          <strong>{conflict.pluginDisplayName}</strong>
                          <code className="sub">{conflict.pluginId}</code>
                        </>
                      ) : (
                        <code>{conflict.pluginId}</code>
                      )}
                      <details>
                        <summary>Identifiers</summary>
                        <div>
                          Conflict <code>{conflict.conflictId}</code>
                        </div>
                        <div>
                          Profile <code>{conflict.profileId}</code>
                        </div>
                        <div>
                          Media{" "}
                          <code>
                            {conflict.media?.canonicalId || "Not reported"}
                          </code>
                        </div>
                      </details>
                    </th>
                    <td data-label="Field">
                      <code>{conflict.fieldName}</code>
                    </td>
                    <td data-label="Detected" className="timestamp">
                      <Timestamp value={conflict.detectedAt} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
