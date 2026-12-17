import { useState } from "react";
import {
  formatDeliveryModeLabel,
  type FallbackTrace,
} from "../api/opsClient.ts";

export interface PlaybackTracesPanelProps {
  traces: FallbackTrace[];
}

export function PlaybackTracesPanel({ traces }: PlaybackTracesPanelProps) {
  const [expandedId, setExpandedId] = useState<string | null>(
    traces[0]?.traceId ?? null,
  );

  return (
    <section className="panel" aria-label="Playback fallback traces">
      <div className="section-heading">
        <div>
          <h2>Playback Negotiation Traces</h2>
          <p className="muted">
            Expandable <code>FallbackTrace</code> decision steps recorded during
            release ranking and delivery mode negotiation.
          </p>
        </div>
        <span className="pill pill-neutral">{traces.length} traces</span>
      </div>

      {traces.length === 0 ? (
        <p className="muted">No playback traces recorded in the ring buffer.</p>
      ) : (
        <div className="trace-list">
          {traces.map((trace) => {
            const expanded = expandedId === trace.traceId;
            return (
              <article key={trace.traceId} className="trace-card">
                <button
                  type="button"
                  className="trace-toggle"
                  aria-expanded={expanded}
                  onClick={() =>
                    setExpandedId(expanded ? null : trace.traceId)
                  }
                >
                  <div className="trace-toggle-left">
                    <span className="pill pill-info">
                      {formatDeliveryModeLabel(trace.selectedMode)}
                    </span>
                    <code className="trace-id">{trace.traceId}</code>
                    <span className="muted">
                      source:{" "}
                      <code>{trace.selectedSourcePluginId || "none"}</code>
                    </span>
                    {trace.transformWorkerPluginId && (
                      <span className="muted">
                        worker: <code>{trace.transformWorkerPluginId}</code>
                      </span>
                    )}
                  </div>
                  <div className="trace-toggle-right muted">
                    <span>{trace.decisions.length} steps</span>
                    <span>
                      {trace.evaluatedAt
                        ? new Date(trace.evaluatedAt).toLocaleTimeString()
                        : ""}
                    </span>
                    <span>{expanded ? "▲" : "▼"}</span>
                  </div>
                </button>

                {expanded && (
                  <div className="trace-body">
                    {trace.decisions.length === 0 ? (
                      <p className="muted">No individual decision steps recorded.</p>
                    ) : (
                      <div className="table-scroll">
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Step</th>
                              <th>Candidate / Worker</th>
                              <th>Outcome</th>
                              <th>Reason</th>
                            </tr>
                          </thead>
                          <tbody>
                            {trace.decisions.map((step, idx) => (
                              <tr
                                key={`${trace.traceId}-${step.step}-${step.candidateId}-${idx}`}
                              >
                                <td>
                                  <code>{step.step}</code>
                                </td>
                                <td className="mono">{step.candidateId}</td>
                                <td>
                                  <span
                                    className={`pill ${
                                      step.outcome === "selected" ||
                                      step.outcome === "accepted"
                                        ? "pill-ok"
                                        : step.outcome === "skipped"
                                          ? "pill-warn"
                                          : "pill-danger"
                                    }`}
                                  >
                                    {step.outcome}
                                  </span>
                                </td>
                                <td>{step.reason}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
