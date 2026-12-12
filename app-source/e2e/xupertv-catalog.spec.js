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

test("Xuper TV FCZ muestra las secciones del APK y mantiene la TV regional", async ({ page }) => {
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 1536, height: 691 });
  await openXuperTV(page);

  await expect(page.locator(".xcat-side-nav button")).toHaveCount(19);
  for (const label of ["INICIO", "DESTACADOS", "NOVEDADES", "RANKING", "TV EN VIVO", "TODO", "PELÍCULAS", "SERIES", "ANIME", "INFANTIL", "DOCS", "DEPORTES", "MÚSICA", "3D", "UHD", "ESPECIALES", "GRATIS", "MI LISTA", "EXPLORAR"]) {
    await expect(page.locator(".xcat-side-nav")).toContainText(label);
  }
  await expect(page.locator(".xcat-brand-tv strong")).toHaveText("XUPER");
  await expect(page.locator(".xcat-brand-tv small")).toHaveText("MEDIA CHAFA");
  await expect(page.locator(".xcat-owner-pill")).toHaveText("knmollpy");
  await expect(page.locator(".xcat-player-frame")).toBeVisible();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await page.locator('[data-go-screen="live"]').click();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator(".xcat-system-status")).toBeVisible();
  await expect(page.locator("#xcat-system-clock")).toHaveText(/[0-2]\d:[0-5]\d/);
  await expect(page.locator("#xcat-network-label")).not.toBeEmpty();
  await expect(page.locator("#xcat-wifi-bars")).toBeVisible();
  await expect(page.locator('[data-system-action="accessibility"]')).toBeVisible();
  await expect(page.locator(".xcat-system-exit")).toBeVisible();
  expect(await page.locator(".xcat-fcz-header").evaluate(node => getComputedStyle(node).display)).toBe("grid");
  expect(await page.locator(".xcat-tv-layout").evaluate(node => getComputedStyle(node).display)).toBe("grid");
  await expect(page.locator(".xcat-channel-item")).toHaveCount(4);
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
  await expect(page.locator(".xcat-side-nav")).toBeVisible();
  const width = await page.locator(".xcat-tv-layout").evaluate(node => node.scrollWidth);
  const viewport = await page.evaluate(() => document.documentElement.clientWidth);
  expect(width).toBeLessThanOrEqual(viewport + 2);
  await page.setViewportSize({ width: 844, height: 390 });
  await expect(page.locator(".xcat-fcz-nav")).toBeVisible();
  const landscapeColumns = await page.locator(".xcat-tv-layout").evaluate(node => getComputedStyle(node).gridTemplateColumns.split(" ").length);
  expect(landscapeColumns).toBe(2);
  await page.locator(".xcat-system-exit").click();
  await expect(page.locator("#tv-panel")).toHaveClass(/hidden/);
  expect(pageErrors).toEqual([]);
});

