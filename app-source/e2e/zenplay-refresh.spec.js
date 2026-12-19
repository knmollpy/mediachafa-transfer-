import { test, expect } from "@playwright/test";

async function openZenPlay(page) {
  await page.route("https://zenplay-global-m3u.nxmollpy.workers.dev/playlist", route => route.fulfill({
    status: 200,
    contentType: "application/vnd.apple.mpegurl",
    headers: { "X-M3U-Base-URL": "https://provider.example.test/" },
    body: `#EXTM3U
#EXTINF:-1 group-title="Noticias",Canal compartido de prueba
https://provider.example.test/live/test.m3u8`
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

test("ZenPlay quita categorías vacías y clasifica la emisión según la guía EPG", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openZenPlay(page);

  const nav = page.locator(".xcat-side-nav");
  await expect(nav.locator("button")).toHaveCount(18);
  for (const label of [
    "EN VIVO", "INICIO", "DESTACADOS", "NOVEDADES", "RANKING", "TODO",
    "PELÍCULAS", "SERIES", "ANIME", "INFANTIL", "DOCUMENTALES", "DEPORTES",
    "NOTICIAS", "ESPECIALES", "GRATIS", "MI LISTA", "EXPLORAR", "CUENTAS"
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

test("ZenPlay muestra la administración de M3U global solo a la cuenta propietaria", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  let publishedUrl = "";
  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: {}, canEdit: true })
  }));
  await page.route("**/xupertv/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: [] })
  }));
  await page.route("https://zenplay-global-m3u.nxmollpy.workers.dev/", route => {
    if (route.request().method() === "PUT") {
      publishedUrl = route.request().postDataJSON().url;
      return route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({ ok: true, updatedAt: "2026-12-19T08:00:00.000Z" })
      });
    }
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({ url: "", updatedAt: null, canEdit: true })
    });
  });
  await openZenPlay(page);
  await page.evaluate(() => {
    window.mediaChafaBetaAuth = async () => ({
      token: "e2e-owner-token",
      owner: true,
      anonymous: false
    });
  });
  await page.locator('[data-go-screen="accounts"]').click();
  await expect(page.locator("#xcat-global-m3u-url")).toBeVisible();
  await expect(page.locator("[data-global-m3u-save]")).toContainText("Guardar y publicar para todos");

  const testUrl = "https://provider.example.test/get.php?username=e2e&password=not-a-real-secret";
  await page.locator("#xcat-global-m3u-url").fill(testUrl);
  await page.locator("[data-global-m3u-save]").click();
  await expect.poll(() => publishedUrl).toBe(testUrl);
  await expect(page.locator("#xcat-status-top")).toContainText("Catálogo M3U compartido actualizado", { timeout: 10000 });
});

test("ZenPlay deja la M3U global en solo lectura para otros usuarios", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.route("https://mediachafa-storage.nxmollpy.workers.dev/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: {}, canEdit: false })
  }));
  await page.route("**/xupertv/accounts", route => route.fulfill({
    contentType: "application/json",
    body: JSON.stringify({ accounts: [] })
  }));
  await openZenPlay(page);
  await page.evaluate(() => {
    window.mediaChafaBetaAuth = async () => ({
      token: "e2e-viewer-token",
      owner: false,
      anonymous: false
    });
  });
  await page.locator('[data-go-screen="accounts"]').click();
  await expect(page.locator(".xcat-global-m3u-readonly")).toBeVisible();
  await expect(page.locator("#xcat-global-m3u-url")).toHaveCount(0);
  await expect(page.locator("[data-global-m3u-save]")).toHaveCount(0);
  await expect(page.locator(".xcat-global-m3u-readonly")).toContainText("SOLO LECTURA");
});

test("ZenPlay carga la misma M3U pública en el catálogo de cualquier dispositivo", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await openZenPlay(page);
  await expect(page.locator(".xcat-channel-item").filter({
    hasText: "Canal compartido de prueba"
  })).toBeVisible({ timeout: 10000 });
});
