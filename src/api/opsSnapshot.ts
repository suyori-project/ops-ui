import { DIAGNOSTIC_WINDOW, type SuyoriOpsClient } from "./opsClient.ts";
import type {
  EffectiveConfigSnapshot,
  FallbackTrace,
  InfrastructureBackendStatus,
  OpsMethodName,
  PluginStatusRecord,
  SyncConflict,
  SyncQueueSummary,
  SystemOverview,
} from "./types.ts";

export interface OpsPanelError {
  method: OpsMethodName;
  panel: string;
  message: string;
}

export interface OpsSnapshotResult {
  overview?: SystemOverview;
  backends?: InfrastructureBackendStatus[];
  plugins?: PluginStatusRecord[];
  trackers?: SyncQueueSummary[];
  conflicts?: SyncConflict[];
  traces?: FallbackTrace[];
  effectiveConfig?: EffectiveConfigSnapshot;
  succeededCount: number;
  totalCount: number;
  errors: OpsPanelError[];
}

function errorMessage(reason: unknown, fallback: string): string {
  return reason instanceof Error ? reason.message : fallback;
}

/**
 * Fetches all 7 strictly read-only `OpsService` panels concurrently using
 * `Promise.allSettled` so individual RPC failures degrade gracefully without
 * breaking healthy diagnostic panels.
 */
export async function fetchOpsSnapshot(
  client: SuyoriOpsClient,
  signal?: AbortSignal,
): Promise<OpsSnapshotResult> {
  const [
    ovRes,
    infraRes,
    plugRes,
    syncStatRes,
    syncConfRes,
    traceRes,
    cfgRes,
  ] = await Promise.allSettled([
    client.getSystemOverview(signal),
    client.getInfrastructureStatus(signal),
    client.listPluginStatuses(signal),
    client.listSyncStatuses(signal),
    client.listAllSyncConflicts({ pageSize: DIAGNOSTIC_WINDOW }, signal),
    client.listPlaybackTraces({ pageSize: DIAGNOSTIC_WINDOW }, signal),
    client.getEffectiveConfig(signal),
  ]);

  const errors: OpsPanelError[] = [];
  let succeededCount = 0;

  let overview: SystemOverview | undefined;
  if (ovRes.status === "fulfilled") {
    overview = ovRes.value;
    succeededCount += 1;
  } else {
    errors.push({
      method: "GetSystemOverview",
      panel: "System Overview",
      message: errorMessage(ovRes.reason, "Failed to load system overview."),
    });
  }

  let backends: InfrastructureBackendStatus[] | undefined;
  if (infraRes.status === "fulfilled") {
    backends = infraRes.value;
    succeededCount += 1;
  } else {
    errors.push({
      method: "GetInfrastructureStatus",
      panel: "Infrastructure Backends",
      message: errorMessage(
        infraRes.reason,
        "Failed to load infrastructure status.",
      ),
    });
  }

  let plugins: PluginStatusRecord[] | undefined;
  if (plugRes.status === "fulfilled") {
    plugins = plugRes.value;
    succeededCount += 1;
  } else {
    errors.push({
      method: "ListPluginStatuses",
      panel: "Plugin Health",
      message: errorMessage(plugRes.reason, "Failed to load plugin statuses."),
    });
  }

  let trackers: SyncQueueSummary[] | undefined;
  if (syncStatRes.status === "fulfilled") {
    trackers = syncStatRes.value;
    succeededCount += 1;
  } else {
    errors.push({
      method: "ListSyncStatuses",
      panel: "Sync Queues",
      message: errorMessage(syncStatRes.reason, "Failed to load sync statuses."),
    });
  }

  let conflicts: SyncConflict[] | undefined;
  if (syncConfRes.status === "fulfilled") {
    conflicts = syncConfRes.value.conflicts;
    succeededCount += 1;
  } else {
    errors.push({
      method: "ListAllSyncConflicts",
      panel: "Sync Conflicts",
      message: errorMessage(
        syncConfRes.reason,
        "Failed to load sync conflicts.",
      ),
    });
  }

  let traces: FallbackTrace[] | undefined;
  if (traceRes.status === "fulfilled") {
    traces = traceRes.value.traces;
    succeededCount += 1;
  } else {
    errors.push({
      method: "ListPlaybackTraces",
      panel: "Playback Traces",
      message: errorMessage(
        traceRes.reason,
        "Failed to load playback traces.",
      ),
    });
  }

  let effectiveConfig: EffectiveConfigSnapshot | undefined;
  if (cfgRes.status === "fulfilled") {
    effectiveConfig = cfgRes.value;
    succeededCount += 1;
  } else {
    errors.push({
      method: "GetEffectiveConfig",
      panel: "Effective Config",
      message: errorMessage(
        cfgRes.reason,
        "Failed to load effective configuration.",
      ),
    });
  }

  return {
    overview,
    backends,
    plugins,
    trackers,
    conflicts,
    traces,
    effectiveConfig,
    succeededCount,
    totalCount: 7,
    errors,
  };
}
