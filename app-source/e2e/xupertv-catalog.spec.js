import { test, expect } from "@playwright/test";

async function openXuperTV(page) {
  await page.route("https://iptv-org.github.io/iptv/**", route => {
    const path = new URL(route.request().url()).pathname;
    const name = path.includes("arlpg") ? "Canal local de prueba" : "Canal de prueba comunitario";
    const group = path.includes("arlpg") ? "La Plata" : "Noticias";
    return route.fulfill({
      status: 200,
      contentType: "audio/x-mpegurl",
      body: '#EXTM3U\n#EXTINF:-1 group-title="' + group + '",' + name + '\nhttps://streams.example.test/live/test.m3u8\n'
    });
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
    document.querySelector("#tv-panel")?.classList.remove("hidden");
    document.querySelector("#files-tab")?.classList.remove("active");
    document.querySelector("#tv-tab")?.classList.add("active");
  });
  await expect(page.locator("#xupertv-root .xcat-tv-layout")).toBeVisible();
}

test("XuperTV usa el diseño negro de XUPER TV y listas IPTV regionales", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1536, height: 691 });
  await openXuperTV(page);

  await expect(page.locator(".xcat-side-nav button")).toHaveCount(7);
  for (const label of ["TV", "DESTACADOS", "PELÍCULA", "SERIES", "KIDS", "ANIME", "EXPLORAR"]) {
    await expect(page.locator(".xcat-side-nav")).toContainText(label);
  }
  await expect(page.locator(".xcat-brand-tv strong")).toHaveText("UPER");
  await expect(page.locator(".xcat-brand-tv small")).toHaveText("TV");
  await expect(page.locator(".xcat-xuper-mark")).toHaveText("X");
  await expect(page.locator(".xcat-owner-pill")).toBeHidden();
  await expect(page.locator(".xcat-player-frame")).toBeVisible();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator(".xcat-system-status")).toBeVisible();
  await expect(page.locator("#xcat-system-clock")).toHaveText(/[0-2]\d:[0-5]\d/);
  await expect(page.locator("#xcat-network-label")).not.toBeEmpty();
  await expect(page.locator("#xcat-wifi-bars")).toBeVisible();
  await expect(page.locator('[data-system-action="accessibility"]')).toBeVisible();
  await expect(page.locator(".xcat-system-exit")).toBeVisible();
  expect(await page.locator(".xcat-topbar").evaluate(node => getComputedStyle(node).position)).toBe("absolute");
  expect(await page.locator(".xcat-tv-layout").evaluate(node => getComputedStyle(node).display)).toBe("grid");
  await expect(page.locator(".xcat-channel-item")).toHaveCount(5);
  await expect(page.locator('[data-tv-channel="canal10cordoba"]')).toBeVisible();
  for (const id of ["canal26", "deportv", "unlp"]) {
    await expect(page.locator('[data-tv-channel="' + id + '"]')).toBeVisible();
  }
  await expect(page.locator(".xcat-channel-item").filter({ hasText: "Canal de prueba comunitario" })).toHaveCount(1);
  await expect(page.locator(".xcat-channel-tools button")).toHaveCount(10);
  await expect(page.locator(".xcat-channel-tools")).toContainText("La Plata");
  await expect(page.locator(".xcat-channel-tools")).toContainText("Latinoamérica");

  await page.route("https://iptv-org.github.io/iptv/countries/ar.m3u", route =>
    route.fulfill({
      status: 200,
      contentType: "audio/x-mpegurl",
      body: '#EXTM3U\n#EXTINF:-1 group-title="Noticias",Canal de prueba comunitario\nhttps://streams.example.test/live/test.m3u8\n'
    })
  );
  await page.locator('[data-load-argentina="argentina"]').click();
  await expect(page.locator(".xcat-channel-item").filter({ hasText: "Canal de prueba comunitario" })).toHaveCount(1);

  await page.route("https://iptv-org.github.io/iptv/cities/arlpg.m3u", route =>
    route.fulfill({
      status: 200,
      contentType: "audio/x-mpegurl",
      body: '#EXTM3U\n#EXTINF:-1 group-title="La Plata",Canal local de prueba\nhttps://streams.example.test/laplata.m3u8\n'
    })
  );
  await page.locator('[data-load-argentina="laplata"]').click();
  await expect(page.locator(".xcat-channel-item").filter({ hasText: "Canal local de prueba" })).toHaveCount(1);

  await expect(page.locator(".xcat-sidebar-connect")).toHaveCount(0);
  await expect(page.locator("#xcat-source-sheet")).toBeAttached();

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".xcat-rotate-hint")).toBeHidden();
  const width = await page.locator(".xcat-tv-layout").evaluate(node => node.scrollWidth);
  const viewport = await page.evaluate(() => document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(viewport + 2);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(".xcat-rotate-hint")).toBeHidden();
  const landscapeColumns = await page.locator(".xcat-tv-layout").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length);
  expect(landscapeColumns).toBe(3);
  await page.locator(".xcat-system-exit").click();
  await expect(page.locator("#tv-panel")).toHaveClass(/hidden/);
  expect(pageErrors).toEqual([]);
});

