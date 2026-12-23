import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type {
  FallbackTrace,
  InfrastructureBackendStatus,
} from "../api/types.ts";
import { MediaRelayPanel } from "../components/MediaRelayPanel.tsx";
import {
  formatByteCount,
  formatByteRate,
  formatHitRate,
  isMediaRelaySubsystem,
  parseRelayDetail,
  summarizeMediaRelay,
} from "../relayDiagnostics.ts";

describe("media relay diagnostics", () => {
  it("recognizes generic relay subsystem names case-insensitively", () => {
    expect(isMediaRelaySubsystem("media_relay")).toBe(true);
    expect(isMediaRelaySubsystem("media-relay")).toBe(true);
    expect(isMediaRelaySubsystem("RELAY")).toBe(true);
    expect(isMediaRelaySubsystem("media-relay:edge-1")).toBe(true);
    expect(isMediaRelaySubsystem("event_bus")).toBe(false);
    expect(isMediaRelaySubsystem("outbox_queue")).toBe(false);
  });

  it("parses valid telemetry fields and retains unrecognized or malformed segments", () => {
    expect(
      parseRelayDetail(
        "active_streams=4, bytes_relayed=2048, bytes_per_second=1048576, cache_hit_rate=0.925, revocation_lag_ms=12.4, renewals=2, concurrency_rejections=1, upstream_errors=0, replicas=2, region=eu-west",
      ),
    ).toEqual({
      activeStreams: 4,
      bytesRelayed: 2048,
      bytesPerSecond: 1048576,
      cacheHitRate: 0.925,
      revocationLagMs: 12.4,
      renewals: 2,
      concurrencyRejections: 1,
      upstreamErrors: 0,
      replicas: 2,
      extraDetail: ["region=eu-west"],
    });

    expect(parseRelayDetail("cache_hit_rate=85%, note=standby")).toEqual({
      cacheHitRate: 0.85,
      extraDetail: ["note=standby"],
    });

    expect(
      parseRelayDetail(
        "active_streams=-1, bytes_relayed=1.5, cache_hit_rate=1.5, upstream_errors=NaN",
      ),
    ).toEqual({
      extraDetail: [
        "active_streams=-1",
        "bytes_relayed=1.5",
        "cache_hit_rate=1.5",
        "upstream_errors=NaN",
      ],
    });
  });

  it("aggregates multiple relay instances and surfaces worst health state", () => {
    const backends: InfrastructureBackendStatus[] = [
      {
        subsystem: "event_bus",
        implementation: "postgres",
        supportsHa: true,
        state: "HEALTH_STATE_HEALTHY",
        detail: "durable=true",
      },
      {
        subsystem: "media-relay:a",
        implementation: "media_relay",
        supportsHa: true,
        state: "HEALTH_STATE_HEALTHY",
        detail:
          "active_streams=3, bytes_relayed=1024, throughput_bps=512, cache_hit_rate=0.8, revocation_lag_ms=10, renewals=1, upstream_errors=0",
      },
      {
        subsystem: "media-relay:b",
        implementation: "media_relay",
        supportsHa: true,
        state: "HEALTH_STATE_DEGRADED",
        detail:
          "active_streams=2, bytes_relayed=3072, throughput_bps=1536, cache_hit_rate=0.6, revocation_lag_ms=45, renewals=4, upstream_errors=2",
      },
    ];
    const traces: FallbackTrace[] = [
      {
        traceId: "t-1",
        selectedMode: "DELIVERY_MODE_DIRECT_STREAM",
        selectedSourcePluginId: "source_a",
        transformWorkerPluginId: "",
        decisions: [],
        evaluatedAt: "",
      },
      {
        traceId: "t-2",
        selectedMode: "DELIVERY_MODE_LOSSLESS_REMUX",
        selectedSourcePluginId: "source_a",
        transformWorkerPluginId: "worker_a",
        decisions: [],
        evaluatedAt: "",
      },
    ];

    const summary = summarizeMediaRelay(backends, traces);
    expect(summary.status).toBe("reported");
    expect(summary.readiness).toBe("HEALTH_STATE_DEGRADED");
    expect(summary.activeStreams).toBe(5);
    expect(summary.bytesRelayed).toBe(4096);
    expect(summary.bytesPerSecond).toBe(2048);
    expect(summary.cacheHitRate).toBeCloseTo(0.7, 5);
    expect(summary.revocationLagMs).toBe(45);
    expect(summary.renewals).toBe(5);
    expect(summary.upstreamErrors).toBe(2);
    expect(summary.directStreamTraces).toBe(1);
    expect(summary.totalTraces).toBe(2);

    const html = renderToStaticMarkup(
      <MediaRelayPanel
        backends={backends}
        traces={traces}
        select={() => undefined}
      />,
    );
    expect(html).toContain("Degraded");
    expect(html).toContain("2.0 KiB/s");
    expect(html).toContain("4.0 KiB");
    expect(html).toContain("Cache hit: 70.0%");
    expect(html).toContain("Revocation lag: 45 ms");
    expect(html).toContain("Upstream errors: 2");
    expect(html).toContain("1 / 2");
  });

  it("never invents zeroes when relay metrics are unavailable or unreported", () => {
    const unavailable = renderToStaticMarkup(
      <MediaRelayPanel select={() => undefined} />,
    );
    expect(unavailable).toContain("Media relay unavailable");
    expect(unavailable).not.toContain("Healthy");

    const unreported = renderToStaticMarkup(
      <MediaRelayPanel
        backends={[
          {
            subsystem: "event_bus",
            implementation: "postgres",
            supportsHa: true,
            state: "HEALTH_STATE_HEALTHY",
            detail: "durable=true",
          },
        ]}
        select={() => undefined}
      />,
    );
    expect(unreported).toContain("No media relay subsystem reported by Core yet.");
    expect(unreported).toContain("Not reported");
    expect(unreported).not.toContain("0 B/s");
    expect(unreported).not.toContain("Healthy");
  });

  it("formats byte counts, transfer rates, and hit rates safely", () => {
    expect(formatByteCount(512)).toBe("512 B");
    expect(formatByteCount(1536)).toBe("1.5 KiB");
    expect(formatByteCount(1048576)).toBe("1.0 MiB");
    expect(formatByteCount(-5)).toBe("Not reported");
    expect(formatByteRate(2048)).toBe("2.0 KiB/s");
    expect(formatHitRate(0.953)).toBe("95.3%");
    expect(formatHitRate(1.2)).toBe("Not reported");
  });
});
