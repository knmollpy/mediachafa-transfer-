import { test, expect } from "@playwright/test";

test("XuperTV abre un catálogo pensado para móvil", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#xupertv-root .xcat-app", { timeout: 10000 });

  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
  });

  await expect(page.locator(".xcat-header")).toBeVisible();
  await expect(page.locator("#xcat-search")).toBeVisible();
  await expect(page.locator(".xcat-bottom-nav")).toBeVisible();
  await expect(page.locator(".xcat-hero")).toBeAttached();
  await expect(page.locator(".xcat-connect-button")).toBeVisible();

  await page.locator(".xcat-connect-button").click();
  await expect(page.locator("#xcat-source-sheet")).toBeVisible();
  await expect(page.locator("#xcat-xtream-form")).toBeAttached();
  await expect(page.locator("#xcat-m3u-file")).toBeAttached();

  const layout = await page.evaluate(() => {
    const app = document.querySelector(".xcat-app");
    return {
      viewport: document.documentElement.clientWidth,
      width: app?.scrollWidth || 0,
      columns: getComputedStyle(document.querySelector(".xcat-grid") || document.body).gridTemplateColumns
    };
  });
  expect(layout.width).toBeLessThanOrEqual(layout.viewport + 2);
  expect(pageErrors, "El catálogo no debe lanzar excepciones JavaScript").toEqual([]);
});
