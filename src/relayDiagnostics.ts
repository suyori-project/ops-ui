import type {
  FallbackTrace,
  HealthState,
  InfrastructureBackendStatus,
} from "./api/types.ts";

export interface RelayTelemetry {
  activeStreams?: number;
  bytesRelayed?: number;
  bytesPerSecond?: number;
  cacheHitRate?: number;
  revocationLagMs?: number;
  renewals?: number;
  concurrencyRejections?: number;
  upstreamErrors?: number;
  replicas?: number;
  extraDetail: string[];
}

export interface MediaRelayInstance {
  subsystem: string;
  implementation: string;
  supportsHa: boolean;
  state: HealthState;
  telemetry: RelayTelemetry;
}

export interface MediaRelaySummary {
  status: "unavailable" | "unreported" | "reported";
  readiness: HealthState;
  instances: MediaRelayInstance[];
  activeStreams?: number;
  bytesRelayed?: number;
  bytesPerSecond?: number;
  cacheHitRate?: number;
  revocationLagMs?: number;
  renewals?: number;
  concurrencyRejections?: number;
  upstreamErrors?: number;
  replicas?: number;
  directStreamTraces?: number;
  totalTraces?: number;
}

const RELAY_SUBSYSTEM_NAMES = new Set(["media_relay", "media-relay", "relay"]);

const HEALTH_SEVERITY: Record<HealthState, number> = {
  HEALTH_STATE_HEALTHY: 0,
  HEALTH_STATE_UNSPECIFIED: 1,
  HEALTH_STATE_DEGRADED: 2,
  HEALTH_STATE_UNHEALTHY: 3,
};

export function isMediaRelaySubsystem(subsystem: string): boolean {
  const normalized = subsystem.trim().toLowerCase();
  return (
    RELAY_SUBSYSTEM_NAMES.has(normalized) ||
    normalized.startsWith("media_relay:") ||
    normalized.startsWith("media-relay:")
  );
}

