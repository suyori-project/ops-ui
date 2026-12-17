// Strictly read-only ConnectRPC JSON client for isolated `suyori.ops.v1.OpsService`.
// Contains ZERO mutation RPCs and ZERO `suyori.api.v1.*` Public API calls.

export type HealthState =
  | "HEALTH_STATE_UNSPECIFIED"
  | "HEALTH_STATE_HEALTHY"
  | "HEALTH_STATE_DEGRADED"
  | "HEALTH_STATE_UNHEALTHY";

export type CircuitBreakerState =
  | "CIRCUIT_BREAKER_STATE_UNSPECIFIED"
  | "CIRCUIT_BREAKER_STATE_CLOSED"
  | "CIRCUIT_BREAKER_STATE_HALF_OPEN"
  | "CIRCUIT_BREAKER_STATE_OPEN";

export type DeliveryMode =
  | "DELIVERY_MODE_UNSPECIFIED"
  | "DELIVERY_MODE_DIRECT_REDIRECT"
  | "DELIVERY_MODE_DIRECT_STREAM"
  | "DELIVERY_MODE_LOSSLESS_REMUX"
  | "DELIVERY_MODE_AUDIO_TRANSCODE"
  | "DELIVERY_MODE_VIDEO_TRANSCODE";

export type MediaDomain =
  | "MEDIA_DOMAIN_UNSPECIFIED"
  | "MEDIA_DOMAIN_ANIME"
  | "MEDIA_DOMAIN_SHOW"
  | "MEDIA_DOMAIN_MOVIE";

export interface PageRequest {
  pageSize?: number;
  pageToken?: string;
}

export interface PageResponse {
  nextPageToken?: string;
  totalSize?: number;
}

export interface SystemOverview {
  serverVersion: string;
  contractVersion: string;
  haMode: boolean;
  overallHealth: HealthState;
  pluginsTotal: number;
  pluginsDegraded: number;
  pluginsUnhealthy: number;
  openSyncConflicts: number;
  activePlaybackSessions: number;
  activeWatchTogetherRooms: number;
  startedAt: string;
}

export interface InfrastructureBackendStatus {
  subsystem: string;
  implementation: string;
  supportsHa: boolean;
  state: HealthState;
  detail: string;
}

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  contractVersion: string;
  licenseSpdx: string;
  categories: string[];
  supportedDomains: MediaDomain[];
  egressHostsHint: string[];
  supportsBatching: boolean;
}

export interface RateLimitBucket {
  bucketName: string;
  limit: number;
  remaining: number;
  resetAt?: string;
}

export interface PluginStatusRecord {
  manifest?: PluginManifest;
  endpoint: string;
  health: HealthState;
  circuitBreaker: CircuitBreakerState;
  rateLimits: RateLimitBucket[];
  totalRequests: number;
  totalErrors: number;
  lastCheckedAt?: string;
  lastError: string;
}

export interface SyncQueueSummary {
  pluginId: string;
  pendingOutboxItems: number;
  failedOutboxItems: number;
  openConflicts: number;
  lastSuccessfulSyncAt?: string;
}

export interface CanonicalRef {
  canonicalId: string;
  domain?: MediaDomain;
}

export interface SyncConflict {
  conflictId: string;
  profileId: string;
  media?: CanonicalRef;
  pluginId: string;
  fieldName: string;
  localValue: string;
  remoteValue: string;
  detectedAt?: string;
}

export interface EffectiveConfigSnapshot {
  schemaVersion: string;
  configSha256: string;
  redactedYaml: string;
  loadedAt: string;
}

export interface FallbackDecision {
  step: string;
  candidateId: string;
  outcome: string;
  reason: string;
}

export interface FallbackTrace {
  traceId: string;
  selectedMode: DeliveryMode;
  selectedSourcePluginId: string;
  transformWorkerPluginId: string;
  decisions: FallbackDecision[];
  evaluatedAt: string;
}

export interface PagedConflicts {
  conflicts: SyncConflict[];
  page: PageResponse;
}

export interface PagedPlaybackTraces {
  traces: FallbackTrace[];
  page: PageResponse;
}