test("knmollpy muestra fichas y opciones de reproducción en horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.locator('[data-go-screen="movies"]').click();
  await page.locator('[data-open-item="movie:free-filmix-black-dragon"]').click();

  await expect(page.locator("#xcat-detail")).toBeVisible();
  await expect(page.locator("#xcat-detail-audio")).toBeVisible();
  await expect(page.locator("#xcat-detail-subtitles")).toBeVisible();
  await expect(page.locator("#xcat-detail-buffer")).toBeVisible();
  const layout=await page.locator("#xcat-detail").evaluate(node=>({
    display:getComputedStyle(node).display,
    columns:getComputedStyle(node).gridTemplateColumns
  }));
  expect(layout.display).toBe("grid");
  expect(layout.columns.split(" ").length).toBe(2);

  await page.locator("#xcat-detail-audio").selectOption("es-419");
  await page.locator("#xcat-detail-subtitles").selectOption("es");
  await page.locator("#xcat-detail-buffer").selectOption("compatibility");
  await page.locator("#xcat-detail [data-play-detail]").click();
  const channelRailBeforeMovie = await page.locator(".xcat-channel-rail").elementHandle();
  const shellBeforeMovie = await page.locator(".xcat-tv-layout").elementHandle();
  const officialEmbed = page.locator(".xcat-player-frame iframe.xcat-official-embed");
  await expect(officialEmbed).toBeAttached();
  await expect(officialEmbed).toHaveAttribute("src", /controls=0/);
  await expect(page.locator("#xcat-player-controls")).toBeVisible();
  await expect(page.locator("#xupertv-root")).not.toHaveClass(/is-video-fullscreen/);
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => node.parentElement.id)).toBe("tv-panel");
  expect(await page.locator(".xcat-sidebar").evaluate(node => getComputedStyle(node).display)).not.toBe("none");
  expect(await page.locator(".xcat-channel-rail").evaluate(node => getComputedStyle(node).display)).not.toBe("none");
  await expect(page.locator(".xcat-immersive-exit")).toBeHidden();
  expect(await channelRailBeforeMovie.evaluate(node=>node===document.querySelector(".xcat-channel-rail"))).toBe(true);
  expect(await shellBeforeMovie.evaluate(node=>node===document.querySelector(".xcat-tv-layout"))).toBe(true);
  await page.locator("[data-close-player]").click({force:true});
  await expect(page.locator("#xcat-content")).toBeVisible();
  expect(await channelRailBeforeMovie.evaluate(node=>node===document.querySelector(".xcat-channel-rail"))).toBe(true);
});
test("XuperTV mantiene TV en primer plano y solo sale con el botón Volver a MediaChafa", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.evaluate(() => {
    window.__livePlayback = null;
    window.mediaChafaTV.playUrl = async (url, title, group) => {
      window.__livePlayback = { url, title, group };
    };
    window.mediaChafaTV.stop = async () => {};
  });
  await page.locator('[data-tv-channel="unlp"]').click();
  await page.waitForFunction(() => Boolean(window.__livePlayback));
  const playback = await page.evaluate(() => window.__livePlayback);
  expect(playback.url).toBe("https://stratus.stream.cespi.unlp.edu.ar/hls/tvunlp.m3u8");
  await expect(page.locator("#xupertv-root")).not.toHaveClass(/is-video-fullscreen/);
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => node.parentElement.id)).toBe("tv-panel");
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator("#files-tab")).not.toHaveClass(/active/);
  await page.locator(".xcat-system-exit").click();
  await expect(page.locator("#tv-panel")).toHaveClass(/hidden/);
  await expect(page.locator("#files-tab")).toHaveClass(/active/);
});

