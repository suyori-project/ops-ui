import { expect, test } from "@playwright/test";

test("Core restart recovers quotas and preserves queue and trace history", async ({
  page,
}) => {
  await page.goto("http://ops-ui:8090");
  await expect(
    page.getByRole("meter", { name: /library_anilist/ }),
  ).toHaveAttribute("value", "27");
  await expect(page.getByTestId("ops-partial-warning")).toHaveCount(0);
  await page.getByRole("tab", { name: "Sync & Conflicts" }).click();
  await expect(page.getByText("3 pending")).toBeVisible();
  await expect(page.getByText("1 failed")).toBeVisible();
  await page.getByRole("tab", { name: "Playback Traces" }).click();
  await expect(page.getByText("3 of 3 traces")).toBeVisible();
});