export const READ_ONLY_OPS_METHODS = Object.freeze([
  "GetSystemOverview",
  "ListPluginStatuses",
  "GetInfrastructureStatus",
  "ListSyncStatuses",
  "ListAllSyncConflicts",
  "GetEffectiveConfig",
  "ListPlaybackTraces",
] as const);

export type OpsMethodName = (typeof READ_ONLY_OPS_METHODS)[number];

export class OpsRpcError extends Error {
  readonly code: string;
  readonly httpStatus: number;

  constructor(code: string, message: string, httpStatus: number) {
    super(message);
    this.name = "OpsRpcError";
    this.code = code;
    this.httpStatus = httpStatus;
  }
}

export interface OpsClientOptions {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
}

export function toCount(value: unknown): number {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }
  if (typeof value === "string" && value.trim().length > 0) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export function formatHealthLabel(state?: HealthState): string {
  switch (state) {
    case "HEALTH_STATE_HEALTHY":
      return "Healthy";
    case "HEALTH_STATE_DEGRADED":
      return "Degraded";
    case "HEALTH_STATE_UNHEALTHY":
      return "Unhealthy";
    default:
      return "Unknown";
  }
}

export function formatCircuitBreakerLabel(state?: CircuitBreakerState): string {
  switch (state) {
    case "CIRCUIT_BREAKER_STATE_CLOSED":
      return "CLOSED";
    case "CIRCUIT_BREAKER_STATE_HALF_OPEN":
      return "HALF_OPEN";
    case "CIRCUIT_BREAKER_STATE_OPEN":
      return "OPEN";
    default:
      return "UNSPECIFIED";
  }
}

export function formatDeliveryModeLabel(mode?: DeliveryMode): string {
  switch (mode) {
    case "DELIVERY_MODE_DIRECT_REDIRECT":
      return "Direct Redirect";
    case "DELIVERY_MODE_DIRECT_STREAM":
      return "Direct Stream";
    case "DELIVERY_MODE_LOSSLESS_REMUX":
      return "Lossless Remux";
    case "DELIVERY_MODE_AUDIO_TRANSCODE":
      return "Audio Transcode";
    case "DELIVERY_MODE_VIDEO_TRANSCODE":
      return "Video Transcode";
    default:
      return "Unspecified";
  }
}

export function formatErrorRate(totalRequests: number, totalErrors: number): string {
  if (totalRequests <= 0) {
    return "0.0%";
  }
  const pct = (totalErrors / totalRequests) * 100;
  return `${pct.toFixed(1)}%`;
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl.slice(0, -1) : baseUrl;
}

function normalizePage(raw: Record<string, unknown> | undefined): PageResponse {
  return {
    nextPageToken: typeof raw?.nextPageToken === "string" ? raw.nextPageToken : "",
    totalSize: raw?.totalSize !== undefined ? toCount(raw.totalSize) : undefined,
  };
}

/**
 * Strictly read-only client bound solely to `suyori.ops.v1.OpsService`.
 */
export class SuyoriOpsClient {
  private readonly baseUrl: string;
  private readonly fetchImpl: typeof fetch;

  constructor(options: OpsClientOptions = {}) {
    this.baseUrl = normalizeBaseUrl(options.baseUrl ?? "");
    this.fetchImpl = options.fetchImpl ?? globalThis.fetch.bind(globalThis);
  }