function parseNonNegativeNumber(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return undefined;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

function parseRatio(raw: string): number | undefined {
  const trimmed = raw.trim();
  if (trimmed.endsWith("%")) {
    const pct = parseNonNegativeNumber(trimmed.slice(0, -1));
    return pct !== undefined && pct <= 100 ? pct / 100 : undefined;
  }
  const value = parseNonNegativeNumber(trimmed);
  return value !== undefined && value <= 1 ? value : undefined;
}

export function parseRelayDetail(detail: string): RelayTelemetry {
  const telemetry: RelayTelemetry = { extraDetail: [] };
  if (!detail.trim()) return telemetry;

  for (const part of detail.split(/[,;]+/)) {
    const segment = part.trim();
    if (!segment) continue;
    const eq = segment.indexOf("=");
    if (eq <= 0) {
      telemetry.extraDetail.push(segment);
      continue;
    }
    const key = segment.slice(0, eq).trim().toLowerCase();
    const rawValue = segment.slice(eq + 1).trim();
    const num = parseNonNegativeNumber(rawValue);

    switch (key) {
      case "active_streams":
      case "streams":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.activeStreams = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "bytes_relayed":
      case "relayed_bytes":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.bytesRelayed = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "bytes_per_second":
      case "throughput_bps":
      case "bandwidth_bps":
        if (num !== undefined) {
          telemetry.bytesPerSecond = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "cache_hit_rate":
        {
          const ratio = parseRatio(rawValue);
          if (ratio !== undefined) {
            telemetry.cacheHitRate = ratio;
          } else {
            telemetry.extraDetail.push(segment);
          }
        }
        break;
      case "revocation_lag_ms":
      case "revocation_latency_ms":
        if (num !== undefined) {
          telemetry.revocationLagMs = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "renewals":
      case "grant_renewals":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.renewals = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "concurrency_rejections":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.concurrencyRejections = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "upstream_errors":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.upstreamErrors = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      case "replicas":
      case "ready_replicas":
        if (num !== undefined && Number.isInteger(num)) {
          telemetry.replicas = num;
        } else {
          telemetry.extraDetail.push(segment);
        }
        break;
      default:
        telemetry.extraDetail.push(segment);
        break;
    }
  }
  return telemetry;
}

function sumDefined(values: Array<number | undefined>): number | undefined {
  let seen = false;
  let total = 0;
  for (const value of values) {
    if (value !== undefined) {
      seen = true;
      total += value;
    }
  }
  return seen ? total : undefined;
}

function maxDefined(values: Array<number | undefined>): number | undefined {
  let current: number | undefined;
  for (const value of values) {
    if (value !== undefined && (current === undefined || value > current)) {
      current = value;
    }
  }
  return current;
}

function avgDefined(values: Array<number | undefined>): number | undefined {
  let count = 0;
  let total = 0;
  for (const value of values) {
    if (value !== undefined) {
      count += 1;
      total += value;
    }
  }
  return count > 0 ? total / count : undefined;
}

export function summarizeMediaRelay(
  backends?: InfrastructureBackendStatus[],
  traces?: FallbackTrace[],
): MediaRelaySummary {
  const directStreamTraces = traces
    ? traces.filter((t) => t.selectedMode === "DELIVERY_MODE_DIRECT_STREAM")
        .length
    : undefined;
  const totalTraces = traces?.length;

  if (!backends) {
    return {
      status: "unavailable",
      readiness: "HEALTH_STATE_UNSPECIFIED",
      instances: [],
      directStreamTraces,
      totalTraces,
    };
  }

  const instances: MediaRelayInstance[] = backends
    .filter((b) => isMediaRelaySubsystem(b.subsystem))
    .map((b) => ({
      subsystem: b.subsystem,
      implementation: b.implementation,
      supportsHa: b.supportsHa,
      state: b.state,
      telemetry: parseRelayDetail(b.detail),
    }));

  if (!instances.length) {
    return {
      status: "unreported",
      readiness: "HEALTH_STATE_UNSPECIFIED",
      instances,
      directStreamTraces,
      totalTraces,
    };
  }

  let readiness: HealthState = instances[0]!.state;
  for (const instance of instances.slice(1)) {
    if (HEALTH_SEVERITY[instance.state] > HEALTH_SEVERITY[readiness]) {
      readiness = instance.state;
    }
  }

  return {
    status: "reported",
    readiness,
    instances,
    activeStreams: sumDefined(instances.map((i) => i.telemetry.activeStreams)),
    bytesRelayed: sumDefined(instances.map((i) => i.telemetry.bytesRelayed)),
    bytesPerSecond: sumDefined(
      instances.map((i) => i.telemetry.bytesPerSecond),
    ),
    cacheHitRate: avgDefined(instances.map((i) => i.telemetry.cacheHitRate)),
    revocationLagMs: maxDefined(
      instances.map((i) => i.telemetry.revocationLagMs),
    ),
    renewals: sumDefined(instances.map((i) => i.telemetry.renewals)),
    concurrencyRejections: sumDefined(
      instances.map((i) => i.telemetry.concurrencyRejections),
    ),
    upstreamErrors: sumDefined(
      instances.map((i) => i.telemetry.upstreamErrors),
    ),
    replicas: sumDefined(instances.map((i) => i.telemetry.replicas)),
    directStreamTraces,
    totalTraces,
  };
}

const BYTE_UNITS = ["B", "KiB", "MiB", "GiB", "TiB"];

export function formatByteCount(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Not reported";
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < BYTE_UNITS.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  const formatted =
    unitIndex === 0 ? Math.round(value).toString() : value.toFixed(1);
  return `${formatted} ${BYTE_UNITS[unitIndex]}`;
}

export function formatByteRate(bytesPerSecond: number): string {
  const formatted = formatByteCount(bytesPerSecond);
  return formatted === "Not reported" ? formatted : `${formatted}/s`;
}

export function formatHitRate(ratio: number): string {
  if (!Number.isFinite(ratio) || ratio < 0 || ratio > 1) return "Not reported";
  return `${(ratio * 100).toFixed(1)}%`;
}
