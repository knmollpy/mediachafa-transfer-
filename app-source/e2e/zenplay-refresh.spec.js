import { test, expect } from "@playwright/test";

async function openZenPlay(page, sharedCatalog = { sources: [], items: [], errors: [] }, options = {}) {
  await page.route("**/api/xupertv/zenplay-m3u**", async route => {
    const requestUrl = new URL(route.request().url());
    const path = requestUrl.searchParams.get("path");
    if (path === "/sources") {
      if (options.fallbackSources) return route.fallback();
      return route.fulfill({
        status: 403,
        contentType: "application/json",
        body: JSON.stringify({ error: "Solo la cuenta propietaria puede administrar las listas M3U." })
      });
    }
    if (path === "/catalog/page" && options.catalogPages) {
      const index = requestUrl.searchParams.get("index") || "0";
      const payload = options.catalogPages[index];
      if (!payload) return route.fulfill({
        status: 404, contentType: "application/json",
        body: JSON.stringify({ error: "Página de prueba no encontrada." })
      });
      options.onCatalogPage?.({
        offset: Number(requestUrl.searchParams.get("offset") || 0),
        index: Number(index)
      });
      return route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify(payload)
      });
    }
    if (path === "/catalog/xtream/status") {
      const payload=options.xtreamStatus||{
        authenticated:Boolean(options.xtreamPages),
        status:options.xtreamPages?"Active":""
      };
      return route.fulfill({
        status:200,contentType:"application/json",
        body:JSON.stringify(payload)
      });
    }
    if (path === "/catalog/xtream/page" && options.xtreamPages) {
      const kind = requestUrl.searchParams.get("kind") || "movie";
      const offset = requestUrl.searchParams.get("offset") || "0";
      const payload = options.xtreamPages[kind + ":" + offset];
      if (!payload) return route.fulfill({
        status: 404, contentType: "application/json",
        body: JSON.stringify({ error: "Página Xtream de prueba no encontrada." })
      });
      options.onXtreamPage?.({ kind, offset: Number(offset) });
      return route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify(payload)
      });
    }
    if (path === "/catalog/xtream/detail" && options.xtreamDetails) {
      const seriesId = requestUrl.searchParams.get("seriesId") || "";
      const payload = options.xtreamDetails[seriesId];
      if (!payload) return route.fulfill({
        status: 404, contentType: "application/json",
        body: JSON.stringify({ error: "Detalle Xtream de prueba no encontrado." })
      });
      return route.fulfill({
        status: 200, contentType: "application/json",
        body: JSON.stringify(payload)
      });
    }
    if (path !== "/catalog") return route.fallback();
    if(Number(options.catalogResponseDelayMs||0)>0){
      await new Promise(resolve=>setTimeout(resolve,Number(options.catalogResponseDelayMs)));
    }
    const payload = typeof sharedCatalog === "function" ? sharedCatalog() : sharedCatalog;
    if (Array.isArray(payload.items)) {
      payload.items = payload.items.map(item => {
        try {
          const stream = new URL(item.streamUrl);
          if (stream.hostname === "zenplay-global-m3u.nxmollpy.workers.dev" && stream.pathname === "/stream") {
            const local = new URL("/api/xupertv/zenplay-m3u", requestUrl.origin);
            local.searchParams.set("path", "/stream");
            local.searchParams.set("token", stream.searchParams.get("token") || "");
            return { ...item, streamUrl: local.href };
          }
        } catch {}
        return item;
      });
    }
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify(payload)
    });
  });

  await page.route(url => url.pathname === "/api/xupertv/anime", async route => {
    const requestUrl = new URL(route.request().url());
    const providerPath = requestUrl.searchParams.get("path") || "";
    const match = providerPath.match(/\/catalog\/series\/([^/?]+)/);
    let providerId = "";
    if (match) {
      try { providerId = decodeURIComponent(match[1]).split("|")[0]; }
      catch { providerId = match[1].split("%7C")[0].split("|")[0]; }
    }
    const forcedError = options.animeProviderProxyErrors && options.animeProviderProxyErrors[providerId];
    if (forcedError) {
      options.onAnimeProviderRequest?.({providerPath, providerId, error: true});
      const delay=Number(options.animeProviderDelayMs||0);
      if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
      await route.fulfill({
        status: Number(forcedError.status || 503),
        contentType: "application/json",
        body: JSON.stringify({ error: String(forcedError.error || "La fuente Anime respondió HTTP 525.") })
      });
      options.onAnimeProviderRequestFinished?.({providerPath,providerId});
      return;
    }
    const metas = (options.animeProviders && options.animeProviders[providerId]) || [];
    options.onAnimeProviderRequest?.({providerPath, providerId, metasCount: metas.length});
    const delay=Number(options.animeProviderDelayMs||0);
    if(delay>0)await new Promise(resolve=>setTimeout(resolve,delay));
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ metas })
    });
    options.onAnimeProviderRequestFinished?.({providerPath,providerId});
  });

  await page.route(url => url.hostname === "pigamer37.alwaysdata.net" && url.pathname.startsWith("/catalog/series/"), route => {
    const url = new URL(route.request().url());
    const match = decodeURIComponent(url.pathname).match(/\/catalog\/series\/([^/]+)\.json/i);
    const providerId = match ? match[1].split("|")[0] : "";
    const metas = (options.animeProviderDirect && options.animeProviderDirect[providerId]) || [];
    options.onAnimeDirectRequest?.({ providerId, metasCount: metas.length });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ metas })
    });
  });

  await page.route("https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([])
  }));

  await page.route("**/api/xupertv/epg", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      generatedAt: new Date().toISOString(),
      channels: [{
        id: "tvpublica.ar",
        displayNames: ["Televisión Pública", "TV Pública"]
      }],
      programmes: [{
        channelId: "tvpublica.ar",
        title: "Planeta Tierra: documental de prueba",
        description: "Un documental de naturaleza para comprobar la guía.",
        categories: ["Documentary"],
        startMs: Date.now() - 30 * 60 * 1000,
        stopMs: Date.now() + 30 * 60 * 1000
      }]
    })
  }));

  await page.route("https://v3-cinemeta.strem.io/catalog/movie/top.json", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      metas: [{
        id: "tt9876543",
        type: "movie",
        name: "Película recuperada desde Cinemeta",
        poster: "https://image.example.test/cinemeta-poster.jpg",
        description: "Ficha informativa del catálogo.",
        genres: ["Drama"],
        releaseInfo: "2024"
      }]
    })
  }));

  await page.route("https://v3-cinemeta.strem.io/catalog/series/top.json", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ metas: [] })
  }));

  await page.route("https://v3-cinemeta.strem.io/meta/movie/tt9876543.json", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({
      meta: {
        id: "tt9876543",
        type: "movie",
        name: "Película recuperada desde Cinemeta",
        description: "Ficha informativa del catálogo.",
        genres: ["Drama"],
        releaseInfo: "2024"
      }
    })
  }));

  await page.route("**/api/xupertv/peliculasflix**", route => {
    const url = new URL(route.request().url());
    if (url.searchParams.get("action") === "detail") {
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          id: "mock-film",
          slug: "mock-film",
          title: "Película recuperada de PeliculasFlix",
          synopsis: "Ficha de PeliculasFlix."
        })
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        items: [{
          id: "mock-film",
          slug: "mock-film",
          title: "Película recuperada de PeliculasFlix",
          poster: "https://image.example.test/pelisflix-poster.jpg",
          synopsis: "Ficha cargada al abrir ZenPlay."
        }],
        page: 1,
        hasMore: false,
        source: "PeliculasFlix"
      })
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

