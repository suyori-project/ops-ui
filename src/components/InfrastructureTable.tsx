import type { InfrastructureBackendStatus } from "../api/types.ts";
import { Health, Unavailable } from "./Status.tsx";

export function InfrastructureTable({
  backends,
}: {
  backends?: InfrastructureBackendStatus[];
}) {
  return (
    <section className="panel" aria-label="Infrastructure backends">
      <div className="section-heading">
        <h2>Infrastructure</h2>
        {backends && (
          <span className="muted">{backends.length} subsystems</span>
        )}
      </div>
      {!backends ? (
        <Unavailable subject="Infrastructure" />
      ) : !backends.length ? (
        <p className="empty">No infrastructure backends reported.</p>
      ) : (
        <div className="table-scroll" tabIndex={0}>
          <table>
            <thead>
              <tr>
                <th>Subsystem</th>
                <th>Backend</th>
                <th>HA</th>
                <th>Health</th>
              </tr>
            </thead>
            <tbody>
              {backends.map((backend) => (
                <tr key={backend.subsystem}>
                  <th scope="row">
                    <code>{backend.subsystem}</code>
                    <span className="sub">{backend.detail}</span>
                  </th>
                  <td data-label="Backend">
                    <code>{backend.implementation}</code>
                  </td>
                  <td data-label="HA">{backend.supportsHa ? "Yes" : "No"}</td>
                  <td data-label="Health">
                    <Health state={backend.state} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
