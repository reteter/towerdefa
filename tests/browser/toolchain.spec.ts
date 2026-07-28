import { expect, test } from "@playwright/test";

test("runs the test build in Chromium", async ({ browserName, page }) => {
  expect(browserName).toBe("chromium");

  await page.goto("/");

  await expect(page).toHaveTitle("Tower Defense");
  await expect(page.locator("html")).toHaveAttribute("data-build-mode", "test");
  await expect(page.getByRole("main")).toHaveText("Tower Defense");
});
