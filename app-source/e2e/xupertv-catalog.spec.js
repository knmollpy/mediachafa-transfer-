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

test("CloudStream muestra sus fuentes oficiales y reproduce archivos licenciados de Internet Archive", async ({ page }) => {
  const plugins = [
    "DailymotionProvider",
    "InternetArchiveProvider",
    "InvidiousProvider",
    "TwitchProvider",
    "YoutubeProvider"
  ].map((internalName, index) => ({
    internalName,
    name: internalName,
    description: "Proveedor oficial de prueba",
    version: index + 1,
    status: 1
  }));

  await page.route("https://raw.githubusercontent.com/recloudstream/extensions/master/repo.json", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({
      name: "Cloudstream providers repository",
      pluginLists: ["https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json"]
    }) })
  );
  await page.route("https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify(plugins) })
  );
  await page.route("https://archive.org/advancedsearch.php**", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({
      response: {
        numFound: 1,
        docs: [{
          identifier: "cloudstream-test-film",
          title: "Película de prueba",
          year: "1930",
          language: "Spanish",
          licenseurl: "https://creativecommons.org/licenses/by/4.0/"
        }]
      }
    }) })
  );
  await page.route("https://archive.org/metadata/cloudstream-test-film", route =>
    route.fulfill({ contentType: "application/json", body: JSON.stringify({
      metadata: {
        title: "Película de prueba",
        licenseurl: "https://creativecommons.org/licenses/by/4.0/"
      },
      files: [{ name: "pelicula-prueba.mp4", source: "original", format: "MPEG4" }]
    }) })
  );

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
  });

  await page.locator('[data-go-screen="cloudstream"]').click();
  await expect(page.locator(".xcs-plugin-card")).toHaveCount(5);
  await expect(page.locator(".xcs-archive-card")).toHaveCount(1);
  await expect(page.locator(".xcs-archive-card strong")).toHaveText("Película de prueba");

  await page.evaluate(() => {
    window.__cloudStreamTestPlayback = null;
    window.mediaChafaTV.playUrl = async (url, title, group) => {
      window.__cloudStreamTestPlayback = { url, title, group };
    };
    window.mediaChafaTV.onTracksChanged = () => {};
    window.mediaChafaTV.stop = async () => {};
  });
  await page.locator('[data-ia-play="cloudstream-test-film"]').click();
  await page.waitForFunction(() => Boolean(window.__cloudStreamTestPlayback));
  const playback = await page.evaluate(() => window.__cloudStreamTestPlayback);
  expect(playback.url).toBe("https://archive.org/download/cloudstream-test-film/pelicula-prueba.mp4");
  expect(playback.title).toBe("Película de prueba");
  await expect(page.locator("#xcat-player")).toBeVisible();
});