test("knmollpy muestra fichas y opciones de reproducción en horizontal", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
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
  const iframe=page.locator(".xcat-player-frame iframe.xcat-official-embed");
  const fullscreenButton=page.locator(".xcat-player-frame > .xcat-player-fullscreen");
  await expect(iframe).toBeAttached();
  await expect(fullscreenButton).toBeVisible();
  const embedUrl=await iframe.getAttribute("src");
  expect(new URL(embedUrl).searchParams.get("fs")).toBe("0");
  await expect(iframe).not.toHaveAttribute("allowfullscreen", "");
  await fullscreenButton.click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => node.classList.contains("is-video-fullscreen"))).toBe(true);
  await expect(page.locator(".xcat-fcz-header")).toBeHidden();
  await expect(page.locator(".xcat-channel-rail")).toBeHidden();
  await expect(iframe).toBeAttached();
  const videoViewport=await page.evaluate(()=>({width:window.innerWidth,height:window.innerHeight}));
  const videoRect=await iframe.evaluate(node=>{const r=node.getBoundingClientRect();return {width:r.width,height:r.height};});
  expect(Math.abs(videoRect.width-videoViewport.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(videoRect.height-videoViewport.height)).toBeLessThanOrEqual(2);
  const returnButton=page.locator("#xupertv-root > .xcat-immersive-exit");
  await expect(returnButton).toBeVisible();
  await expect(returnButton).toHaveText("×");
  const closeRect=await returnButton.evaluate(node=>{
    const r=node.getBoundingClientRect();
    return {width:r.width,height:r.height,right:innerWidth-r.right,top:r.top};
  });
  expect(closeRect.width).toBeLessThanOrEqual(32);
  expect(closeRect.height).toBeLessThanOrEqual(32);
  expect(closeRect.right).toBeLessThanOrEqual(12);
  expect(closeRect.top).toBeLessThanOrEqual(12);
  await returnButton.click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => !node.classList.contains("is-video-fullscreen"))).toBe(true);
  await expect(page.locator(".xcat-fcz-header")).toBeVisible();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(iframe).toBeAttached();
  await expect(page.locator(".xcat-immersive-exit")).toHaveCount(0);
  await expect(page.locator("#tv-panel")).not.toHaveClass(/hidden/);
});
test("XuperTV mantiene TV en primer plano y el video ampliado vuelve a la interfaz sin detenerse", async ({ page }) => {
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
  const playbackUrl = new URL(playback.url);
  expect(playbackUrl.pathname).toBe("/api/xupertv/stream");
  expect(playbackUrl.searchParams.get("url")).toBe("https://stratus.stream.cespi.unlp.edu.ar/hls/tvunlp.m3u8");
  await expect(page.locator("#xupertv-root .xcat-tv-layout")).toBeVisible();
  await expect(page.locator(".xcat-fcz-header")).toBeVisible();
  await page.locator('[data-go-screen="live"]').click();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator(".xcat-player-frame > .xcat-player-fullscreen")).toBeVisible();
  await page.locator(".xcat-player-frame > .xcat-player-fullscreen").click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => node.classList.contains("is-video-fullscreen"))).toBe(true);
  await expect(page.locator(".xcat-fcz-header")).toBeHidden();
  await expect(page.locator(".xcat-channel-rail")).toBeHidden();
  const returnButton = page.locator("#xupertv-root > .xcat-immersive-exit");
  await expect(returnButton).toBeVisible();
  await returnButton.click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(node => !node.classList.contains("is-video-fullscreen"))).toBe(true);
  await expect(page.locator("#xcat-player")).toHaveClass(/is-playing/);
  await expect(page.locator(".xcat-fcz-header")).toBeVisible();
  await expect(page.locator(".xcat-channel-rail")).toBeVisible();
  await expect(page.locator("#xupertv-root > .xcat-immersive-exit")).toHaveCount(0);
  await expect(page.locator("#xupertv-root > .xcat-fullscreen-return")).toHaveCount(0);
  expect(await page.evaluate(() => window.__livePlayback)).not.toBeNull();
  await expect(page.locator("#xcat-player")).toHaveClass(/is-playing/);
  await expect(page.locator("#files-tab")).not.toHaveClass(/active/);
  await page.locator("#xcat-player [data-close-player]").click();
  await expect(page.locator("#tv-panel")).not.toHaveClass(/hidden/);
  await expect(page.locator("#xcat-player")).toHaveClass(/is-idle/);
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

  await page.locator('[data-go-screen="cloudstream"]').click();
  await page.locator("#xcat-user-media-title").fill("Video doblado");
  await page.locator("#xcat-user-media-server").selectOption("UPnShare");
  await page.locator("#xcat-user-media-language").selectOption("Español doblado");
  await page.locator("#xcat-user-media-url").fill("https://upnshare.com/embed/authorized-video");
  await page.locator("#xcat-user-media-form button[type=submit]").click();
  await expect(page.locator(".xcs-user-card")).toContainText("Video doblado");
  await expect(page.locator(".xcs-user-card")).toContainText("UPnShare");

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
  await expect(page.locator(".xcs-provider-card")).not.toContainText("InternetArchiveProvider");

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


