import { test, expect } from "@playwright/test";

test("XuperTV abre un catálogo pensado para móvil", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });

  // Simulate the authenticated owner opening the XuperTV tab before checking
  // visibility; the main app and its panels are hidden on the public login page.
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
  });

  await expect(page.locator("#xupertv-root .xcat-app")).toBeVisible();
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

test("XuperTV unifica las vistas previas y valida los videos antes de reproducir", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.route("**/api/xupertv/catalog**", async route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("action") === "resolve") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "cloudstream-test-film",
          title: "Película de prueba",
          streamUrl: "https://archive.org/download/cloudstream-test-film/pelicula-prueba.mp4",
          durationSeconds: 5400,
          runtime: "1 h 30 min",
          licenseLabel: "CC BY 4.0",
          fileSize: 640000000,
          format: "MPEG4"
        })
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        total: 1,
        page: 1,
        hasMore: false,
        verified: 1,
        items: [{
          id: "cloudstream-test-film",
          title: "Película de prueba",
          year: "1930",
          language: "Spanish",
          runtime: "1 h 30 min",
          durationSeconds: 5400,
          description: "Video completo de prueba.",
          licenseLabel: "CC BY 4.0",
          poster: "https://archive.org/services/img/cloudstream-test-film",
          pageUrl: "https://archive.org/details/cloudstream-test-film"
        }]
      })
    });
  });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
  });

  await page.locator('[data-go-screen="cloudstream"]').click();
  await expect(page.locator(".xcs-unified")).toBeVisible();
  await expect(page.locator(".xcs-media-card").filter({ hasText: "Película de prueba" })).toHaveCount(1);
  await expect(page.locator(".xcs-media-card").filter({ hasText: "Quién Mató a Bruce Lee" })).toHaveCount(1);
  await expect(page.locator(".xcs-plugin-card")).toHaveCount(0);

  await page.evaluate(() => {
    window.__cloudStreamTestPlayback = null;
    window.mediaChafaTV.playUrl = async (url, title, group, options) => {
      window.__cloudStreamTestPlayback = { url, title, group, options };
    };
    window.mediaChafaTV.onTracksChanged = () => {};
    window.mediaChafaTV.stop = async () => {};
  });
  await page.locator('[data-cloud-play="movie:archive:cloudstream-test-film"]').click();
  await page.waitForFunction(() => Boolean(window.__cloudStreamTestPlayback));
  const playback = await page.evaluate(() => window.__cloudStreamTestPlayback);
  expect(playback.url).toBe("https://archive.org/download/cloudstream-test-film/pelicula-prueba.mp4");
  expect(playback.title).toBe("Película de prueba");
  expect(playback.options.minimumDurationSeconds).toBe(180);
  await expect(page.locator("#xcat-player")).toBeVisible();
  expect(pageErrors).toEqual([]);
});