test("ZenPlay carga M3U y los cinco proveedores de anime al entrar, sin abrir Catálogo ni Anime", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const animeProviders = {
    animeav1: [{ id: "av1-start", type: "series", name: "AnimeAV1 cargado al inicio", poster: "" }],
    henaojara: [{ id: "hen-start", type: "series", name: "Henaojara cargado al inicio", poster: "" }],
    tioanime: [{ id: "tio-start", type: "series", name: "TioAnime cargado al inicio", poster: "" }],
    latanime: [{ id: "lat-start", type: "series", name: "Latanime cargado al inicio", poster: "" }],
    porygonsubs: [{ id: "porygon-start", type: "series", name: "PorygonSubs cargado al inicio", poster: "" }]
  };
  const animeRequests = [];
  const animeDirectRequests = [];
  let activeAnimeRequests = 0;
  let maxConcurrentAnimeRequests = 0;
  await openZenPlay(page, {
    paginated: true,
    updatedAt: "2026-12-20T00:00:00.000Z",
    sources: [{ id: "startup-m3u", label: "M3U de inicio", updatedAt: "2026-12-20T00:00:00.000Z" }],
    totalCount: 0, counts: { movie: 0, series: 0, live: 0 },
    sourceStats: [], items: [], errors: []
  }, {
    animeProviders,
    animeProviderDelayMs: 40,
    onAnimeProviderRequest: request => {
      animeRequests.push(request);
      activeAnimeRequests++;
      maxConcurrentAnimeRequests=Math.max(maxConcurrentAnimeRequests,activeAnimeRequests);
    },
    onAnimeProviderRequestFinished: () => { activeAnimeRequests--; },
    onAnimeDirectRequest: request => animeDirectRequests.push(request),
    catalogPages: {
      "0": {
        items: [{
          id: "startup-m3u:0", sourceId: "startup-m3u", sourceLabel: "M3U de inicio",
          title: "Película M3U cargada automáticamente", group: "Películas", type: "movie",
          tvgId: "", logo: "",
          streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=startup-movie&i=0&h=movie&o=0"
        }],
        nextOffset: 160, nextIndex: 1, done: true, scannedLines: 2,
        totalEntries: 1, streamLines: 1, skipped: 0, invalidExamples: [],
        counts: { movie: 1, series: 0, live: 0 }, usableCount: 1
      }
    }
  });

  await expect(page.locator(".xcat-topbar-title strong")).toContainText("INICIO");
  expect(await page.locator(".xcat-fcz-header #xcat-sync-counter").count()).toBe(0);
  expect(await page.locator(".xcat-main-scroll #xcat-sync-counter").count()).toBe(1);
  expect(await page.locator("#xcat-sync-counter").textContent()).not.toContain("+");
  const observedAnimeRequests=()=>animeRequests.concat(animeDirectRequests);
  await expect.poll(() => observedAnimeRequests().length, { timeout: 15000 }).toBe(5);
  console.log("ANIME_PROVIDER_REQUEST_IDS",observedAnimeRequests().map(request=>request.providerId).sort());
  expect(observedAnimeRequests().map(request => request.providerId).sort()).toEqual(["animeav1", "henaojara", "latanime", "porygonsubs", "tioanime"]);
  expect(observedAnimeRequests().every(request => request.metasCount === 1)).toBe(true);
  expect(maxConcurrentAnimeRequests).toBeLessThanOrEqual(2);
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Película M3U cargada automáticamente" })).toBeVisible();
  for (const title of [
    "AnimeAV1 cargado al inicio",
    "Henaojara cargado al inicio",
    "TioAnime cargado al inicio",
    "Latanime cargado al inicio",
    "PorygonSubs cargado al inicio"
  ]) {
    await expect(page.locator(".xcat-card-title").filter({ hasText: title })).toBeVisible();
  }
  await expect(page.locator('.xcat-side-nav [data-go-screen="catalog"]')).not.toHaveClass(/active/);
  await expect(page.locator('.xcat-side-nav [data-go-screen="anime"]')).not.toHaveClass(/active/);
});