test("XuperTV video fullscreen llena el marco y muestra solo una X pequeña para volver", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.evaluate(() => {
    const root = document.querySelector("#xupertv-root");
    const player = root?.querySelector("#xcat-player");
    player?.classList.remove("is-idle");
    player?.classList.add("is-playing");
  });
  const expand = page.locator(".xcat-player-frame > .xcat-player-fullscreen");
  await expect(expand).toBeVisible();
  await expand.click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(el => el.classList.contains("is-video-fullscreen"))).toBe(true);
  const geometry = await page.evaluate(() => {
    const rect = el => {
      const r = el.getBoundingClientRect();
      return { width: r.width, height: r.height };
    };
    return {
      viewport: { width: innerWidth, height: innerHeight },
      frame: rect(document.querySelector(".xcat-player-frame")),
      video: rect(document.querySelector(".xcat-player-frame > video"))
    };
  });
  expect(Math.abs(geometry.frame.width - geometry.viewport.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.frame.height - geometry.viewport.height)).toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.video.width - geometry.viewport.width)).toBeLessThanOrEqual(2);
  expect(Math.abs(geometry.video.height - geometry.viewport.height)).toBeLessThanOrEqual(2);
  const close = page.locator(".xcat-immersive-exit");
  await expect(close).toHaveText("×");
  await expect(close).toBeVisible();
  const closeSize = await close.evaluate(el => {
    const r = el.getBoundingClientRect();
    return { width: r.width, height: r.height, right: innerWidth-r.right };
  });
  expect(closeSize.width).toBeLessThanOrEqual(36);
  expect(closeSize.height).toBeLessThanOrEqual(36);
  expect(closeSize.right).toBeLessThanOrEqual(12);
  await close.click();
  await expect.poll(() => page.locator("#xupertv-root").evaluate(el => !el.classList.contains("is-video-fullscreen"))).toBe(true);
});


