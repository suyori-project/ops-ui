import { expect, test } from "@playwright/test";

test("an actual Core outage does not render healthy or zero values", async ({
  page,
}) => {
  await page.goto("http://ops-ui:8090");
  await expect(page.getByTestId("ops-error-banner")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByRole("meter")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Current activity" }),
  ).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Refresh" })).toBeEnabled();
});