  async invokeReadOnly<TRes>(
    method: OpsMethodName,
    payload: Record<string, unknown> = {},
    signal?: AbortSignal,
  ): Promise<TRes> {
    if (!READ_ONLY_OPS_METHODS.includes(method)) {
      throw new OpsRpcError(
        "permission_denied",
        `Method "${String(method)}" is not an allowlisted read-only OpsService RPC`,
        403,
      );
    }

    const url = `${this.baseUrl}/suyori.ops.v1.OpsService/${method}`;
    const response = await this.fetchImpl(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Connect-Protocol-Version": "1",
      },
      body: JSON.stringify(payload),
      signal,
    });

    const text = await response.text();
    let parsed: Record<string, unknown> = {};
    if (text.trim().length > 0) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        if (!response.ok) {
          throw new OpsRpcError(
            "unknown",
            `HTTP ${response.status}: ${text.slice(0, 200)}`,
            response.status,
          );
        }
        throw new OpsRpcError(
          "internal",
          `Invalid JSON returned by OpsService/${method}`,
          response.status,
        );
      }
    }

    if (!response.ok) {
      throw new OpsRpcError(
        typeof parsed.code === "string" ? parsed.code : "unknown",
        typeof parsed.message === "string"
          ? parsed.message
          : `OpsService/${method} failed with HTTP ${response.status}`,
        response.status,
      );
    }

    return parsed as TRes;
  }

  async getSystemOverview(signal?: AbortSignal): Promise<SystemOverview> {
    const raw = await this.invokeReadOnly<Record<string, unknown>>(
      "GetSystemOverview",
      {},
      signal,
    );
    return {
      serverVersion: String(raw.serverVersion ?? "unknown"),
      contractVersion: String(raw.contractVersion ?? "v1"),
      haMode: Boolean(raw.haMode),
      overallHealth:
        (raw.overallHealth as HealthState | undefined) ??
        "HEALTH_STATE_UNSPECIFIED",
      pluginsTotal: toCount(raw.pluginsTotal),
      pluginsDegraded: toCount(raw.pluginsDegraded),
      pluginsUnhealthy: toCount(raw.pluginsUnhealthy),
      openSyncConflicts: toCount(raw.openSyncConflicts),
      activePlaybackSessions: toCount(raw.activePlaybackSessions),
      activeWatchTogetherRooms: toCount(raw.activeWatchTogetherRooms),
      startedAt: String(raw.startedAt ?? ""),
    };
  }

  async listPluginStatuses(signal?: AbortSignal): Promise<PluginStatusRecord[]> {
    const raw = await this.invokeReadOnly<{ plugins?: Record<string, unknown>[] }>(
      "ListPluginStatuses",
      {},
      signal,
    );
    return (raw.plugins ?? []).map((p) => {
      const manifestRaw = p.manifest as Record<string, unknown> | undefined;
      return {
        manifest: manifestRaw
          ? {
              id: String(manifestRaw.id ?? ""),
              name: String(manifestRaw.name ?? manifestRaw.id ?? ""),
              version: String(manifestRaw.version ?? ""),
              contractVersion: String(manifestRaw.contractVersion ?? "v1"),
              licenseSpdx: String(manifestRaw.licenseSpdx ?? ""),
              categories: Array.isArray(manifestRaw.categories)
                ? manifestRaw.categories.map(String)
                : [],
              supportedDomains: Array.isArray(manifestRaw.supportedDomains)
                ? (manifestRaw.supportedDomains as MediaDomain[])
                : [],
              egressHostsHint: Array.isArray(manifestRaw.egressHostsHint)
                ? manifestRaw.egressHostsHint.map(String)
                : [],
              supportsBatching: Boolean(manifestRaw.supportsBatching),
            }
          : undefined,
        endpoint: String(p.endpoint ?? ""),
        health:
          (p.health as HealthState | undefined) ?? "HEALTH_STATE_UNSPECIFIED",
        circuitBreaker:
          (p.circuitBreaker as CircuitBreakerState | undefined) ??
          "CIRCUIT_BREAKER_STATE_UNSPECIFIED",
        rateLimits: Array.isArray(p.rateLimits)
          ? (p.rateLimits as Record<string, unknown>[]).map((b) => ({
              bucketName: String(b.bucketName ?? "default"),
              limit: toCount(b.limit),
              remaining: toCount(b.remaining),
              resetAt: typeof b.resetAt === "string" ? b.resetAt : undefined,
            }))
          : [],
        totalRequests: toCount(p.totalRequests),
        totalErrors: toCount(p.totalErrors),
        lastCheckedAt:
          typeof p.lastCheckedAt === "string" ? p.lastCheckedAt : undefined,
        lastError: String(p.lastError ?? ""),
      };
    });
  }

  async getInfrastructureStatus(
    signal?: AbortSignal,
  ): Promise<InfrastructureBackendStatus[]> {
    const raw = await this.invokeReadOnly<{
      backends?: Record<string, unknown>[];
    }>("GetInfrastructureStatus", {}, signal);
    return (raw.backends ?? []).map((b) => ({
      subsystem: String(b.subsystem ?? ""),
      implementation: String(b.implementation ?? ""),
      supportsHa: Boolean(b.supportsHa),
      state:
        (b.state as HealthState | undefined) ?? "HEALTH_STATE_UNSPECIFIED",
      detail: String(b.detail ?? ""),
    }));
  }

  async listSyncStatuses(signal?: AbortSignal): Promise<SyncQueueSummary[]> {
    const raw = await this.invokeReadOnly<{
      trackers?: Record<string, unknown>[];
    }>("ListSyncStatuses", {}, signal);
    return (raw.trackers ?? []).map((t) => ({
      pluginId: String(t.pluginId ?? ""),
      pendingOutboxItems: toCount(t.pendingOutboxItems),
      failedOutboxItems: toCount(t.failedOutboxItems),
      openConflicts: toCount(t.openConflicts),
      lastSuccessfulSyncAt:
        typeof t.lastSuccessfulSyncAt === "string"
          ? t.lastSuccessfulSyncAt
          : undefined,
    }));
  }

  async listAllSyncConflicts(
    page: PageRequest = { pageSize: 50 },
    signal?: AbortSignal,
  ): Promise<PagedConflicts> {
    const raw = await this.invokeReadOnly<{
      conflicts?: Record<string, unknown>[];
      page?: Record<string, unknown>;
    }>("ListAllSyncConflicts", { page }, signal);
    return {
      conflicts: (raw.conflicts ?? []).map((c) => {
        const mediaRaw = c.media as Record<string, unknown> | undefined;
        return {
          conflictId: String(c.conflictId ?? ""),
          profileId: String(c.profileId ?? ""),
          media: mediaRaw
            ? {
                canonicalId: String(mediaRaw.canonicalId ?? ""),
                domain: mediaRaw.domain as MediaDomain | undefined,
              }
            : undefined,
          pluginId: String(c.pluginId ?? ""),
          fieldName: String(c.fieldName ?? ""),
          localValue: String(c.localValue ?? ""),
          remoteValue: String(c.remoteValue ?? ""),
          detectedAt:
            typeof c.detectedAt === "string" ? c.detectedAt : undefined,
        };
      }),
      page: normalizePage(raw.page),
    };
  }

  async getEffectiveConfig(
    signal?: AbortSignal,
  ): Promise<EffectiveConfigSnapshot> {
    const raw = await this.invokeReadOnly<Record<string, unknown>>(
      "GetEffectiveConfig",
      {},
      signal,
    );
    return {
      schemaVersion: String(raw.schemaVersion ?? "suyori.io/v1"),
      configSha256: String(raw.configSha256 ?? ""),
      redactedYaml: String(raw.redactedYaml ?? ""),
      loadedAt: String(raw.loadedAt ?? ""),
    };
  }

  async listPlaybackTraces(
    page: PageRequest = { pageSize: 50 },
    signal?: AbortSignal,
  ): Promise<PagedPlaybackTraces> {
    const raw = await this.invokeReadOnly<{
      traces?: Record<string, unknown>[];
      page?: Record<string, unknown>;
    }>("ListPlaybackTraces", { page }, signal);
    return {
      traces: (raw.traces ?? []).map((t) => ({
        traceId: String(t.traceId ?? ""),
        selectedMode:
          (t.selectedMode as DeliveryMode | undefined) ??
          "DELIVERY_MODE_UNSPECIFIED",
        selectedSourcePluginId: String(t.selectedSourcePluginId ?? ""),
        transformWorkerPluginId: String(t.transformWorkerPluginId ?? ""),
        decisions: Array.isArray(t.decisions)
          ? (t.decisions as Record<string, unknown>[]).map((d) => ({
              step: String(d.step ?? ""),
              candidateId: String(d.candidateId ?? ""),
              outcome: String(d.outcome ?? ""),
              reason: String(d.reason ?? ""),
            }))
          : [],
        evaluatedAt: String(t.evaluatedAt ?? ""),
      })),
      page: normalizePage(raw.page),
    };
  }
}