test("Anime: ficha estable, reintento del servidor y botón visible que reproduce dentro de Xuper TV", async ({ page }) => {
  const pageErrors = [];
  let streamAttempts = 0;
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 844, height: 390 });

  await page.route("**/api/xupertv/anime**", async route => {
    const path = new URL(route.request().url()).searchParams.get("path") || "";
    if (path.startsWith("/catalog/series/animeav1")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ metas: [{
          id: "mock-anime", type: "series", name: "Anime de prueba",
          poster: "https://image.example.test/anime.jpg"
        }] })
      });
    }
    if (path.startsWith("/catalog/")) {
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ metas: [] }) });
    }
    if (path === "/meta/series/mock-anime.json") {
      await new Promise(resolve => setTimeout(resolve, 250));
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ meta: {
          id: "mock-anime", name: "Anime de prueba",
          videos: [{ id: "episode-1", title: "Episodio 1" }]
        } })
      });
    }
    if (path.includes("/stream/series/episode-1.json")) {
      streamAttempts++;
      if (streamAttempts === 1) {
        return route.fulfill({
          status: 503,
          contentType: "application/json",
          body: JSON.stringify({ error: "La fuente de anime respondió HTTP 503." })
        });
      }
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ streams: [{
          name: "AnimeAV1\nMP4Upload",
          externalUrl: "https://www.mp4upload.com/embed-test123.html"
        }] })
      });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Ruta de prueba no esperada." }) });
  });
  await page.route("https://pigamer37.alwaysdata.net/**", route =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Proveedor temporalmente no disponible." }) })
  );
  await page.route("https://www.mp4upload.com/**", route =>
    route.fulfill({ status: 200, contentType: "text/html", body: "<html><body>Embed de prueba</body></html>" })
  );

  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="anime"]').click();
  const animeCard = page.locator('[data-open-item="series:anime-provider:animeav1:mock-anime"]');
  await expect(animeCard).toBeVisible();
  await animeCard.click();

  const detail = page.locator("#xcat-detail");
  await expect(detail).toContainText("Cargando capítulos…");
  await expect(detail).not.toContainText("Cargando temporadas");
  const play = detail.locator("[data-anime-play-selected-stream]");
  await expect(play).toBeVisible();
  await expect(detail.locator("[data-anime-retry-stream]")).toBeVisible();
  await expect(play).toBeDisabled();

  await detail.locator("[data-anime-retry-stream]").click();
  await expect(play).toBeEnabled();
  await expect(play).toContainText("Reproducir");
  const selection = detail.locator(".xcat-anime-selection");
  await expect(selection.locator(".xcat-anime-player-choice")).toHaveCount(1);
  await expect(selection.locator("[data-anime-play-selected-stream]")).toBeVisible();
  await page.evaluate(() => {
    const node = document.querySelector("#xcat-detail .xcat-anime-stream-choices");
    window.__xuperChoiceNode = node;
    const rect = node.getBoundingClientRect();
    window.__xuperChoiceSize = { width: rect.width, height: rect.height };
  });
  await detail.locator("#xcat-detail-audio").selectOption("es-419");
  await detail.locator("#xcat-detail-subtitles").selectOption("es");
  await detail.locator("#xcat-detail-buffer").selectOption("compatibility");
  const choiceStability = await page.evaluate(() => {
    const node = document.querySelector("#xcat-detail .xcat-anime-stream-choices");
    const rect = node.getBoundingClientRect();
    return {
      sameNode: node === window.__xuperChoiceNode,
      width: rect.width,
      height: rect.height,
      previousWidth: window.__xuperChoiceSize.width,
      previousHeight: window.__xuperChoiceSize.height
    };
  });
  expect(choiceStability.sameNode).toBe(true);
  expect(Math.abs(choiceStability.width - choiceStability.previousWidth)).toBeLessThanOrEqual(1);
  expect(Math.abs(choiceStability.height - choiceStability.previousHeight)).toBeLessThanOrEqual(1);
  const playOrder = await selection.evaluate(node => {
    const servers = node.querySelector(".xcat-anime-player-list");
    const action = node.querySelector(".xcat-anime-play-controls");
    return Boolean(servers && action && (servers.compareDocumentPosition(action) & Node.DOCUMENT_POSITION_FOLLOWING));
  });
  expect(playOrder).toBe(true);
  await play.click();

  const embed = page.locator(".xcat-player-frame iframe.xcat-anime-embed");
  await expect(embed).toBeAttached();
  await expect(embed).toHaveAttribute("src", "https://www.mp4upload.com/embed-test123.html");
  expect(streamAttempts).toBe(2);
  expect(pageErrors).toEqual([]);
});


test("Xuper TV entra automáticamente en modo horizontal y elimina el botón manual", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => {
    Element.prototype.requestFullscreen = function() {
      window.__xuperAutoFullscreenTarget = this.id;
      return Promise.reject(new Error("Fullscreen bloqueado en esta prueba"));
    };
    try {
      const orientation = Object.getPrototypeOf(screen.orientation);
      Object.defineProperty(orientation, "lock", {
        configurable: true,
        value: () => Promise.reject(new Error("Orientación bloqueada en esta prueba"))
      });
    } catch {}
  });
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await page.evaluate(() => {
    document.querySelector("#login")?.classList.add("hidden");
    document.querySelector("#app")?.classList.remove("hidden");
  });
  await page.locator("#tv-tab").click({ force: true });
  await expect(page.locator("#xupertv-root")).toHaveClass(/is-fullscreen/);
  await expect(page.locator("#xupertv-root")).toHaveClass(/is-landscape-fallback/);
  await expect(page.locator("#xupertv-root .xcat-player-landscape")).toHaveCount(0);
  await expect(page.locator("#xcat-fullscreen-button")).toHaveCount(0);
  expect(await page.evaluate(() => window.__xuperAutoFullscreenTarget)).toBe("xupertv-root");
});


