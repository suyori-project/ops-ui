import { useCallback, useEffect, useMemo, useState } from "react";
import {
  SuyoriOpsClient,
  type EffectiveConfigSnapshot,
  type FallbackTrace,
  type InfrastructureBackendStatus,
  type PluginStatusRecord,
  type SyncConflict,
  type SyncQueueSummary,
  type SystemOverview,
} from "./api/opsClient.ts";
import { fetchOpsSnapshot, type OpsPanelError } from "./api/opsSnapshot.ts";
import { EffectiveConfigViewer } from "./components/EffectiveConfigViewer.tsx";
import { InfrastructureTable } from "./components/InfrastructureTable.tsx";
import { OverviewCards } from "./components/OverviewCards.tsx";
import { PlaybackTracesPanel } from "./components/PlaybackTracesPanel.tsx";
import { PluginHealthTable } from "./components/PluginHealthTable.tsx";
import { SyncConflictsPanel } from "./components/SyncConflictsPanel.tsx";

type SectionTab = "overview" | "plugins" | "sync" | "traces" | "config";

const TABS: ReadonlyArray<{ id: SectionTab; label: string }> = [
  { id: "overview", label: "Overview & Infrastructure" },
  { id: "plugins", label: "Plugin Health" },
  { id: "sync", label: "Sync & Conflicts" },
  { id: "traces", label: "Playback Traces" },
  { id: "config", label: "Effective Config" },
];

export function App() {
  const [opsBaseUrl, setOpsBaseUrl] = useState(
    () => localStorage.getItem("suyori_ops_api_url") ?? "",
  );
  const [activeTab, setActiveTab] = useState<SectionTab>("overview");
  const [loading, setLoading] = useState(false);
  const [panelErrors, setPanelErrors] = useState<OpsPanelError[]>([]);
  const [allFailed, setAllFailed] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState<string | null>(null);

  const [overview, setOverview] = useState<SystemOverview | null>(null);
  const [backends, setBackends] = useState<InfrastructureBackendStatus[]>([]);
  const [plugins, setPlugins] = useState<PluginStatusRecord[]>([]);
  const [trackers, setTrackers] = useState<SyncQueueSummary[]>([]);
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [traces, setTraces] = useState<FallbackTrace[]>([]);
  const [effectiveConfig, setEffectiveConfig] =
    useState<EffectiveConfigSnapshot | null>(null);

  const client = useMemo(
    () => new SuyoriOpsClient({ baseUrl: opsBaseUrl }),
    [opsBaseUrl],
  );

  const refreshAll = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const snapshot = await fetchOpsSnapshot(client, signal);
        if (signal?.aborted) return;

        if (snapshot.overview !== undefined) {
          setOverview(snapshot.overview);
        }
        if (snapshot.backends !== undefined) {
          setBackends(snapshot.backends);
        }
        if (snapshot.plugins !== undefined) {
          setPlugins(snapshot.plugins);
        }
        if (snapshot.trackers !== undefined) {
          setTrackers(snapshot.trackers);
        }
        if (snapshot.conflicts !== undefined) {
          setConflicts(snapshot.conflicts);
        }
        if (snapshot.traces !== undefined) {
          setTraces(snapshot.traces);
        }
        if (snapshot.effectiveConfig !== undefined) {
          setEffectiveConfig(snapshot.effectiveConfig);
        }

        setPanelErrors(snapshot.errors);
        setAllFailed(snapshot.succeededCount === 0);
        if (snapshot.succeededCount > 0) {
          setLastRefreshed(new Date().toLocaleTimeString());
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [client],
  );

  useEffect(() => {
    const controller = new AbortController();
    void refreshAll(controller.signal);
    return () => controller.abort();
  }, [refreshAll]);

  return (
    <div className="ops-frame">
      <header className="ops-header">
        <div className="header-left">
          <span className="brand-mark">Suyori Ops</span>
          <span className="pill pill-readonly">Read-Only Diagnostics</span>
          {lastRefreshed && (
            <span className="muted">Updated {lastRefreshed}</span>
          )}
        </div>

        <div className="header-right">
          <label className="endpoint-input">
            <span className="muted">OpsService URL</span>
            <input
              type="url"
              value={opsBaseUrl}
              onChange={(e) => {
                setOpsBaseUrl(e.target.value);
                localStorage.setItem("suyori_ops_api_url", e.target.value);
              }}
              placeholder="http://127.0.0.1:9090 (empty = same origin)"
            />
          </label>
          <button
            type="button"
            className="btn btn-secondary"
            disabled={loading}
            onClick={() => void refreshAll()}
          >
            {loading ? "Refreshing..." : "Refresh"}
          </button>
        </div>
      </header>

      <nav className="tab-strip" role="tablist" aria-label="Diagnostics sections">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            className={`tab-btn ${activeTab === tab.id ? "active" : ""}`}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <main className="ops-main">
        {panelErrors.length > 0 && (
          <div
            className={`banner ${allFailed ? "banner-danger" : "banner-warn"}`}
            role={allFailed ? "alert" : "status"}
            data-testid={
              allFailed ? "ops-error-banner" : "ops-partial-warning"
            }
          >
            <strong>
              {allFailed
                ? "Unable to reach isolated OpsService endpoint:"
                : `Partial diagnostics available (${panelErrors.length} RPC${panelErrors.length === 1 ? "" : "s"} unavailable):`}
            </strong>
            <ul className="compact-list">
              {panelErrors.map((err) => (
                <li key={err.method}>
                  <code>{err.method}</code> ({err.panel}): {err.message}
                </li>
              ))}
            </ul>
          </div>
        )}

        {activeTab === "overview" && (
          <div className="stack">
            <OverviewCards overview={overview} />
            <InfrastructureTable backends={backends} />
          </div>
        )}

        {activeTab === "plugins" && <PluginHealthTable plugins={plugins} />}

        {activeTab === "sync" && (
          <SyncConflictsPanel trackers={trackers} conflicts={conflicts} />
        )}

        {activeTab === "traces" && <PlaybackTracesPanel traces={traces} />}

        {activeTab === "config" && (
          <EffectiveConfigViewer config={effectiveConfig} />
        )}
      </main>
    </div>
  );
}
