import {
  formatHealthLabel,
  type InfrastructureBackendStatus,
} from "../api/opsClient.ts";

export interface InfrastructureTableProps {
  backends: InfrastructureBackendStatus[];
}

export function InfrastructureTable({ backends }: InfrastructureTableProps) {
  return (
    <section className="panel" aria-label="Infrastructure backends">
      <div className="section-heading">
        <div>
          <h2>Modular Infrastructure Backends</h2>
          <p className="muted">
            Six pluggable runtime subsystems verified against startup HA
            capability invariants.
          </p>
        </div>
        <span className="pill pill-neutral">{backends.length} subsystems</span>
      </div>

      {backends.length === 0 ? (
        <p className="muted">No infrastructure backend status returned.</p>
      ) : (
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>Subsystem</th>
                <th>Implementation</th>
                <th>HA Capable</th>
                <th>Health</th>
                <th>Durability &amp; Ordering Detail</th>
              </tr>
            </thead>
            <tbody>
              {backends.map((backend) => (
                <tr key={backend.subsystem}>
                  <td>
                    <code>{backend.subsystem}</code>
                  </td>
                  <td>
                    <code>{backend.implementation}</code>
                  </td>
                  <td>
                    <span
                      className={`pill ${backend.supportsHa ? "pill-ok" : "pill-warn"}`}
                    >
                      {backend.supportsHa ? "HA Ready" : "Single-Node Only"}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`pill ${
                        backend.state === "HEALTH_STATE_HEALTHY"
                          ? "pill-ok"
                          : backend.state === "HEALTH_STATE_DEGRADED"
                            ? "pill-warn"
                            : "pill-danger"
                      }`}
                    >
                      {formatHealthLabel(backend.state)}
                    </span>
                  </td>
                  <td className="mono">{backend.detail || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