test("RepelisPlus queda dentro de Xuper TV y bloquea popups y desvíos", async ({ page }) => {
  let popupCount = 0;
  page.on("popup", () => popupCount++);
  await page.route("**/api/xupertv/repelisplus**", async route => {
    const url = new URL(route.request().url());
    const action = url.searchParams.get("action");
    const result = action === "detail"
      ? { id: "repelis-movie-cookie-test", type: "movie", title: "Película Repelis de prueba", repelisPage: "https://repelisplus.onl/peliculas/cookie-test", playerUrl: "https://player.example.test/embed/cookie-test", playerMode: "embed" }
      : { items: [{ id: "repelis-movie-cookie-test", type: "movie", category: "movie", title: "Película Repelis de prueba", poster: "https://image.example.test/repelis.jpg", repelisPage: "https://repelisplus.onl/peliculas/cookie-test" }], counts: { movies: 1, series: 0, anime: 0 } };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(result) });
  });
  await page.route("https://player.example.test/embed/cookie-test", route => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<script>try{window.top.location.href='https://ads.example.test/'}catch(e){};try{window.open('https://ads.example.test/','_blank')}catch(e){}</script><p>Player de prueba</p>"
  }));
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
  const card = page.locator('[data-open-item="movie:repelis-movie-cookie-test"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator("#xcat-detail")).toBeVisible();
  await page.locator("#xcat-detail [data-play-detail]").click();
  const iframe = page.locator(".xcat-player-frame iframe.xcat-official-embed");
  await expect(iframe).toBeAttached();
  await expect(iframe).toHaveAttribute("sandbox", /allow-scripts/);
  await expect(iframe).toHaveAttribute("sandbox", /allow-forms/);
  await expect(iframe).toHaveAttribute("allow", /autoplay/);
  await expect(page.locator(".xcat-player-official-link")).toHaveCount(0);
  await page.waitForTimeout(300);
  expect(page.url()).not.toContain("ads.example.test");
  expect(popupCount).toBe(0);
});

test("RepelisPlus mantiene dentro del reproductor las fichas sin iframe directo", async ({ page }) => {
  let popupCount = 0;
  page.on("popup", () => popupCount++);
  await page.route("**/api/xupertv/repelisplus**", async route => {
    const url = new URL(route.request().url());
    const action = url.searchParams.get("action");
    const result = action === "detail"
      ? { id: "repelis-movie-no-embed", type: "movie", title: "Sin iframe directo de prueba", repelisPage: "https://repelisplus.onl/peliculas/sin-embed", playerUrl: "https://repelisplus.onl/peliculas/sin-embed", playerMode: "sandboxed-page" }
      : { items: [{ id: "repelis-movie-no-embed", type: "movie", category: "movie", title: "Sin iframe directo de prueba", poster: "", repelisPage: "https://repelisplus.onl/peliculas/sin-embed" }], counts: { movies: 1, series: 0, anime: 0 } };
    return route.fulfill({ contentType: "application/json", body: JSON.stringify(result) });
  });
  await page.route("https://repelisplus.onl/peliculas/sin-embed", route => route.fulfill({
    status: 200,
    contentType: "text/html",
    body: "<script>try{window.top.location.href='https://ads.example.test/'}catch(e){};try{window.open('https://ads.example.test/','_blank')}catch(e){}</script><p>Ficha de película con reproductor dinámico</p>"
  }));
  await page.setViewportSize({ width: 844, height: 390 });
  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
  const card = page.locator('[data-open-item="movie:repelis-movie-no-embed"]');
  await expect(card).toBeVisible();
  await card.click();
  await expect(page.locator("#xcat-detail")).toBeVisible();
  await page.locator("#xcat-detail [data-play-detail]").click();
  const iframe = page.locator(".xcat-player-frame iframe.xcat-official-embed");
  await expect(iframe).toBeAttached();
  await expect(iframe).toHaveAttribute("src", "https://repelisplus.onl/peliculas/sin-embed");
  await expect(iframe).toHaveAttribute("sandbox", /allow-scripts/);
  await expect(iframe).toHaveAttribute("sandbox", /allow-same-origin/);
  await page.waitForTimeout(300);
  expect(page.url()).not.toContain("ads.example.test");
  expect(popupCount).toBe(0);
});


