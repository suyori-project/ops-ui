import type {
  FallbackTrace,
  RateLimitBucket,
  SyncQueueSummary,
} from "./api/types.ts";

export function summarizeQueues(trackers: SyncQueueSummary[]) {
  let pending = 0n;
  let failed = 0n;
  for (const tracker of trackers) {
    pending += BigInt(tracker.pendingOutboxItems);
    failed += BigInt(tracker.failedOutboxItems);
  }
  return { pending, failed };
}

export function describeQuota(bucket: RateLimitBucket, now: number) {
  const { remaining, limit, resetAt } = bucket;
  const timestamp = Date.parse(resetAt ?? "");
  const reset = !Number.isFinite(timestamp)
    ? "missing"
    : timestamp <= now
      ? "elapsed"
      : "scheduled";
  // Never infer a refill from an elapsed timestamp. Only the next plugin
  // observation can change the reported amount.
  const bounded = limit > 0 && remaining <= limit;
  const depleted = bounded && remaining === 0;
  return { reset, bounded, depleted };
}

export const NO_FILTERS = { traceId: "", mode: "", outcome: "" };

export function filterTraces(
  traces: FallbackTrace[],
  filters: typeof NO_FILTERS,
): FallbackTrace[] {
  const id = filters.traceId.trim().toLowerCase();
  return traces.filter(
    (trace) =>
      trace.traceId.toLowerCase().includes(id) &&
      (!filters.mode || trace.selectedMode === filters.mode) &&
      (!filters.outcome ||
        trace.decisions.some(({ outcome }) => outcome === filters.outcome)),
  );
}

export function filterOptions(traces: FallbackTrace[]) {
  const modes = new Set(traces.map((trace) => trace.selectedMode));
  const outcomes = new Set<string>();
  for (const trace of traces) {
    for (const { outcome } of trace.decisions) {
      if (outcome) outcomes.add(outcome);
    }
  }
  return { modes: [...modes].sort(), outcomes: [...outcomes].sort() };
}
