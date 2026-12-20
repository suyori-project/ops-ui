import { expect, test } from "@playwright/test";

const ui = "http://ops-ui:8090";
const ops = "/suyori.ops.v1.OpsService/";
const methods = [
  "GetSystemOverview",
  "GetInfrastructureStatus",
  "ListPluginStatuses",
  "ListSyncStatuses",
  "ListAllSyncConflicts",
  "ListPlaybackTraces",
  "GetEffectiveConfig",
];
const tab = (page, name) => page.getByRole("tab", { name });

test("only seven read-only methods reach the isolated proxy", async ({
  page,
  request,
}) => {
  expect((await request.get(ui + "/healthz")).status()).toBe(200);
  expect((await request.get(ui + ops + "GetSystemOverview")).status()).toBe(
    405,
  );
  expect((await request.post(ui + ops + "GetUnknown")).status()).toBe(404);
  expect(
    (await request.post(ui + "/suyori.other.v1.Service/GetStatus")).status(),
  ).toBe(404);

  const calls = [];
  page.on("request", (req) => {
    if (req.resourceType() === "fetch" || req.resourceType() === "xhr") {
      calls.push(req.method() + " " + req.url());
    }
  });
  await page.goto(ui);
  await expect(
    page.getByRole("heading", { name: "System overview" }),
  ).toBeVisible();
  await expect(page.getByTestId("ops-partial-warning")).toHaveCount(0);
  await expect(page.getByTestId("ops-error-banner")).toHaveCount(0);
  await expect(page.getByText("Suyori Ops")).toBeVisible();
  await expect(page.getByText("Read only")).toBeVisible();
  await expect(
    page.getByRole("row").filter({ hasText: "outbox_queue" }),
  ).toContainText("durable=true");
  await tab(page, "Overview").focus();
  await page.keyboard.press("End");
  await expect(tab(page, "Effective Config")).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await expect(page.getByLabel("Redacted YAML configuration")).toBeVisible();
  await expect(
    page.locator("input,select,textarea,[contenteditable]"),
  ).toHaveCount(0);
  expect(calls.sort()).toEqual(
    methods.map((method) => "POST " + ui + ops + method).sort(),
  );
});

test("published plugins report quotas, a provider 429 and an absent bucket", async ({
  page,
}) => {
  await page.goto(ui);
  await page.getByRole("button", { name: "All plugins" }).click();
  const row = (id) =>
    page.getByRole("row").filter({ has: page.getByText(id, { exact: true }) });
  const library = row("library_anilist");
  await expect(library).toContainText("Healthy");
  await expect(library.getByRole("meter")).toHaveAttribute("value", "27");
  await expect(library.getByRole("meter")).toHaveAttribute("max", "90");
  await expect(library).toContainText("27 / 90 remaining");
  await expect(library).toContainText(/Resets.*UTC/);

  const metadata = row("metadata_anilist");
  await expect(metadata).toContainText(/DEGRADED/i);
  await expect(metadata).toContainText("Exhausted");
  await expect(metadata.getByRole("meter")).toHaveAttribute("value", "0");
  await expect(metadata).toContainText("0 / 90 remaining");
  await expect(row("source_http")).toContainText("No quota reported");
});

test("a partial failure clears old counts, preserves other panels and recovers", async ({
  page,
}) => {
  await page.goto(ui);
  await page.getByRole("button", { name: "Inspect queues" }).click();
  const outbox = page.getByRole("region", { name: "Tracker outbox" });
  await expect(outbox).toContainText("3 pending");
  await expect(outbox).toContainText("1 failed");
  const cells = outbox
    .getByRole("row")
    .filter({ hasText: "library_anilist" })
    .getByRole("cell");
  await expect(cells.nth(0)).toHaveText("3");
  await expect(cells.nth(1)).toHaveText("1");
  await expect(cells.nth(2)).toHaveText("1");

  // Drop one browser request. Do not replace any OpsService response.
  await page.route("**/ListSyncStatuses", (route) => route.abort(), {
    times: 1,
  });
  const refresh = page.getByRole("button", { name: "Refresh" });
  await refresh.click();
  await expect(page.getByTestId("ops-partial-warning")).toContainText(
    "Sync Queues",
  );
  await expect(outbox).toHaveCount(0);
  await expect(page.getByText(/Tracker outbox unavailable/)).toBeVisible();
  await expect(page.getByText("progress_count")).toBeVisible();
  await refresh.click();
  await expect(outbox).toContainText("3 pending");
  await expect(page.getByTestId("ops-partial-warning")).toHaveCount(0);
});

test("trace filters compose locally and expose the full decision sequence", async ({
  page,
}) => {
  let requests = 0;
  page.on("request", (req) => {
    if (req.url().endsWith("/ListPlaybackTraces")) ++requests;
  });
  await page.goto(ui);
  await tab(page, "Playback Traces").click();
  const id = page.getByRole("searchbox", { name: "Trace ID" });
  const mode = page.getByRole("combobox", { name: "Delivery mode" });
  const outcome = page.getByRole("combobox", { name: "Outcome" });
  await expect(page.getByText("3 of 3 traces")).toBeVisible();
  await mode.selectOption({ label: "Lossless Remux" });
  await expect(page.getByText("2 of 3 traces")).toBeVisible();
  await id.fill(" AABB ");
  await expect(page.getByText("1 of 3 traces")).toBeVisible();
  await outcome.selectOption("rejected");
  await page.getByText(/aabb0002/).click();
  await expect(page.getByText("Container unsupported")).toBeVisible();
  await expect(page.getByText("Preserve original streams")).toBeVisible();
  await id.clear();
  await expect(page.getByText("1 of 3 traces")).toBeVisible();
  await mode.selectOption({ label: "Direct Stream" });
  await expect(page.getByText(/No matching traces/)).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(page.getByText("3 of 3 traces")).toBeVisible();
  expect(requests).toBe(1);
});

test("narrow screens keep every tab and the trace controls reachable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(ui);
  await expect(
    page.getByRole("heading", { name: "System overview" }),
  ).toBeVisible();
  for (const section of await page.getByRole("tab").all()) {
    await section.click();
    await expect(section).toHaveAttribute("aria-selected", "true");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
    for (const table of await page.getByRole("table").all()) {
      expect(await table.evaluate((t) => t.scrollWidth <= t.clientWidth)).toBe(
        true,
      );
    }
  }
  await tab(page, "Playback Traces").click();
  await page.getByRole("searchbox").fill("CCDD");
  await expect(page.getByText("1 of 3 traces")).toBeVisible();
});
