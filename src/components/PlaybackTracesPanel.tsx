import { useState } from "react";
import {
  DIAGNOSTIC_WINDOW,
  formatDeliveryModeLabel,
  type FallbackTrace,
} from "../api/opsClient.ts";
import { filterOptions, filterTraces, NO_FILTERS } from "../diagnostics.ts";
import { Icon, Timestamp, Unavailable } from "./Status.tsx";

function Trace({ trace }: { trace: FallbackTrace }) {
  const { traceId, evaluatedAt, selectedMode, decisions } = trace;
  return (
    <details className="panel trace">
      <summary>
        <span className="pill">{formatDeliveryModeLabel(selectedMode)}</span>
        <code>{traceId}</code>
        <span className="muted">
          {decisions.length} {decisions.length === 1 ? "step" : "steps"}
        </span>
        <span className="muted">
          <Timestamp value={evaluatedAt} />
        </span>
      </summary>
      <div className="inline trace-route">
        Source <code>{trace.selectedSourcePluginId || "Not reported"}</code>
        {trace.transformWorkerPluginId && (
          <>
            {" "}
            Worker <code>{trace.transformWorkerPluginId}</code>
          </>
        )}
      </div>
      {decisions.length === 0 ? (
        <p className="empty">No decision steps reported.</p>
      ) : (
        <ol className="decisions">
          {decisions.map(({ step, candidateId, outcome, reason }, i) => (
            <li key={i}>
              <div className="inline">
                <strong>{step || "Unnamed step"}</strong>
                <span className="pill" data-outcome={outcome}>
                  {outcome || "Unknown"}
                </span>
                <code>{candidateId}</code>
              </div>
              {reason && <p>{reason}</p>}
            </li>
          ))}
        </ol>
      )}
    </details>
  );
}

export function PlaybackTracesPanel({ traces }: { traces?: FallbackTrace[] }) {
  const [filters, setFilters] = useState(NO_FILTERS);
  if (!traces) return <Unavailable subject="Playback traces" />;
  const { modes, outcomes } = filterOptions(traces);
  const matches = filterTraces(traces, filters);
  const { traceId, mode, outcome } = filters;
  return (
    <>
      <div className="heading">
        <h1>Playback traces</h1>
        <p>
          Search the latest {DIAGNOSTIC_WINDOW} traces. An outcome matches any
          decision within a trace.
        </p>
      </div>
      <div
        className="panel filters"
        role="search"
        aria-label="Filter playback traces"
      >
        <label>
          Trace ID
          <span className="search-field">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Full or partial ID"
              value={traceId}
              onChange={(e) =>
                setFilters({ ...filters, traceId: e.target.value })
              }
            />
          </span>
        </label>
        <label>
          Delivery mode
          <select
            value={mode}
            onChange={(e) => setFilters({ ...filters, mode: e.target.value })}
          >
            <option value="">All modes</option>
            {modes.map((value) => (
              <option key={value} value={value}>
                {formatDeliveryModeLabel(value)}
              </option>
            ))}
            {mode && !modes.some((value) => value === mode) && (
              <option value={mode}>{mode} (outside window)</option>
            )}
          </select>
        </label>
        <label>
          Outcome
          <select
            value={outcome}
            onChange={(e) =>
              setFilters({ ...filters, outcome: e.target.value })
            }
          >
            <option value="">All outcomes</option>
            {outcomes.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
            {outcome && !outcomes.includes(outcome) && (
              <option value={outcome}>{outcome} (outside window)</option>
            )}
          </select>
        </label>
        <button
          type="button"
          className="btn"
          disabled={!traceId && !mode && !outcome}
          onClick={() => setFilters(NO_FILTERS)}
        >
          Clear filters
        </button>
      </div>
      <div className="trace-list">
        <span role="status">
          {matches.length} of {traces.length} traces
        </span>
        {matches.map((trace) => (
          <Trace key={trace.traceId} trace={trace} />
        ))}
        {!matches.length && (
          <p className="empty">
            {traces.length
              ? "No matching traces. Change the filters or clear them to see the full window."
              : "No playback traces reported."}
          </p>
        )}
      </div>
    </>
  );
}
