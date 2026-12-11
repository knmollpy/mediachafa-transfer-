const SITE = "https://repelisplus.onl";
const SITE_ORIGIN = new URL(SITE).origin;
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};

const MOVIE_CATEGORIES = new Set([
  "anime", "documentales", "peliculas-de-terror", "peliculas-de-accion",
  "peliculas-para-ver-en-familia", "peliculas-espanolas", "peliculas-romanticas",
  "peliculas-de-navidad", "peliculas-de-comedia", "peliculas-del-oeste",
  "peliculas-de-ciencia-ficcion", "peliculas-de-zombies", "basadas-en-hechos-reales",
  "peliculas-cristianas", "comedia-espanola", "peliculas-de-animacion",
  "peliculas-de-perros", "cine-clasico", "peliculas-de-halloween",
  "peliculas-de-vampiros", "peliculas-de-aventuras", "peliculas-de-suspense",
  "peliculas-de-guerra", "peliculas-de-tiburones"
]);
const SERIES_CATEGORIES = new Set([
  "series-turcas", "series-espanolas", "telenovelas", "series-coreanas",
  "series-policiacas", "series-historicas", "series-de-epoca", "series-de-los-90",
  "series-infantiles", "series-juveniles", "series-romanticas", "series-antiguas",
  "animadas", "series-de-abogados", "series-francesas", "series-de-vampiros",
  "series-de-terror", "series-de-ciencia-ficcion", "series-de-los-80",
  "series-de-zombies", "series-de-misterio", "series-de-comedia", "series-de-mafia",
  "series-turcas-de-amor"
]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function getAttr(source, name) {
  const pattern = new RegExp("(?:^|\\s)" + name + "\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))", "i");
  const match = String(source || "").match(pattern);
  return match ? String(match[1] || match[2] || match[3] || "").trim() : "";
}

function decodeEntities(value) {
  return String(value || "")
    .replace(/&nbsp;|&#160;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Math.min(0x10ffff, Number(code) || 0)));
}

function htmlText(value) {
  return decodeEntities(String(value || "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " "))
    .replace(/[\t\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function safeHttps(value, base) {
  try {
    const url = new URL(value, base || SITE);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

async function fetchSitePage(path, ttl = 600) {
  const url = new URL(path, SITE);
  if (url.origin !== SITE_ORIGIN || !/^\/(?:peliculas|series)(?:\/[a-z0-9-]+)?\/?$/i.test(url.pathname)) {
    throw new Error("Ruta de catálogo no permitida.");
  }
  const request = new Request(url.href, { method: "GET" });
  try {
    const cache = caches.default;
    const cached = await cache.match(request);
    if (cached) {
      const storedAt = Number(cached.headers.get("X-Repelis-Cached-At") || 0);
      if (storedAt && Date.now() - storedAt < ttl * 1000) return await cached.text();
    }
  } catch {}

  const response = await fetch(url.href, {
    method: "GET",
    redirect: "follow",
    headers: {
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "es-AR,es;q=0.9,en;q=0.5",
      "Referer": SITE + "/",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"
    },
    signal: AbortSignal.timeout(14000)
  });
  if (!response.ok) throw new Error("RepelisPlus respondió HTTP " + response.status + " al consultar " + url.pathname + ".");
  const finalUrl = new URL(response.url || url.href);
  if (finalUrl.origin !== SITE_ORIGIN) throw new Error("El catálogo redirigió fuera del dominio esperado.");
  const html = await response.text();
  if (!html || html.length < 500) throw new Error("RepelisPlus devolvió una página vacía.");
  try {
    const cache = caches.default;
    const headers = new Headers({ "Content-Type": "text/html; charset=utf-8", "X-Repelis-Cached-At": String(Date.now()) });
    await cache.put(request, new Response(html, { status: 200, headers }));
  } catch {}
  return html;
}

function titleFromAnchor(attrs, inner, fallback) {
  const imgMatch = inner.match(/<img\b([^>]*)>/i);
  const imgAttrs = imgMatch ? imgMatch[1] : "";
  const raw = getAttr(attrs, "data-title") || getAttr(attrs, "title") ||
    getAttr(attrs, "aria-label") || getAttr(imgAttrs, "alt") || htmlText(inner);
  let title = htmlText(raw)
    .replace(/\b(?:19|20)\d{2}\b/g, " ")
    .replace(/\b(?:10|[0-9])[,.][0-9]\b/g, " ")
    .replace(/[★☆⭐]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!title || /^(?:todo|mostrar mas|mostrar más|ver ahora|peliculas|películas|series|anime)$/i.test(title)) title = fallback;
  return title;
}

function posterFromAnchor(inner, pageUrl) {
  const match = inner.match(/<img\b([^>]*)>/i);
  if (!match) return "";
  const attrs = match[1];
  const srcset = getAttr(attrs, "srcset").split(",")[0].trim().split(/\s+/)[0];
  const src = getAttr(attrs, "data-src") || getAttr(attrs, "data-lazy-src") ||
    getAttr(attrs, "data-original") || getAttr(attrs, "src") || srcset;
  return safeHttps(src, pageUrl);
}

function parseListing(html, pagePath, type, category) {
  const pageUrl = new URL(pagePath, SITE).href;
  const excluded = type === "movie" ? MOVIE_CATEGORIES : SERIES_CATEGORIES;
  const found = new Map();
  const anchorPattern = /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi;
  let match;
  while ((match = anchorPattern.exec(html))) {
    const attrs = match[1] || "";
    const inner = match[2] || "";
    const href = getAttr(attrs, "href");
    if (!href) continue;
    let target;
    try { target = new URL(href, pageUrl); } catch { continue; }
    if (target.origin !== SITE_ORIGIN) continue;
    const route = target.pathname.match(/^\/(peliculas|series)\/([a-z0-9-]+)\/?$/i);
    if (!route || route[1].toLowerCase() !== (type === "movie" ? "peliculas" : "series")) continue;
    const slug = route[2].toLowerCase();
    if (excluded.has(slug) || slug.length < 2) continue;
    if (/^(todo|popular|novedades|que-ver)$/i.test(slug)) continue;
    const title = titleFromAnchor(attrs, inner, slug.replace(/-/g, " "));
    if (!title || title.length < 2 || title.length > 160) continue;
    if (/^(inicio|peliculas|películas|series|categorias|categorías|mostrar mas|mostrar más)$/i.test(title)) continue;
    const text = htmlText(inner);
    const year = (text.match(/\b(?:19|20)\d{2}\b/) || [])[0] || "";
    const rating = (text.match(/\b(?:10|[0-9])[,.][0-9]\b/) || [])[0] || "";
    const poster = posterFromAnchor(inner, pageUrl);
    const item = {
      id: "repelis-" + type + "-" + slug,
      repelisSlug: slug,
      repelisPage: target.href,
      type,
      category: category || (type === "movie" ? "movie" : "series"),
      title,
      poster,
      backdrop: poster,
      year,
      rating,
      genres: category === "anime" ? ["Anime"] : [],
      synopsis: "",
      source: "RepelisPlus",
      sourceName: "RepelisPlus"
    };
    const key = type + ":" + slug;
    if (!found.has(key) || category === "anime") found.set(key, item);
  }
  return Array.from(found.values());
}

async function listCatalog() {
  const pages = [
    { path: "/peliculas", type: "movie", category: "movie" },
    { path: "/series", type: "series", category: "series" },
    { path: "/peliculas/anime", type: "movie", category: "anime" },
    { path: "/series/animadas", type: "series", category: "anime" }
  ];
  const results = await Promise.allSettled(pages.map(async page => {
    const html = await fetchSitePage(page.path, 600);
    return parseListing(html, page.path, page.type, page.category);
  }));
  const combined = new Map();
  const errors = [];
  for (let i = 0; i < results.length; i++) {
    const result = results[i];
    if (result.status === "fulfilled") {
      for (const item of result.value) {
        const key = item.type + ":" + item.repelisSlug;
        if (!combined.has(key) || item.category === "anime") combined.set(key, item);
      }
    } else {
      errors.push(pages[i].path + ": " + String(result.reason && result.reason.message || result.reason));
    }
  }
  const items = Array.from(combined.values()).slice(0, 900);
  if (!items.length) throw new Error(errors[0] || "No se encontraron fichas públicas en el catálogo.");
  return {
    items,
    counts: {
      movies: items.filter(item => item.type === "movie" && item.category !== "anime").length,
      series: items.filter(item => item.type === "series" && item.category !== "anime").length,
      anime: items.filter(item => item.category === "anime").length
    },
    partial: errors.length > 0,
    errors
  };
}

function metadataFromPage(html, pageUrl, item) {
  const result = Object.assign({}, item);
  const tags = html.match(/<meta\b[^>]*>/gi) || [];
  for (const tag of tags) {
    const attrs = tag.slice(5, -1);
    const key = (getAttr(attrs, "property") || getAttr(attrs, "name")).toLowerCase();
    const value = decodeEntities(getAttr(attrs, "content"));
    if (!value) continue;
    if (key === "og:title") result.title = htmlText(value).slice(0, 160);
    else if (key === "og:description") result.synopsis = htmlText(value).slice(0, 1600);
    else if (key === "og:image") result.poster = safeHttps(value, pageUrl) || result.poster;
    else if (key === "article:published_time") result.year = value.slice(0, 4);
  }
  if (result.poster && !result.backdrop) result.backdrop = result.poster;
  const iframeCandidates = [];
  const iframePattern = /<iframe\b([^>]*)>/gi;
  let match;
  while ((match = iframePattern.exec(html))) {
    const attrs = match[1] || "";
    const raw = getAttr(attrs, "src") || getAttr(attrs, "data-src") || getAttr(attrs, "data-lazy-src");
    const src = safeHttps(raw, pageUrl);
    if (!src) continue;
    if (/google-analytics|googletagmanager|doubleclick|googleads|adservice|recaptcha|captcha|facebook|analytics/i.test(src)) continue;
    const descriptor = (attrs + " " + src).toLowerCase();
    const score = (/(?:player|embed|video|stream)/.test(descriptor) ? 10 : 0) +
      (new URL(src).hostname.endsWith("repelisplus.onl") ? 2 : 0);
    iframeCandidates.push({ src, score });
  }
  iframeCandidates.sort((a, b) => b.score - a.score);
  result.playerUrl = iframeCandidates.length ? iframeCandidates[0].src : pageUrl;
  result.pageUrl = pageUrl;
  result.playerMode = iframeCandidates.length ? "embed" : "sandboxed-page";
  return result;
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "list";
  try {
    if (action === "list") return json(await listCatalog());
    if (action === "detail") {
      const raw = url.searchParams.get("url") || "";
      let page;
      try { page = new URL(raw); } catch { return json({ error: "Ficha de RepelisPlus inválida." }, 400); }
      if (page.origin !== SITE_ORIGIN || !/^\/(?:peliculas|series)\/[a-z0-9-]+\/?$/i.test(page.pathname)) {
        return json({ error: "La ficha no pertenece al catálogo permitido." }, 403);
      }
      const html = await fetchSitePage(page.pathname, 180);
      const item = {
        id: "repelis-" + page.pathname.replace(/^\//, "").replace(/\//g, "-"),
        type: page.pathname.startsWith("/series/") ? "series" : "movie",
        source: "RepelisPlus",
        sourceName: "RepelisPlus",
        repelisPage: page.href
      };
      return json(metadataFromPage(html, page.href, item));
    }
    if (action === "health") return json({ ok: true, source: SITE });
    return json({ error: "Acción no válida." }, 400);
  } catch (error) {
    console.error("XuperTV RepelisPlus:", error instanceof Error ? error.message : String(error));
    return json({ error: error instanceof Error ? error.message : "No se pudo consultar RepelisPlus." }, 502);
  }
}