test("ZenPlay recupera proveedores de anime desde el origen directo cuando el proxy Pages devuelve 525", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const proxyRequests = [];
  const directRequests = [];
  await openZenPlay(page, { sources: [], items: [], errors: [] }, {
    animeProviderProxyErrors: {
      animeav1: { status: 503, error: "La fuente Anime respondió HTTP 525." }
    },
    animeProviderDirect: {
      animeav1: [{
        id: "av1-direct-recovery", type: "series",
        name: "AnimeAV1 recuperado desde conexión directa", poster: ""
      }]
    },
    onAnimeProviderRequest: request => proxyRequests.push(request),
    onAnimeDirectRequest: request => directRequests.push(request)
  });

  await expect.poll(() => directRequests.some(request => request.providerId === "animeav1")).toBe(true);
  await expect(page.locator(".xcat-card-title").filter({
    hasText: "AnimeAV1 recuperado desde conexión directa"
  })).toBeVisible();
  expect(proxyRequests.some(request => request.providerId === "animeav1")).toBe(true);
  expect(directRequests.some(request => request.providerId === "animeav1" && request.metasCount === 1)).toBe(true);
});

test("ZenPlay incorpora contenidos al catálogo leyendo dos páginas M3U consecutivas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const cursors = [];
  await openZenPlay(page, {
    paginated: true,
    updatedAt: "2026-12-19T20:00:00.000Z",
    sources: [{ id: "paged-source", label: "Servidor por bloques", updatedAt: "2026-12-19T20:00:00.000Z" }],
    totalCount: 0, counts: { movie: 0, series: 0, live: 0 },
    sourceStats: [], items: [], errors: []
  }, {
    catalogPages: {
      "0": {
        items: [{
          id: "paged-source:0", sourceId: "paged-source", sourceLabel: "Servidor por bloques",
          title: "Película cargada en página uno", group: "Películas", type: "movie",
          tvgId: "", logo: "",
          streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=page-test&i=0&h=movie&o=0"
        }],
        nextOffset: 120, nextIndex: 1, done: false, scannedLines: 3,
        totalEntries: 1, streamLines: 1, skipped: 0, invalidExamples: [],
        counts: { movie: 1, series: 0, live: 0 }, usableCount: 1
      },
      "1": {
        items: [{
          id: "paged-source:1", sourceId: "paged-source", sourceLabel: "Servidor por bloques",
          title: "Serie cargada S01E01 - Capítulo uno", group: "Series", type: "series",
          tvgId: "", logo: "",
          streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=page-test&i=1&h=series&o=120"
        }],
        nextOffset: 250, nextIndex: 2, done: false, scannedLines: 3,
        totalEntries: 1, streamLines: 1, skipped: 0, invalidExamples: [],
        counts: { movie: 0, series: 1, live: 0 }, usableCount: 1
      },
      "2": {
        items: [{
          id: "paged-source:2", sourceId: "paged-source", sourceLabel: "Servidor por bloques",
          title: "Serie cargada S01E02 - Capítulo dos", group: "Series", type: "series",
          tvgId: "", logo: "",
          streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=page-test&i=2&h=series&o=250"
        }],
        nextOffset: 400, nextIndex: 3, done: true, scannedLines: 3,
        totalEntries: 1, streamLines: 1, skipped: 0, invalidExamples: [],
        counts: { movie: 0, series: 1, live: 0 }, usableCount: 1
      }
    },
    onCatalogPage: cursor => cursors.push(cursor)
  });

  await page.locator('.xcat-side-nav [data-go-screen="movies"]').first().click();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Película cargada en página uno" })).toBeVisible();
  await page.locator('.xcat-side-nav [data-go-screen="series"]').first().click();
  const seriesCard = page.locator(".xcat-card-title").filter({ hasText: "Serie cargada" });
  await expect(seriesCard).toBeVisible();
  await seriesCard.click();
  await expect(page.locator("#xcat-detail")).toContainText("Capítulo uno");
  await expect(page.locator("#xcat-detail")).toContainText("Capítulo dos");
  await expect(page.locator("#xcat-detail [data-play-selected-episode]")).toHaveCount(1);
  expect(cursors).toEqual([{ offset: 0, index: 0 }, { offset: 120, index: 1 }, { offset: 250, index: 2 }]);
});

