import { test, expect } from "@playwright/test";

async function openXuperTV(page) {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
  });
  await expect(page.locator("#xupertv-root .xcat-tv-layout")).toBeVisible();
}

test("XuperTV usa la distribución TV con menú, reproductor y canales argentinos", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1536, height: 691 });
  await openXuperTV(page);

  await expect(page.locator(".xcat-side-nav button")).toHaveCount(7);
  await expect(page.locator(".xcat-side-nav")).toContainText("TV");
  await expect(page.locator(".xcat-side-nav")).toContainText("DESTACADOS");
  await expect(page.locator(".xcat-side-nav")).toContainText("PELÍCULA");
  await expect(page.locator(".xcat-side-nav")).toContainText("SERIES");
  await expect(page.locator(".xcat-side-nav")).toContainText("KIDS");
  await expect(page.locator(".xcat-side-nav")).toContainText("ANIME");
  await expect(page.locator(".xcat-side-nav")).toContainText("EXPLORAR");
  await expect(page.locator(".xcat-brand-tv")).toContainText("knmollpy");
  await expect(page.locator(".xcat-player-frame")).toBeVisible();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator(".xcat-channel-item")).toHaveCount(15);

  await page.route("https://www.youtube.com/embed/live_stream**", route =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><body>stream mock</body></html>" })
  );
  await page.locator('[data-tv-channel="tv-publica"]').click();
  const frame = page.locator(".xcat-player-frame iframe");
  await expect(frame).toBeAttached();
  await expect(frame).toHaveAttribute("src", /UCs231K71Bnu5295_x0MB5Pg/);

  await page.route("https://iptv-org.github.io/iptv/cities/arlpg.m3u", route =>
    route.fulfill({
      status: 200,
      contentType: "audio/x-mpegurl",
      body: '#EXTM3U\n#EXTINF:-1 group-title="Noticias",Canal de prueba La Plata\nhttps://streams.example.test/live/test.m3u8\n'
    })
  );
  await page.locator('[data-load-argentina="laplata"]').first().click();
  await expect(page.locator(".xcat-channel-item").filter({ hasText: "Canal de prueba La Plata" })).toHaveCount(1);

  await page.locator(".xcat-sidebar-connect").click();
  await expect(page.locator("#xcat-source-sheet")).toBeVisible();
  await expect(page.locator("#xcat-xtream-form")).toBeAttached();
  await expect(page.locator("#xcat-m3u-file")).toBeAttached();

  await page.setViewportSize({ width: 390, height: 844 });
  const width = await page.locator(".xcat-tv-layout").evaluate(node => node.scrollWidth);
  const viewport = await page.evaluate(() => document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(viewport + 2);
  expect(pageErrors).toEqual([]);
});

test("XuperTV integra PeliculasFlix y filtra las extensiones no activas de CloudStream", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));

  await page.route("https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json", route =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify([
        { internalName: "DailymotionProvider", name: "DailymotionProvider", description: "Videos Dailymotion", status: 1 },
        { internalName: "InvidiousProvider", name: "InvidiousProvider", description: "Videos Invidious", status: 1 },
        { internalName: "TwitchProvider", name: "TwitchProvider", description: "Directos Twitch", status: 1 },
        { internalName: "YoutubeProvider", name: "YoutubeProvider", description: "YouTube", status: 0 },
        { internalName: "InternetArchiveProvider", name: "InternetArchiveProvider", description: "Excluded provider", status: 1 }
      ])
    })
  );
  await page.route("**/api/xupertv/peliculasflix**", async route => {
    const url = new URL(route.request().url());
    const action = url.searchParams.get("action");
    const result = action === "detail"
      ? {
          id: "mock-film", slug: "mock-film", title: "Película de prueba",
          poster: "https://image.example.test/poster.jpg", synopsis: "Una ficha de prueba.",
          genres: ["Acción"], servers: [{ id: "s1", name: "Directo", language: "Latino", url: "https://pelisflixhd.love/player.html#testid", direct: true }]
        }
      : action === "resolve"
        ? { slug: "mock-film", title: "Película de prueba", url: "https://streams.example.test/movie.mp4", type: "file", server: "Directo" }
        : { items: [{ id: "mock-film", slug: "mock-film", title: "Película de prueba", poster: "https://image.example.test/poster.jpg" }], page: 1, hasMore: false, source: "PeliculasFlix" };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(result) });
  });

  await page.setViewportSize({ width: 1365, height: 768 });
  await openXuperTV(page);
  await page.locator('[data-go-screen="cloudstream"]').click();

  await expect(page.locator(".xcs-unified")).toBeVisible();
  await expect(page.locator(".xcs-media-card").filter({ hasText: "Película de prueba" })).toHaveCount(1);
  await expect(page.locator(".xcs-media-card").filter({ hasText: "Quién Mató a Bruce Lee" })).toHaveCount(1);
  await expect(page.locator(".xcs-provider-card")).toHaveCount(3);
  await expect(page.locator(".xcs-provider-card")).not.toContainText("InternetArchiveProvider");

  await page.evaluate(() => {
    window.__xuperPlay = null;
    window.mediaChafaTV.playUrl = async (url, title, group) => {
      window.__xuperPlay = { url, title, group };
    };
    window.mediaChafaTV.onTracksChanged = () => {};
    window.mediaChafaTV.stop = async () => {};
  });
  await page.locator(".xcs-media-card").filter({ hasText: "Película de prueba" }).locator(".xcs-media-open").click();
  await expect(page.locator("#xcat-detail")).toBeVisible();
  await page.locator("#xcat-detail [data-play-detail]").click();
  await page.waitForFunction(() => Boolean(window.__xuperPlay));
  const playback = await page.evaluate(() => window.__xuperPlay);
  expect(playback.url).toBe("https://streams.example.test/movie.mp4");
  expect(playback.title).toBe("Película de prueba");
  expect(pageErrors).toEqual([]);
});