test("Anime search filters Baki and Dragon Ball correctly and preserves the mobile search control", async ({ page }) => {
  const pageErrors = [];
  const requests = { baki: 0, dragonBall: 0, drStone: 0 };
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });

  await page.route("**/api/xupertv/anime**", async route => {
    const rawPath = new URL(route.request().url()).searchParams.get("path") || "";
    const path = decodeURIComponent(rawPath);
    const provider = path.split("/")[3] || "";
    let metas = [];

    if (path.includes("search=Baki")) {
      requests.baki++;
      if (provider === "animeav1") {
        metas = [
          { id: "baki-test", type: "series", name: "Baki Hanma", poster: "" },
          { id: "wrong-baki-test", type: "series", name: "One Piece", poster: "" }
        ];
      }
    } else if (path.includes("search=Dragon Ball")) {
      requests.dragonBall++;
      if (provider === "henaojara") {
        metas = [
          { id: "dragon-ball-test", type: "series", name: "Dragon Ball Z Kai", poster: "" },
          { id: "wrong-dragon-test", type: "series", name: "Naruto Shippuden", poster: "" }
        ];
      }
    } else if (path.includes("search=Dr. STONE")) {
      requests.drStone++;
    }

    if (path.startsWith("/catalog/")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ metas })
      });
    }
    return route.fulfill({
      status: 404,
      contentType: "application/json",
      body: JSON.stringify({ error: "Ruta de prueba no esperada." })
    });
  });

  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="anime"]').click();
  await expect(page.locator("#xcat-anime-provider-query")).toBeVisible();
  await expect(page.locator("#xcat-anime-provider-status")).toHaveText("");

  await page.evaluate(() => {
    window.__xuperAnimeSearchInput = document.querySelector("#xcat-anime-provider-query");
  });
  const queryInput = page.locator("#xcat-anime-provider-query");
  const results = page.locator("#xcat-anime-results [data-open-item]");

  await queryInput.fill("Baki");
  await page.locator("#xcat-anime-provider-search-form button[type=submit]").click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText("Baki Hanma");
  await expect(page.locator("#xcat-anime-results")).not.toContainText("One Piece");
  await expect(page.locator("#xcat-anime-results")).not.toContainText("Dr. STONE");
  expect(requests.baki).toBe(5);
  expect(await page.evaluate(() =>
    document.querySelector("#xcat-anime-provider-query") === window.__xuperAnimeSearchInput
  )).toBe(true);

  await page.locator("#xcat-anime-provider-query").fill("Dragon Ball");
  await page.locator("#xcat-anime-provider-search-form button[type=submit]").click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText("Dragon Ball Z Kai");
  await expect(page.locator("#xcat-anime-results")).not.toContainText("Naruto Shippuden");
  await expect(page.locator("#xcat-anime-results")).not.toContainText("Baki Hanma");
  expect(requests.dragonBall).toBe(5);

  // The twelve built-in episodes remain available, but only when their title matches.
  await page.locator("#xcat-anime-provider-query").fill("Dr. STONE");
  await page.locator("#xcat-anime-provider-search-form button[type=submit]").click();
  await expect(results).toHaveCount(1);
  await expect(results.first()).toContainText("Dr. STONE");
  await expect(page.locator("#xcat-anime-results")).not.toContainText("Digimon Adventure");
  expect(requests.drStone).toBe(5);

  // The global header search is removed; the category-specific search stays mounted.
  await expect(page.locator("#xcat-search")).toHaveCount(0);
  await expect(page.locator("#xcat-anime-provider-query")).toBeVisible();
  expect(await page.evaluate(() =>
    document.querySelector("#xcat-anime-provider-query") === window.__xuperAnimeSearchInput
  )).toBe(true);

  const shellHeight = await page.locator(".xcat-tv-layout").evaluate(node =>
    Math.round(node.getBoundingClientRect().height)
  );
  const viewportHeight = await page.evaluate(() => window.innerHeight);
  expect(Math.abs(shellHeight - viewportHeight)).toBeLessThanOrEqual(2);
  expect(pageErrors).toEqual([]);
});