test("ZenPlay muestra las tres categorías M3U aunque Xtream no aporte contenidos adicionales", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const xtreamCalls = [];
  await openZenPlay(page, {
    paginated: true,
    updatedAt: "2026-12-20T00:00:00.000Z",
    sources: [{
      id: "complete-m3u", label: "M3U completo",
      updatedAt: "2026-12-20T00:00:00.000Z",
      xtream: { available: true, endpoint: true }
    }],
    totalCount: 0, counts: { movie: 0, series: 0, live: 0 },
    sourceStats: [], items: [], errors: []
  }, {
    catalogPages: {
      "0": {
        items: [
          {
            id: "complete-m3u:0", sourceId: "complete-m3u", sourceLabel: "M3U completo",
            title: "Película completa de la M3U", group: "Películas", type: "movie",
            tvgId: "", logo: "",
            streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=full-movie&i=0&h=movie&o=0"
          },
          {
            id: "complete-m3u:1", sourceId: "complete-m3u", sourceLabel: "M3U completo",
            title: "Serie completa S01E01 - Episodio uno", group: "Series", type: "series",
            tvgId: "", logo: "",
            streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=full-episode&i=1&h=series&o=120"
          },
          {
            id: "complete-m3u:2", sourceId: "complete-m3u", sourceLabel: "M3U completo",
            title: "Canal completo de la M3U", group: "Noticias", type: "live",
            tvgId: "canal.test", logo: "",
            streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=full-live&i=2&h=live&o=250"
          }
        ],
        nextOffset: 400, nextIndex: 3, done: true, scannedLines: 8,
        totalEntries: 3, streamLines: 3, skipped: 0, invalidExamples: [],
        counts: { movie: 1, series: 1, live: 1 }, usableCount: 3
      }
    },
    xtreamPages: {
      "movie:0": { items: [], totalCount: 0, nextOffset: 0, nextIndex: 0, done: true },
      "series:0": { items: [], totalCount: 0, nextOffset: 0, nextIndex: 0, done: true },
      "live:0": { items: [], totalCount: 0, nextOffset: 0, nextIndex: 0, done: true }
    },
    onXtreamPage: request => xtreamCalls.push(request)
  });

  await page.locator('.xcat-side-nav [data-go-screen="movies"]').first().click();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Película completa de la M3U" })).toBeVisible();

  await page.locator('.xcat-side-nav [data-go-screen="series"]').first().click();
  const seriesCard = page.locator(".xcat-card-title").filter({ hasText: "Serie completa" });
  await expect(seriesCard).toBeVisible();
  await seriesCard.click();
  await expect(page.locator("#xcat-detail")).toContainText("Episodio uno");
  await page.locator("#xcat-detail [data-detail-close]").click();
  await expect(page.locator("#xcat-detail")).toHaveClass(/hidden/);

  await page.locator('.xcat-side-nav [data-go-screen="live"]').first().click();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Canal completo de la M3U" })).toBeVisible();
  expect(xtreamCalls.map(request => request.kind).sort()).toEqual(["live", "movie", "series"]);
});

