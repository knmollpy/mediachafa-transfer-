import { test, expect } from "@playwright/test";

async function openZenPlay(page) {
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

test("ZenPlay vuelve a mostrar el catálogo de películas y las fichas de PeliculasFlix", async ({ page }) => {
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

  await expect(cinemetaCard).toBeVisible();
  await expect(pflixCard).toBeVisible();

  await cinemetaCard.click();
  await expect(page.locator("#xcat-detail")).toContainText("Película recuperada desde Cinemeta");
  await expect(page.locator("#xcat-detail [data-open-source]")).toBeVisible();
});