test("Xuper TV hides the global search and keeps search inside Anime", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openXuperTV(page);

  await expect(page.locator("#xcat-search")).toHaveCount(0);
  await expect(page.locator("#xcat-search-suggestions")).toHaveCount(0);

  await page.locator('.xcat-side-nav [data-go-screen="anime"]').click();
  await expect(page.locator("#xcat-anime-provider-search-form")).toBeVisible();
  await expect(page.locator("#xcat-anime-provider-query")).toBeVisible();
});

test("Anime conserva el catálogo guardado si los proveedores dejan de responder", async ({ page }) => {
  let offline = false;
  const pageErrors = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });

  await page.route("**/api/xupertv/anime**", async route => {
    if (offline) {
      return route.fulfill({
        status: 503,
        contentType: "application/json",
        body: JSON.stringify({ error: "Proveedor de anime temporalmente fuera de servicio." })
      });
    }
    const path = new URL(route.request().url()).searchParams.get("path") || "";
    if (path.startsWith("/catalog/series/animeav1")) {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ metas: [{
          id: "cache-test",
          type: "series",
          name: "Anime guardado de prueba",
          poster: "https://image.example.test/anime-cache.jpg"
        }] })
      });
    }
    if (path.startsWith("/catalog/")) {
      return route.fulfill({ contentType: "application/json", body: JSON.stringify({ metas: [] }) });
    }
    return route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "Ruta no esperada." }) });
  });
  await page.route("https://pigamer37.alwaysdata.net/**", route =>
    route.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "Proveedor temporalmente no disponible." }) })
  );

  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="anime"]').click();
  const card = page.locator('[data-open-item="series:anime-provider:animeav1:cache-test"]');
  await expect(card).toBeVisible();
  const cacheSaved = await page.evaluate(() => Boolean(localStorage.getItem("mediachafa-xupertv-anime-provider-v1")));
  expect(cacheSaved).toBe(true);

  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
  offline = true;
  await page.locator('.xcat-side-nav [data-go-screen="anime"]').click();
  await expect(card).toBeVisible();
  await expect(page.locator("#xcat-content")).toContainText("No respondieron estos catálogos");
  expect(pageErrors).toEqual([]);
});

test("Películas acepta identificadores YouTube válidos y conserva títulos ante una caída del feed", async ({ page }) => {
  let feedOffline = false;
  const videoId = "AbCdEfG1234";
  const card = page.locator('[data-open-item="movie:licensed-youtube:' + videoId + '"]');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/xupertv/licensed-films", async route => {
    if (feedOffline) {
      return route.fulfill({
        status: 502,
        contentType: "application/json",
        body: JSON.stringify({ error: "No se pudieron consultar los feeds de películas." })
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        items: [{
          videoId,
          title: "Película de prueba recuperada",
          description: "Película completa en español.",
          thumbnail: "https://image.example.test/movie-cache.jpg",
          sourceName: "Canal de prueba",
          publishedAt: "2026-12-11T12:00:00Z"
        }],
        count: 1,
        errors: []
      })
    });
  });

  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
  await expect(card).toBeVisible();
  const cached = await page.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key) || "null");
    return Boolean(saved && saved.items && saved.items.some(item => item.freeVideoId === "AbCdEfG1234"));
  }, "mediachafa-xupertv-licensed-films-v1");
  expect(cached).toBe(true);

  feedOffline = true;
  await page.reload({ waitUntil: "domcontentloaded" });
  await openXuperTV(page);
  await page.locator('.xcat-side-nav [data-go-screen="movies"]').click();
  await expect(card).toBeVisible();
});