test("ZenPlay importa películas y series desde player_api de una M3U Xtream", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const loaded = [];
  await openZenPlay(page, {
    paginated: true,
    updatedAt: "2026-12-19T20:00:00.000Z",
    sources: [{
      id: "xtream-source", label: "Xtream compartido",
      updatedAt: "2026-12-19T20:00:00.000Z",
      xtream: { available: true, endpoint: true }
    }],
    totalCount: 0, counts: { movie: 0, series: 0, live: 0 },
    sourceStats: [], items: [], errors: []
  }, {
    // get.php responde 404: Xtream debe seguir importando el catálogo sin marcar
    // el servidor completo como fallido.
    catalogPages: {},
    xtreamPages: {
      "movie:0": {
        items: [{
          id: "xtream-source:xtream:movie:55", sourceId: "xtream-source",
          sourceLabel: "Xtream compartido", title: "Película del servidor",
          group: "Acción", logo: "", type: "movie", providerType: "global-xtream-movie",
          streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=movie-token"
        }],
        offset: 0, nextOffset: 1, totalCount: 1, done: true
      },
      "series:0": {
        items: [{
          id: "xtream-source:xtream:series:77", sourceId: "xtream-source",
          sourceLabel: "Xtream compartido", title: "Serie del servidor",
          group: "Series", logo: "https://image.example.test/series.jpg",
          type: "series", providerType: "global-xtream-series", seriesId: "77", streamUrl: ""
        }],
        offset: 0, nextOffset: 1, totalCount: 1, done: true
      },
      "live:0": {
        items: [], offset: 0, nextOffset: 0, totalCount: 0, done: true
      }
    },
    xtreamDetails: {
      "77": {
        info: { name: "Serie del servidor" },
        episodes: {
          "1": [{
            id: "88", title: "Episodio de Xtream", episode_num: 1,
            streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=episode-token"
          }]
        }
      }
    },
    onXtreamPage: pageInfo => loaded.push(pageInfo)
  });

  await page.locator('.xcat-side-nav [data-go-screen="catalog"]').first().click();
  await expect(page.locator(".xcat-m3u-diagnostics")).toContainText("1 pelis · 1 series · 0 TV");
  await expect(page.locator(".xcat-m3u-diagnostics")).toContainText("PARCIAL");
  await expect(page.locator(".xcat-m3u-diagnostic-errors")).toHaveCount(0);

  await page.locator('.xcat-side-nav [data-go-screen="movies"]').first().click();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Película del servidor" })).toBeVisible();
  await page.locator('.xcat-side-nav [data-go-screen="series"]').first().click();
  const seriesCard = page.locator(".xcat-card-title").filter({ hasText: "Serie del servidor" });
  await expect(seriesCard).toBeVisible();
  await seriesCard.click();
  await expect(page.locator("#xcat-detail")).toContainText("Episodio de Xtream");
  await expect(page.locator("#xcat-detail [data-play-selected-episode]")).toHaveCount(1);
  expect([...new Set(loaded.map(item => item.kind))].sort()).toEqual(["live", "movie", "series"]);
});

test("ZenPlay muestra sincronización temporal sin inventar cifras y presenta las cuentas privadas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(() => {
    const ownerSession = async () => ({
      token: "owner-test-token", owner: true, anonymous: false, userId: "owner-test"
    });
    Object.defineProperty(window, "mediaChafaBetaAuth", {
      configurable: true,
      get() { return ownerSession; },
      set() {}
    });
  });

  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,OPTIONS",
        "Access-Control-Allow-Headers": "Authorization,Accept"
      }
    });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ accounts: {}, canEdit: false })
    });
  });

  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/xupertv/accounts", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,OPTIONS",
        "Access-Control-Allow-Headers": "Authorization"
      }
    });
    return route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({ accounts: [{ id: "private-account-1", label: "Mi servidor privado" }] })
    });
  });

  let catalogPageCalls = 0;
  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/xupertv/catalog**", async route => {
    if (route.request().method() === "OPTIONS") return route.fulfill({
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET,OPTIONS",
        "Access-Control-Allow-Headers": "Authorization"
      }
    });
    const url = new URL(route.request().url());
    const offset = Number(url.searchParams.get("offset") || 0);
    catalogPageCalls++;
    if (offset === 0) {
      await new Promise(resolve => setTimeout(resolve, 450));
      return route.fulfill({
        status: 200, contentType: "application/json",
        headers: { "Access-Control-Allow-Origin": "*" },
        body: JSON.stringify({
          movies: [{
            id: "private-movie-1", stream_id: "private-movie-1",
            name: "Película privada cargada al iniciar", accountId: "private-account-1",
            accountLabel: "Mi servidor privado", category_name: "Películas",
            stream_icon: "", container_extension: "mp4"
          }],
          series: [], live: [], categories: { movies: [], series: [], live: [] },
          successfulAccounts: 1, failedAccounts: 0, totalAccounts: 1, nextOffset: 1
        })
      });
    }
    await new Promise(resolve => setTimeout(resolve, 650));
    return route.fulfill({
      status: 200, contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        movies: [],
        series: [{
          id: "private-series-1", series_id: "private-series-1",
          name: "Serie privada cargada al iniciar", accountId: "private-account-1",
          accountLabel: "Mi servidor privado", category_name: "Series",
          cover: "", plot: ""
        }],
        live: [{
          id: "private-live-1", stream_id: "private-live-1",
          name: "Canal privado cargado al iniciar", accountId: "private-account-1",
          accountLabel: "Mi servidor privado", category_name: "Noticias",
          stream_icon: "", epg_channel_id: "private.test"
        }],
        categories: { movies: [], series: [], live: [] },
        successfulAccounts: 1, failedAccounts: 0, totalAccounts: 1, nextOffset: null
      })
    });
  });

  await openZenPlay(page, { sources: [], items: [], errors: [] }, { animeProviders: {}, catalogResponseDelayMs: 1400 });
  const counter = page.locator("#xcat-sync-counter");
  await expect(counter).toBeVisible();
  await expect(counter).toContainText(/Cargando listas M3U|Sincronizando catálogos/);
  await expect(counter).not.toContainText("+");
  expect(await page.locator(".xcat-fcz-header #xcat-sync-counter").count()).toBe(0);
  await expect.poll(() => catalogPageCalls).toBe(2);
  await expect(page.locator(".xcat-card-title").filter({
    hasText: "Película privada cargada al iniciar"
  })).toBeVisible();
  await page.locator('.xcat-side-nav [data-go-screen="series"]').first().click();
  await expect(page.locator(".xcat-card-title").filter({
    hasText: "Serie privada cargada al iniciar"
  })).toBeVisible();
  expect(catalogPageCalls).toBe(2);
  await expect(counter).toBeHidden();
});