test("XuperTV guarda y reproduce embeds autorizados de MP4Upload y UPnShare", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1365, height: 768 });
  await openXuperTV(page);
  await page.locator('[data-go-screen="cloudstream"]').click();

  await expect(page.locator("#xcat-user-media-form")).toBeVisible();
  await page.locator("#xcat-user-media-title").fill("Anime de prueba");
  await page.locator("#xcat-user-media-server").selectOption("MP4Upload");
  await page.locator("#xcat-user-media-language").selectOption("Español subtitulado");
  await page.locator("#xcat-user-media-url").fill("https://www.mp4upload.com/embed-test123.html");
  await page.locator("#xcat-user-media-form button[type=submit]").click();

  await expect(page.locator(".xcs-user-card")).toContainText("Anime de prueba");
  await expect(page.locator(".xcs-user-card")).toContainText("MP4Upload");
  await page.locator("[data-user-media-play]").click();
  await expect(page.locator(".xcat-player-frame iframe.xcat-official-embed")).toHaveAttribute(
    "src",
    "https://www.mp4upload.com/embed-test123.html"
  );
  await expect(page.locator("#xt-now-subtitle")).toContainText("Español subtitulado");
  await page.locator("[data-close-player]").click({force:true});
  await expect(page.locator("#xcat-user-media-form")).toBeVisible();

  await page.locator("#xcat-user-media-title").fill("Video doblado");
  await page.locator("#xcat-user-media-server").selectOption("UPnShare");
  await page.locator("#xcat-user-media-language").selectOption("Español doblado");
  await page.locator("#xcat-user-media-url").fill("https://upnshare.com/embed/authorized-video");
  await page.locator("#xcat-user-media-form button[type=submit]").click();
  await expect(page.locator("#xcat-user-media-error")).toBeEmpty();
  await expect(page.locator(".xcs-user-card").filter({hasText:"Video doblado"})).toContainText("UPnShare");

  await page.locator('[data-user-media-remove]').first().click();
  await expect(page.locator(".xcs-user-card")).toHaveCount(1);
  await page.locator('[data-user-media-remove]').first().click();
  await expect(page.locator(".xcs-user-card")).toHaveCount(0);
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
  await expect(page.locator(".xcs-provider-card").filter({hasText:"InternetArchiveProvider"})).toHaveCount(0);

  await page.locator("#xcat-user-media-title").fill("Video propio de prueba");
  await page.locator("#xcat-user-media-server").selectOption("MP4Upload");
  await page.locator("#xcat-user-media-language").selectOption("Español subtitulado");
  await page.locator("#xcat-user-media-url").fill("https://www.mp4upload.com/embed-test123.html");
  await page.locator("#xcat-user-media-form button[type=submit]").click();
  await expect(page.locator(".xcs-user-card")).toContainText("Video propio de prueba");
  await page.locator("[data-user-media-play]").click();
  await expect(page.locator(".xcat-player-frame iframe.xcat-official-embed")).toHaveAttribute(
    "src",
    "https://www.mp4upload.com/embed-test123.html"
  );
  await expect(page.locator("#xt-now-subtitle")).toContainText("Español subtitulado");
  await page.locator("[data-close-player]").click({force:true});
  await expect(page.locator(".xcs-unified")).toBeVisible();
  await page.locator("[data-user-media-remove]").click();
  await expect(page.locator(".xcs-user-card")).toHaveCount(0);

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



