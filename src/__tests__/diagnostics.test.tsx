import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SuyoriOpsClient, type FallbackTrace } from "../api/opsClient.ts";
import { Quota } from "../components/Quota.tsx";
import { SyncConflictsPanel } from "../components/SyncConflictsPanel.tsx";
import {
  describeQuota,
  filterOptions,
  filterTraces,
  NO_FILTERS,
  summarizeQueues,
} from "../diagnostics.ts";

function clientFor(response: unknown) {
  return new SuyoriOpsClient({
    fetchImpl: async (_input, init) => {
      expect(init).toMatchObject({
        credentials: "omit",
        redirect: "error",
        cache: "no-store",
      });
      return new Response(JSON.stringify(response));
    },
  });
}

describe("provider observations", () => {
  const bucket = { bucketName: "search", limit: 90, remaining: 0 };

  it("distinguishes a missing bucket from an omitted ProtoJSON zero", async () => {
    const plugins = await clientFor({
      plugins: [{ rateLimits: [{ limit: 90, bucketName: "search" }] }, {}],
    }).listPluginStatuses();
    expect(plugins[0]?.rateLimits).toEqual([bucket]);
    expect(plugins[1]?.rateLimits).toEqual([]);
    const view = renderToStaticMarkup(
      <Quota bucket={bucket} plugin="sample" />,
    );
    expect(view).toContain("Exhausted");
    expect(view).toContain("Reset not reported");
    expect(view).toContain('value="0"');
  });

  it("keeps the last reported amount after the reset time passes", () => {
    const at = Date.parse("2026-01-01T00:00:00Z");
    const sample = { ...bucket, resetAt: new Date(at).toISOString() };
    expect(describeQuota(sample, at - 1)).toMatchObject({
      reset: "scheduled",
      depleted: true,
    });
    expect(describeQuota(sample, at)).toMatchObject({
      reset: "elapsed",
      depleted: true,
    });
    expect(describeQuota({ ...bucket, resetAt: "?" }, at).reset).toBe(
      "missing",
    );
  });

  it("never invents a fraction for unavailable or inconsistent limits", () => {
    for (const [limit, remaining] of [
      [0, 0],
      [0, 5],
      [1, 9],
    ] as const) {
      const view = renderToStaticMarkup(
        <Quota plugin="sample" bucket={{ ...bucket, limit, remaining }} />,
      );
      expect(view).not.toContain("<meter");
      expect(view).not.toContain("Exhausted");
      expect(view).toContain(
        limit ? "Above reported limit" : "Limit unavailable",
      );
    }
  });
});

describe("tracker outbox", () => {
  it("adds tracker counters exactly, excluding conflicts and preserving 64-bit integers", async () => {
    const trackers = await clientFor({
      trackers: [
        {
          pluginId: "a",
          pendingOutboxItems: "9007199254740993",
          failedOutboxItems: "2",
          openConflicts: "19",
        },
        { pluginId: "b", pendingOutboxItems: 2, failedOutboxItems: "3" },
        { pluginId: "c" },
      ],
    }).listSyncStatuses();
    expect(summarizeQueues(trackers)).toEqual({
      pending: 9007199254740995n,
      failed: 5n,
    });
  });

  it("discards personal conflict values even if a server supplies them", async () => {
    const { conflicts } = await clientFor({
      conflicts: [
        {
          conflictId: "c",
          pluginId: "library_sample",
          pluginDisplayName: "Sample Tracker",
          fieldName: "notes",
          localValue: "personal",
          remoteValue: "private",
        },
      ],
    }).listAllSyncConflicts();
    expect(conflicts[0]?.pluginDisplayName).toBe("Sample Tracker");
    expect(conflicts[0]).not.toHaveProperty("localValue");
    expect(conflicts[0]).not.toHaveProperty("remoteValue");
  });

  it("rejects malformed counters instead of silently showing zero", async () => {
    for (const count of [
      "broken",
      "-1",
      "18446744073709551616",
      2.3,
      Number.MAX_SAFE_INTEGER + 1,
    ]) {
      const client = clientFor({ trackers: [{ pendingOutboxItems: count }] });
      await expect(client.listSyncStatuses()).rejects.toThrow(
        "Invalid counter",
      );
    }
  });

  it("distinguishes unavailable and absent queues from empty queues", () => {
    const absent = renderToStaticMarkup(<SyncConflictsPanel trackers={[]} />);
    expect(absent).toContain("No trackers configured");
    const failed = renderToStaticMarkup(<SyncConflictsPanel />);
    expect(failed).toContain("Tracker outbox unavailable");
    expect(absent + failed).not.toContain("0 pending");
    const empty = renderToStaticMarkup(
      <SyncConflictsPanel
        trackers={[
          {
            pluginId: "a",
            pendingOutboxItems: 0,
            failedOutboxItems: 0,
            openConflicts: 0,
          },
        ]}
      />,
    );
    expect(empty).toContain("0 pending");
  });
});

describe("fallback traces", () => {
  const trace: FallbackTrace = {
    traceId: "ABCD-one",
    selectedMode: "DELIVERY_MODE_DIRECT_STREAM",
    selectedSourcePluginId: "source",
    transformWorkerPluginId: "",
    decisions: [],
    evaluatedAt: "",
  };
  const decision = {
    step: "direct",
    candidateId: "media",
    outcome: "rejected",
    reason: "container",
  };
  const traces: FallbackTrace[] = [
    trace,
    {
      ...trace,
      traceId: "abcD-two",
      selectedMode: "DELIVERY_MODE_LOSSLESS_REMUX",
      decisions: [decision, { ...decision, outcome: "selected" }],
    },
    { ...trace, traceId: "other", decisions: [decision] },
  ];

  it("offers distinct observed modes and outcomes from the whole window", () => {
    expect(filterOptions(traces)).toEqual({
      modes: ["DELIVERY_MODE_DIRECT_STREAM", "DELIVERY_MODE_LOSSLESS_REMUX"],
      outcomes: ["rejected", "selected"],
    });
  });

  it("matches a literal partial ID and any exact decision outcome in the selected mode", () => {
    expect(filterTraces(traces, NO_FILTERS)).toEqual(traces);
    expect(filterTraces(traces, { ...NO_FILTERS, traceId: "  bCd " })).toEqual(
      traces.slice(0, 2),
    );
    expect(filterTraces(traces, { ...NO_FILTERS, traceId: ".*" })).toEqual([]);
    const filters = {
      traceId: "abc",
      outcome: "rejected",
      mode: "DELIVERY_MODE_LOSSLESS_REMUX",
    };
    const matches = filterTraces(traces, filters);
    expect(matches).toEqual([traces[1]]);
    expect(matches[0]?.decisions).toHaveLength(2);
    expect(filterTraces(traces, { ...filters, outcome: "reject" })).toEqual([]);
    expect(filterTraces([], filters)).toEqual([]);
  });
});