test("ZenPlay quita categorías vacías y clasifica la emisión según la guía EPG", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openZenPlay(page);

  const nav = page.locator(".xcat-side-nav");
  await expect(nav.locator("button")).toHaveCount(19);
  for (const label of [
    "EN VIVO", "INICIO", "DESTACADOS", "NOVEDADES", "RANKING", "TODO",
    "PELÍCULAS", "SERIES", "ANIME", "INFANTIL", "DOCUMENTALES", "DEPORTES",
    "NOTICIAS", "ESPECIALES", "GRATIS", "MI LISTA", "EXPLORAR", "CUENTAS", "CATÁLOGO"
  ]) {
    await expect(nav).toContainText(label);
  }
  for (const unused of ["MÚSICA", "3D", "4D", "UHD"]) {
    await expect(nav).not.toContainText(unused);
  }

  await nav.locator('[data-go-screen="documentary"]').click();
  await expect(page.locator(".xcat-card-title").filter({
    hasText: "Planeta Tierra: documental de prueba"
  })).toBeVisible();
  await expect(page.locator('[data-live-program="tv-publica"]')).toBeVisible();

  await nav.locator('[data-go-screen="live"]').click();
  await expect(page.locator(".xcat-page-head")).toContainText("Guía EPG");
  await expect(page.locator(".xcat-card-title").filter({
    hasText: "Planeta Tierra: documental de prueba"
  })).toBeVisible();
});

test("ZenPlay muestra títulos de fuentes reales y no inventa disponibilidad desde Cinemeta", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openZenPlay(page);

  const nav = page.locator(".xcat-side-nav");
  await nav.locator('[data-go-screen="movies"]').click();

  const cinemetaCard = page.locator(".xcat-card-title").filter({
    hasText: "Película recuperada desde Cinemeta"
  });
  const pflixCard = page.locator(".xcat-card-title").filter({
    hasText: "Película recuperada de PeliculasFlix"
  });

  await expect(cinemetaCard).toHaveCount(0);
  await expect(pflixCard).toBeVisible();

  await pflixCard.click();
  await expect(page.locator("#xcat-detail")).toContainText("Película recuperada de PeliculasFlix");
});

test("ZenPlay permite que solo el propietario añada listas M3U ilimitadas", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const sources = [{
    id: "m3u-source-1",
    label: "Servidor anterior",
    url: "https://provider.example.test/first.m3u",
    updatedAt: "2026-12-19T08:00:00.000Z"
  }];
  let createdSource = null;
  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: {}, canEdit: true })
  }));
  await page.route("**/xupertv/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: [] })
  }));
  await page.route("**/api/xupertv/zenplay-m3u**", async route => {
    if (new URL(route.request().url()).searchParams.get("path") !== "/sources") return route.fallback();
    if (route.request().method() === "POST") {
      createdSource = route.request().postDataJSON();
      sources.push({
        id: "m3u-source-2",
        label: createdSource.label,
        url: createdSource.url,
        updatedAt: "2026-12-19T08:30:00.000Z"
      });
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, source: { id: "m3u-source-2", label: createdSource.label }, total: sources.length })
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ sources, updatedAt: "2026-12-19T08:30:00.000Z", canEdit: true })
    });
  });
  await openZenPlay(page, undefined, { fallbackSources: true });
  await page.evaluate(() => {
    window.mediaChafaBetaAuth = async () => ({ token: "e2e-owner-token", owner: true, anonymous: false });
  });
  await page.locator('[data-go-screen="accounts"]').click();
  await expect(page.locator("#xcat-global-m3u-add-form")).toBeVisible();
  await expect(page.locator(".xcat-m3u-source-row")).toHaveCount(1);

  const testUrl = "https://provider.example.test/second.m3u?user=e2e&pass=sample";
  await page.locator("#xcat-global-m3u-label").fill("Servidor secundario");
  await page.locator("#xcat-global-m3u-url").fill(testUrl);
  await page.locator("#xcat-global-m3u-add-form button[type=submit]").click();

  await expect.poll(() => createdSource && createdSource.url).toBe(testUrl);
  await expect.poll(() => sources.length).toBe(2);
  await expect(page.locator(".xcat-m3u-source-row")).toHaveCount(2);
  await expect(page.locator(".xcat-m3u-source-row").last().locator("[data-m3u-source-url]")).toHaveValue(testUrl);
  await expect(page.locator(".xcat-m3u-source-list")).toContainText("Servidor secundario");
});

