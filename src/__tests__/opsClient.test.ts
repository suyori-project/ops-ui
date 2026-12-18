import { describe, expect, it, vi } from "vitest";
import {
  formatCircuitBreakerLabel,
  formatDeliveryModeLabel,
  formatErrorRate,
  formatHealthLabel,
  OpsRpcError,
  READ_ONLY_OPS_METHODS,
  SuyoriOpsClient,
} from "../api/opsClient.ts";
import { fetchOpsSnapshot } from "../api/opsSnapshot.ts";

describe("SuyoriOpsClient (strictly read-only OpsService)", () => {
  it("invokes all 7 read-only OpsService RPCs over ConnectRPC JSON", async () => {
    const requests: Array<{ url: string; method?: string; body?: string }> = [];
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      requests.push({
        url,
        method: init?.method,
        body: typeof init?.body === "string" ? init.body : undefined,
      });

      let payload: unknown = {};
      if (url.endsWith("/GetSystemOverview")) {
        payload = {
          serverVersion: "0.1.0",
          contractVersion: "v1",
          haMode: true,
          overallHealth: "HEALTH_STATE_HEALTHY",
          pluginsTotal: 6,
          openSyncConflicts: "2",
          activePlaybackSessions: "4",
          activeWatchTogetherRooms: "1",
          startedAt: "2026-12-17T00:00:00Z",
        };
      } else if (url.endsWith("/GetInfrastructureStatus")) {
        payload = {
          backends: [
            {
              subsystem: "event_bus",
              implementation: "postgres_listen_notify",
              supportsHa: true,
              state: "HEALTH_STATE_HEALTHY",
              detail: "durable=false, ordered=true",
            },
          ],
        };
      } else if (url.endsWith("/ListPluginStatuses")) {
        payload = {
          plugins: [
            {
              manifest: {
                id: "metadata_anilist",
                name: "AniList Metadata",
                version: "0.1.0",
                contractVersion: "v1",
                licenseSpdx: "AGPL-3.0-or-later",
                categories: ["PLUGIN_CATEGORY_METADATA"],
              },
              endpoint: "http://plugin-runner:50051",
              health: "HEALTH_STATE_HEALTHY",
              circuitBreaker: "CIRCUIT_BREAKER_STATE_CLOSED",
              rateLimits: [{ bucketName: "graphql", limit: 90, remaining: 82 }],
              totalRequests: "100",
              totalErrors: "1",
            },
          ],
        };
      } else if (url.endsWith("/ListSyncStatuses")) {
        payload = {
          trackers: [
            {
              pluginId: "library_anilist",
              pendingOutboxItems: "3",
              failedOutboxItems: "0",
              openConflicts: "2",
            },
          ],
        };
      } else if (url.endsWith("/ListAllSyncConflicts")) {
        payload = {
          conflicts: [
            {
              conflictId: "c-1",
              profileId: "p-1",
              media: { canonicalId: "m-1", domain: "MEDIA_DOMAIN_ANIME" },
              pluginId: "library_anilist",
              fieldName: "progress_count",
              localValue: "10",
              remoteValue: "12",
            },
          ],
          page: { totalSize: "1" },
        };
      } else if (url.endsWith("/GetEffectiveConfig")) {
        payload = {
          schemaVersion: "suyori.io/v1",
          configSha256: "abcdef1234567890",
          redactedYaml: "database:\n  postgres:\n    dsn_file: '[REDACTED]'\n",
          loadedAt: "2026-12-17T00:00:00Z",
        };
      } else if (url.endsWith("/ListPlaybackTraces")) {
        payload = {
          traces: [
            {
              traceId: "tr-1",
              selectedMode: "DELIVERY_MODE_DIRECT_REDIRECT",
              selectedSourcePluginId: "source_http",
              decisions: [
                {
                  step: "direct_play",
                  candidateId: "source_http",
                  outcome: "selected",
                  reason: "client direct-plays mp4/h264/aac (sdr)",
                },
              ],
              evaluatedAt: "2026-12-17T00:05:00Z",
            },
          ],
          page: { totalSize: "1" },
        };
      }

      return new Response(JSON.stringify(payload), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const client = new SuyoriOpsClient({
      baseUrl: "http://127.0.0.1:9090/",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const overview = await client.getSystemOverview();
    const backends = await client.getInfrastructureStatus();
    const plugins = await client.listPluginStatuses();
    const syncQueues = await client.listSyncStatuses();
    const conflicts = await client.listAllSyncConflicts({ pageSize: 25 });
    const config = await client.getEffectiveConfig();
    const traces = await client.listPlaybackTraces({ pageSize: 25 });

    expect(requests.map((r) => r.url)).toEqual([
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/GetSystemOverview",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/GetInfrastructureStatus",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/ListPluginStatuses",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/ListSyncStatuses",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/ListAllSyncConflicts",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/GetEffectiveConfig",
      "http://127.0.0.1:9090/suyori.ops.v1.OpsService/ListPlaybackTraces",
    ]);

    expect(overview.haMode).toBe(true);
    expect(overview.pluginsDegraded).toBe(0);
    expect(overview.openSyncConflicts).toBe(2);
    expect(overview.activePlaybackSessions).toBe(4);
    expect(backends[0]?.supportsHa).toBe(true);
    expect(plugins[0]?.totalRequests).toBe(100);
    expect(plugins[0]?.totalErrors).toBe(1);
    expect(syncQueues[0]?.pendingOutboxItems).toBe(3);
    expect(conflicts.conflicts[0]?.fieldName).toBe("progress_count");
    expect(conflicts.page.totalSize).toBe(1);
    expect(config.redactedYaml).toContain("[REDACTED]");
    expect(traces.traces[0]?.decisions).toHaveLength(1);
  });

  it("enforces the read-only OpsService allowlist and rejects mutation or non-ops RPCs", async () => {
    const fetchMock = vi.fn();
    const client = new SuyoriOpsClient({
      baseUrl: "http://127.0.0.1:9090",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    expect(READ_ONLY_OPS_METHODS).toHaveLength(7);
    expect(
      READ_ONLY_OPS_METHODS.every(
        (m) => m.startsWith("Get") || m.startsWith("List"),
      ),
    ).toBe(true);

    await expect(
      client.invokeReadOnly("UpdateConfig" as never),
    ).rejects.toThrow(OpsRpcError);
    await expect(
      client.invokeReadOnly("ResolveSyncConflict" as never),
    ).rejects.toThrow(OpsRpcError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("formats health states, circuit breakers, delivery modes, and error rates cleanly", () => {
    expect(formatHealthLabel("HEALTH_STATE_HEALTHY")).toBe("Healthy");
    expect(formatHealthLabel("HEALTH_STATE_DEGRADED")).toBe("Degraded");
    expect(formatHealthLabel("HEALTH_STATE_UNHEALTHY")).toBe("Unhealthy");

    expect(formatCircuitBreakerLabel("CIRCUIT_BREAKER_STATE_CLOSED")).toBe(
      "CLOSED",
    );
    expect(formatCircuitBreakerLabel("CIRCUIT_BREAKER_STATE_HALF_OPEN")).toBe(
      "HALF_OPEN",
    );
    expect(formatCircuitBreakerLabel("CIRCUIT_BREAKER_STATE_OPEN")).toBe(
      "OPEN",
    );

    expect(formatDeliveryModeLabel("DELIVERY_MODE_DIRECT_REDIRECT")).toBe(
      "Direct Redirect",
    );
    expect(formatDeliveryModeLabel("DELIVERY_MODE_LOSSLESS_REMUX")).toBe(
      "Lossless Remux",
    );
    expect(formatErrorRate(0, 0)).toBe("0.0%");
    expect(formatErrorRate(200, 5)).toBe("2.5%");
  });

  it("isolates partial OpsService failures via Promise.allSettled without dropping healthy panels", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith("/GetEffectiveConfig")) {
        return new Response(
          JSON.stringify({ code: "unavailable", message: "config store reloading" }),
          { status: 503, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/ListPlaybackTraces")) {
        return new Response(
          JSON.stringify({ code: "internal", message: "trace buffer unavailable" }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }
      if (url.endsWith("/GetSystemOverview")) {
        return new Response(
          JSON.stringify({
            serverVersion: "0.1.0",
            contractVersion: "v1",
            overallHealth: "HEALTH_STATE_HEALTHY",
            pluginsTotal: 3,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response("{}", {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const client = new SuyoriOpsClient({
      baseUrl: "http://127.0.0.1:9090",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const snapshot = await fetchOpsSnapshot(client);

    expect(snapshot.totalCount).toBe(7);
    expect(snapshot.succeededCount).toBe(5);
    expect(snapshot.overview?.serverVersion).toBe("0.1.0");
    expect(snapshot.overview?.pluginsTotal).toBe(3);
    expect(snapshot.backends).toEqual([]);
    expect(snapshot.plugins).toEqual([]);
    expect(snapshot.trackers).toEqual([]);
    expect(snapshot.conflicts).toEqual([]);
    expect(snapshot.traces).toBeUndefined();
    expect(snapshot.effectiveConfig).toBeUndefined();
    expect(snapshot.errors).toHaveLength(2);
    expect(snapshot.errors.map((e) => e.method)).toEqual([
      "ListPlaybackTraces",
      "GetEffectiveConfig",
    ]);
    expect(snapshot.errors[0]?.message).toContain("trace buffer unavailable");
    expect(snapshot.errors[1]?.message).toContain("config store reloading");
  });

  it("reports all 7 failures cleanly when OpsService is completely unreachable", async () => {
    const fetchMock = vi.fn(async () => {
      throw new Error("ECONNREFUSED");
    });

    const client = new SuyoriOpsClient({
      baseUrl: "http://127.0.0.1:9090",
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const snapshot = await fetchOpsSnapshot(client);
    expect(snapshot.succeededCount).toBe(0);
    expect(snapshot.errors).toHaveLength(7);
    expect(snapshot.errors.every((e) => e.message === "ECONNREFUSED")).toBe(
      true,
    );
  });
});