test("XuperTV inicia Canal 10 Córdoba dentro de MediaChafa y conserva el catálogo lateral", async ({ page }) => {
  await page.setViewportSize({ width: 1365, height: 768 });
  await openXuperTV(page);
  await page.evaluate(() => window.mediaChafaXuperTV.setActive(true));
  const iframe = page.locator(".xcat-player-frame iframe.xcat-official-embed");
  await expect(iframe).toBeAttached();
  await expect(iframe).toHaveAttribute("src", /live_stream.*channel=UCUzonpa3XKurQVycdMY70XQ/);
  await expect(iframe).toHaveAttribute("src", /controls=0/);
  await expect(page.locator('[data-tv-channel="canal10cordoba"]')).toHaveClass(/active/);
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator("#xcat-player-controls")).toBeVisible();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => node.parentElement.id)).toBe("tv-panel");
  await expect(page.locator("#xupertv-root")).not.toHaveClass(/is-video-fullscreen/);
  expect(await page.locator("#xt-video").count()).toBe(0);
});


test("XuperTV cambia de canal sin reconstruir el entorno ni mover la lista lateral", async ({ page }) => {
  await page.setViewportSize({width:1536,height:691});
  await openXuperTV(page);
  await page.evaluate(() => {
    window.mediaChafaTV.stop = async () => {};
    window.mediaChafaTV.playUrl = async (url,title,group) => { window.__lastXuperPlay={url,title,group}; };
    window.mediaChafaXuperTV.setActive(true);
  });
  const rail=await page.locator(".xcat-channel-rail").elementHandle();
  const shell=await page.locator(".xcat-tv-layout").elementHandle();
  await page.locator('[data-tv-channel="unlp"]').click();
  await expect.poll(()=>page.evaluate(()=>window.__lastXuperPlay&&window.__lastXuperPlay.title)).toBe("TV Universidad · UNLP");
  expect(await rail.evaluate(node=>node===document.querySelector(".xcat-channel-rail"))).toBe(true);
  expect(await shell.evaluate(node=>node===document.querySelector(".xcat-tv-layout"))).toBe(true);
  await expect(page.locator('[data-tv-channel="unlp"]')).toHaveClass(/active/);
  await page.locator("[data-close-player]").click({force:true});
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator("#xcat-content")).toBeVisible();
  expect(await rail.evaluate(node=>node===document.querySelector(".xcat-channel-rail"))).toBe(true);
});

test("XuperTV usa MPEG-TS para señales Xtream .ts en lugar de reproducir sólo audio", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.evaluate(() => {
    window.__mpegtsTest = { source: null, attached: false, loaded: false };
    window.mpegts = {
      Events: { ERROR: "error" },
      isSupported: () => true,
      createPlayer(source) {
        window.__mpegtsTest.source = source;
        return {
          attachMediaElement(video) { window.__mpegtsTest.attached = video.id === "xt-video"; },
          load() { window.__mpegtsTest.loaded = true; },
          on() {},
          pause() {},
          unload() {},
          detachMediaElement() {},
          destroy() {}
        };
      }
    };
    HTMLMediaElement.prototype.play = function() {
      window.__mpegtsTest.videoPlayCalled = true;
      return Promise.resolve();
    };
  });
  await page.evaluate(() => window.mediaChafaTV.playUrl(
    "https://iptv.example.test/live/user/pass/12345.ts",
    "Canal MPEG-TS de prueba",
    "En vivo"
  ));
  await page.waitForFunction(() => window.__mpegtsTest.loaded);
  const playback = await page.evaluate(() => window.__mpegtsTest);
  expect(playback.source.type).toBe("mpegts");
  expect(playback.source.isLive).toBe(true);
  expect(playback.source.url).toBe("https://iptv.example.test/live/user/pass/12345.ts");
  expect(playback.attached).toBe(true);
  expect(playback.videoPlayCalled).toBe(true);
});