test("ZenPlay muestra el total del catálogo M3U y detalla los servidores fallidos", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const catalog = {
    updatedAt: "2026-12-19T14:00:00.000Z",
    fetchedAt: "2026-12-19T14:02:00.000Z",
    totalCount: 3,
    counts: { movie: 1, series: 1, live: 1 },
    sources: [
      { id: "main", label: "Servidor principal", updatedAt: "2026-12-19T14:00:00.000Z" },
      { id: "backup", label: "Servidor respaldo", updatedAt: "2026-12-19T14:00:00.000Z" }
    ],
    sourceStats: [
      {
        sourceId: "main", sourceLabel: "Servidor principal", status: "ok",
        entryCount: 2, streamLines: 2, usableCount: 2, skippedCount: 0,
        counts: { movie: 1, series: 1, live: 0 }, warning: "", error: "", durationMs: 120
      },
      {
        sourceId: "backup", sourceLabel: "Servidor respaldo", status: "error",
        entryCount: 0, streamLines: 0, usableCount: 0, skippedCount: 0,
        counts: { movie: 0, series: 0, live: 0 }, warning: "",
        error: "El proveedor respondió HTTP 403.", durationMs: 80
      }
    ],
    items: [
      {
        id: "main:0", sourceId: "main", sourceLabel: "Servidor principal",
        title: "Película M3U de prueba", group: "Películas", type: "movie",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=test-movie"
      },
      {
        id: "main:1", sourceId: "main", sourceLabel: "Servidor principal",
        title: "Serie M3U de prueba S01E01", group: "Series", type: "series",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=test-series"
      },
      {
        id: "main:2", sourceId: "main", sourceLabel: "Servidor principal",
        title: "Canal M3U de prueba", group: "Noticias", type: "live",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=test-live"
      }
    ],
    errors: [{ sourceId: "backup", sourceLabel: "Servidor respaldo", message: "El proveedor respondió HTTP 403." }]
  };
  await openZenPlay(page, catalog);

  const dashboard = page.locator(".xcat-m3u-catalog-panel");
  await expect(dashboard).toHaveCount(0);
  await expect(page.locator(".xcat-side-nav [data-go-screen=\"catalog\"]")).toContainText("CATÁLOGO");
  await page.locator('.xcat-side-nav [data-go-screen="catalog"]').click();
  await expect(dashboard).toBeVisible();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Película M3U de prueba" })).toBeVisible();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Serie M3U de prueba" })).toBeVisible();
  await expect(page.locator(".xcat-card-title").filter({ hasText: "Canal M3U de prueba" })).toBeVisible();
  await expect(dashboard).toContainText("CARGA PARCIAL");
  await expect(dashboard).toContainText("3");
  await expect(dashboard).toContainText("Contenidos totales");
  await expect(dashboard).toContainText("Servidor principal");
  await expect(dashboard).toContainText("Servidor respaldo");
  await expect(dashboard).toContainText("HTTP 403");

  // Los tres tipos deben poder seleccionarse directamente desde la sección Catálogo.
  const m3uMovie = page.locator(".xcat-card-title").filter({ hasText: "Película M3U de prueba" });
  await expect(m3uMovie).toBeVisible();
  await m3uMovie.click();
  await expect(page.locator("#xcat-detail")).toContainText("Película M3U de prueba");
  await page.locator("#xcat-detail [data-play-detail]").click();
  const singleServerPicker = page.locator("#xcat-m3u-server-modal");
  await expect(singleServerPicker).toBeVisible();
  await expect(singleServerPicker).toContainText("Servidor principal");
  await expect(singleServerPicker.locator("[data-m3u-server-select]")).toHaveCount(1);
  await singleServerPicker.locator("[data-m3u-server-close]").click();
  await page.locator("#xcat-detail [data-detail-close]").click();

  const m3uSeries = page.locator(".xcat-card-title").filter({ hasText: "Serie M3U de prueba" });
  await expect(m3uSeries).toBeVisible();
  await m3uSeries.click();
  await expect(page.locator("#xcat-detail #xcat-season")).toBeVisible();
  const episodeSelect=page.locator("#xcat-detail #xcat-series-episode");
  await expect(episodeSelect).toBeVisible();
  await expect(episodeSelect.locator("option")).toHaveCount(1);
  await expect(episodeSelect.locator("option").first()).toContainText("Episodio 1");
  await expect(page.locator("#xcat-detail [data-play-selected-episode]")).toBeEnabled();
  await page.locator("#xcat-detail [data-detail-close]").click();

  const m3uLive = page.locator(".xcat-card-title").filter({ hasText: "Canal M3U de prueba" });
  await expect(m3uLive).toBeVisible();
  await m3uLive.click();
  const liveServerPicker=page.locator("#xcat-m3u-server-modal");
  await expect(liveServerPicker).toBeVisible();
  await expect(liveServerPicker).toContainText("Servidor principal");
  await expect(liveServerPicker.locator("[data-m3u-server-select]")).toHaveCount(1);
  await liveServerPicker.locator("[data-m3u-server-select]").first().click();
  await expect(page.locator("#xcat-player")).toBeVisible();
  await expect(page.locator("#xcat-player-title")).toContainText("Canal M3U de prueba");
});

