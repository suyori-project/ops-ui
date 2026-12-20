import { useEffect, useState } from "react";
import { SuyoriOpsClient } from "./api/opsClient.ts";
import { fetchOpsSnapshot, type OpsSnapshotResult } from "./api/opsSnapshot.ts";
import { EffectiveConfigViewer } from "./components/EffectiveConfigViewer.tsx";
import { OverviewCards } from "./components/OverviewCards.tsx";
import { PlaybackTracesPanel } from "./components/PlaybackTracesPanel.tsx";
import { PluginHealthTable } from "./components/PluginHealthTable.tsx";
import { Icon } from "./components/Status.tsx";
import { SyncConflictsPanel } from "./components/SyncConflictsPanel.tsx";

const tabs = [
  { id: "overview", label: "Overview" },
  { id: "plugins", label: "Plugin Health" },
  { id: "sync", label: "Sync & Conflicts" },
  { id: "traces", label: "Playback Traces" },
  { id: "config", label: "Effective Config" },
] as const;
export type SectionTab = (typeof tabs)[number]["id"];

const client = new SuyoriOpsClient();

function SnapshotNotice({ snapshot }: { snapshot: OpsSnapshotResult }) {
  const failed = snapshot.succeededCount === 0;
  if (!snapshot.errors.length) return null;
  return (
    <div
      className={`banner ${failed ? "danger" : "warning"}`}
      role={failed ? "alert" : "status"}
      data-testid={failed ? "ops-error-banner" : "ops-partial-warning"}
    >
      <Icon name="alert" />
      {failed ? (
        <span>
          OpsService is unavailable. Check the internal connection and refresh.
        </span>
      ) : (
        <span>
          Partial diagnostics. Unavailable panels include{" "}
          {snapshot.errors.map((e) => e.panel).join(", ")}.
        </span>
      )}
    </div>
  );
}

export function App() {
  const [section, setSection] = useState<SectionTab>("overview");
  const [generation, setGeneration] = useState(0);
  const [result, setResult] = useState<{
    generation: number;
    snapshot: OpsSnapshotResult;
    updated: string;
  }>();
  const loading = generation !== result?.generation;
  const snapshot = result?.snapshot;

  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 12_000);
    let active = true;
    void fetchOpsSnapshot(client, controller.signal).then((next) => {
      window.clearTimeout(timeout);
      // Replace the entire snapshot. Failed panels must lose previous values.
      if (active)
        setResult({
          generation,
          snapshot: next,
          updated: new Date().toLocaleTimeString("en-GB", {
            timeZone: "UTC",
            timeZoneName: "short",
          }),
        });
    });
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [generation]);

  function select(id: SectionTab) {
    setSection(id);
    document.getElementById(`tab-${id}`)?.focus();
  }

  return (
    <>
      <header>
        <div className="frame toolbar">
          <div className="brand">
            <svg
              width="30"
              height="30"
              fill="none"
              viewBox="0 0 30 30"
              aria-hidden="true"
            >
              <rect width="30" height="30" rx="8" fill="currentColor" />
              <path
                d="M22 8H11a3.5 3.5 0 0 0 0 7h8a3.5 3.5 0 0 1 0 7H8"
                stroke="#071c22"
                strokeWidth="3"
                strokeLinecap="round"
              />
            </svg>
            Suyori Ops
          </div>
          <span className="readonly">
            <Icon name="lock" /> Read only
          </span>
          <div className="actions">
            {snapshot && snapshot.succeededCount > 0 && (
              <span>Updated {result.updated}</span>
            )}
            <button
              type="button"
              className="btn"
              disabled={loading}
              onClick={() => setGeneration(generation + 1)}
            >
              <Icon name="refresh" /> {loading ? "Refreshing" : "Refresh"}
            </button>
          </div>
        </div>
        <nav className="frame tabs" role="tablist" aria-label="Diagnostics">
          {tabs.map(({ id, label }, index) => (
            <button
              type="button"
              key={id}
              role="tab"
              id={`tab-${id}`}
              aria-selected={section === id}
              aria-controls="diagnostics"
              tabIndex={section === id ? 0 : -1}
              onClick={() => select(id)}
              onKeyDown={(e) => {
                const next = {
                  ArrowRight: (index + 1) % tabs.length,
                  ArrowLeft: (index + tabs.length - 1) % tabs.length,
                  Home: 0,
                  End: tabs.length - 1,
                }[e.key];
                if (next !== undefined) {
                  e.preventDefault();
                  select(tabs[next]!.id);
                }
              }}
            >
              <Icon name={id} /> {label}
            </button>
          ))}
        </nav>
      </header>
      <main className="frame">
        {!snapshot && <p role="status">Loading diagnostics…</p>}
        {snapshot && <SnapshotNotice snapshot={snapshot} />}
        <div
          id="diagnostics"
          tabIndex={0}
          role="tabpanel"
          aria-labelledby={`tab-${section}`}
          aria-busy={loading}
          className="stack"
        >
          {snapshot && snapshot.succeededCount > 0 && (
            <>
              {section === "overview" && (
                <OverviewCards snapshot={snapshot} select={select} />
              )}
              {section === "plugins" && (
                <PluginHealthTable plugins={snapshot.plugins} />
              )}
              {section === "sync" && (
                <SyncConflictsPanel
                  trackers={snapshot.trackers}
                  conflicts={snapshot.conflicts}
                />
              )}
              {section === "traces" && (
                <PlaybackTracesPanel traces={snapshot.traces} />
              )}
              {section === "config" && (
                <EffectiveConfigViewer config={snapshot.effectiveConfig} />
              )}
            </>
          )}
        </div>
      </main>
    </>
  );
}
