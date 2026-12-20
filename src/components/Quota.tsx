import { useEffect, useState } from "react";
import type { PluginStatusRecord, RateLimitBucket } from "../api/types.ts";
import { describeQuota } from "../diagnostics.ts";
import { Timestamp, Unavailable } from "./Status.tsx";

interface QuotaProps {
  plugin: string;
  bucket: RateLimitBucket;
}

export function Quota({ plugin, bucket }: QuotaProps) {
  const { bucketName, limit, remaining, resetAt } = bucket;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    // Timers are visual only. Do not poll providers or change counters.
    const timestamp = Date.parse(resetAt ?? "");
    if (!Number.isFinite(timestamp) || timestamp <= now) return;
    const delay = Math.max(0, timestamp - Date.now());
    const timer = window.setTimeout(
      () => setNow(Date.now()),
      Math.min(delay, 2_147_483_647),
    );
    return () => window.clearTimeout(timer);
  }, [resetAt, now]);

  const { reset, bounded, depleted } = describeQuota(bucket, now);
  return (
    <div className={`quota ${depleted ? "depleted" : ""}`}>
      <div className="spread">
        <code>{bucketName}</code>
        {depleted && <span className="danger">Exhausted</span>}
      </div>
      {bounded && (
        <meter
          aria-label={`${plugin} ${bucketName} remaining`}
          min={0}
          max={limit}
          value={remaining}
        />
      )}
      <div className="spread">
        <span>
          <strong>{remaining.toLocaleString()}</strong>
          {limit > 0 && ` / ${limit.toLocaleString()}`} remaining
        </span>
        {!limit && <span className="muted">Limit unavailable</span>}
        {limit > 0 && !bounded && (
          <span className="warning">Above reported limit</span>
        )}
      </div>
      <div className="muted">
        {reset === "missing" ? (
          "Reset not reported"
        ) : (
          <>
            {reset === "elapsed" ? "Reset time passed" : "Resets"} ·{" "}
            <Timestamp value={resetAt} />
          </>
        )}
      </div>
    </div>
  );
}

export function QuotaSummary({ plugins }: { plugins?: PluginStatusRecord[] }) {
  if (!plugins) return <Unavailable subject="Provider quotas" />;
  const reporting = plugins.filter((p) => p.rateLimits.length);
  if (!reporting.length)
    return <p className="empty">No provider quotas reported.</p>;
  return (
    <ul className="quota-list">
      {reporting.map(({ manifest, rateLimits }, i) => {
        const id = manifest?.id || "Unknown plugin";
        return (
          <li key={`${i}-${id}`}>
            <strong>{id}</strong>
            {rateLimits.map((bucket, j) => (
              <Quota
                key={`${j}-${bucket.bucketName}`}
                plugin={id}
                bucket={bucket}
              />
            ))}
          </li>
        );
      })}
    </ul>
  );
}