test("ZenPlay deja la gestión M3U en solo lectura para el resto de usuarios", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: {}, canEdit: false })
  }));
  await page.route("**/xupertv/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: [] })
  }));
  await openZenPlay(page, {
    sources: [{ id: "one", label: "Servidor visible", updatedAt: "2026-12-19T08:00:00Z" }],
    items: [],
    errors: []
  });
  await page.evaluate(() => {
    window.mediaChafaBetaAuth = async () => ({ token: "e2e-viewer-token", owner: false, anonymous: false });
  });
  await page.locator('[data-go-screen="accounts"]').click();
  await expect(page.locator(".xcat-global-m3u-readonly")).toBeVisible();
  await expect(page.locator("#xcat-global-m3u-add-form")).toHaveCount(0);
  await expect(page.locator("[data-global-m3u-edit]")).toHaveCount(0);
  await expect(page.locator("[data-global-m3u-delete]")).toHaveCount(0);
  await expect(page.locator(".xcat-global-m3u-readonly")).toContainText("SOLO LECTURA");
});

test("ZenPlay recupera la M3U local anterior y la publica al iniciar como propietario", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const legacyUrl = "https://provider.example.test/legacy.m3u?user=old&pass=sample";
  let createdSource = null;
  let publicCatalog = { updatedAt: null, sources: [], items: [], errors: [] };

  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: {}, canEdit: false })
  }));
  await page.route("**/xupertv/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: [] })
  }));
  await page.route("**/api/xupertv/zenplay-m3u**", async route => {
    if (new URL(route.request().url()).searchParams.get("path") !== "/sources") return route.fallback();
    if (route.request().method() === "POST") {
      createdSource = route.request().postDataJSON();
      publicCatalog = {
        updatedAt: "2026-12-19T13:00:00.000Z",
        sources: [{ id: "legacy-migrated", label: createdSource.label, updatedAt: "2026-12-19T13:00:00.000Z" }],
        items: [{
          id: "legacy-migrated:0", sourceId: "legacy-migrated", sourceLabel: createdSource.label,
          title: "Canal recuperado de la M3U anterior", type: "live", group: "Noticias",
          logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=legacy"
        }],
        errors: []
      };
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, source: { id: "legacy-migrated", label: createdSource.label }, total: 1 })
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ sources: [], updatedAt: null, canEdit: true })
    });
  });
  await openZenPlay(page, () => publicCatalog, { fallbackSources: true });
  await page.evaluate(url => {
    localStorage.setItem("mediachafa-zenplay-m3u-source", url);
    window.mediaChafaBetaAuth = async () => ({
      token: "e2e-owner-token",
      owner: true,
      anonymous: false
    });
  }, legacyUrl);
  await page.locator('[data-go-screen="accounts"]').first().click();

  await expect.poll(() => createdSource && createdSource.url).toBe(legacyUrl);
  await expect(page.locator(".xcat-global-m3u-manager")).toBeVisible();
  await expect(page.locator(".xcat-m3u-source-row")).toHaveCount(1);
  await expect(page.locator(".xcat-global-m3u-manager")).toContainText("Lista M3U principal");
  await expect.poll(() => page.evaluate(() => localStorage.getItem("mediachafa-zenplay-m3u-source"))).toBeNull();
});

test("ZenPlay muestra al reproducir solo los servidores que contienen el título", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openZenPlay(page, {
    updatedAt: "2026-12-19T08:00:00Z",
    sources: [
      { id: "north", label: "Servidor Norte", updatedAt: "2026-12-19T08:00:00Z" },
      { id: "south", label: "Servidor Sur", updatedAt: "2026-12-19T08:00:00Z" }
    ],
    items: [
      {
        id: "north:0", sourceId: "north", sourceLabel: "Servidor Norte",
        title: "Película compartida de prueba", type: "movie", group: "Películas",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=opaque-north"
      },
      {
        id: "south:0", sourceId: "south", sourceLabel: "Servidor Sur",
        title: "Película compartida de prueba", type: "movie", group: "Cine",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=opaque-south"
      },
      {
        id: "south:1", sourceId: "south", sourceLabel: "Servidor Sur",
        title: "Película exclusiva del Sur", type: "movie", group: "Películas",
        logo: "", streamUrl: "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=opaque-solo"
      }
    ]
  });

  await page.locator('.xcat-side-nav [data-go-screen="movies"]').first().click();
  const movie = page.locator(".xcat-card-title").filter({ hasText: "Película compartida de prueba" });
  await expect(movie).toBeVisible();
  await movie.click();
  await expect(page.locator("#xcat-detail")).toContainText("Película compartida de prueba");
  await expect(page.locator("#xcat-m3u-server-modal")).toHaveCount(0);

  await page.locator("#xcat-detail [data-play-detail]").click();
  const picker = page.locator("#xcat-m3u-server-modal");
  await expect(picker).toBeVisible();
  await expect(picker).toContainText("Servidor Norte");
  await expect(picker).toContainText("Servidor Sur");
  await expect(picker.locator("[data-m3u-server-select]")).toHaveCount(2);
  await expect(picker).not.toContainText("Película exclusiva del Sur");
});
