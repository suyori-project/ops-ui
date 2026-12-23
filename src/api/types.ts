// Strictly read-only ProtoJSON types for isolated `suyori.ops.v1.OpsService`.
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
  pendingOutboxItems: number | bigint;
  failedOutboxItems: number | bigint;
  openConflicts: number | bigint;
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
  pluginDisplayName?: string;
  fieldName: string;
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

export const DIAGNOSTIC_WINDOW = 50;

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
