const SOURCES = [
  {
    channelId: "UCcwAhRYAH_BZm203kdgE5iA",
    name: "FILMIX en Español",
    language: "es",
    url: "https://www.youtube.com/@FILMIXenEspañol"
  },
  {
    channelId: "UCH6uKFPQcZLihwbnzxnw1dA",
    name: "V Español",
    language: "es",
    url: "https://www.youtube.com/@VEspanol"
  }
];

const CACHE_SECONDS = 1800;
const STALE_CACHE_SECONDS = 7 * 24 * 60 * 60;
const MAX_PER_SOURCE = 15;
const MAX_TOTAL_ITEMS = 100;

function json(data, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "public, max-age=0, s-maxage=" + CACHE_SECONDS,
    "X-Content-Type-Options": "nosniff"
  });
  for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  return new Response(JSON.stringify(data), { status, headers });
}

function makeCacheKey(request) {
  const origin = new URL(request.url).origin;
  return new Request(new URL("/_xuper-cache/licensed-films", origin).href, { method: "GET" });
}

async function readCatalogCache(cache, key) {
  if (!cache || !key) return null;
  try {
    const response = await cache.match(key);
    if (!response) return null;
    const savedAt = Number(response.headers.get("X-Xuper-Cached-At") || 0);
    if (!savedAt) return null;
    const ageSeconds = Math.max(0, (Date.now() - savedAt) / 1000);
    if (ageSeconds > STALE_CACHE_SECONDS) return null;
    return { data: await response.json(), stale: ageSeconds > CACHE_SECONDS };
  } catch {
    return null;
  }
}

async function writeCatalogCache(cache, key, data) {
  if (!cache || !key || !data || !Array.isArray(data.items) || !data.items.length) return;
  try {
    const headers = new Headers({
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=" + STALE_CACHE_SECONDS,
      "X-Xuper-Cached-At": String(Date.now())
    });
    await cache.put(key, new Response(JSON.stringify(data), { status: 200, headers }));
  } catch {
    // El caché es opcional: un fallo de caché no debe interrumpir el catálogo.
  }
}

function decodeXml(value) {
  return String(value || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(0x10ffff, Number(n) || 0)))
    .replace(/&#x([\da-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(0x10ffff, parseInt(n, 16) || 0)))
    .replace(/\s+/g, " ")
    .trim();
}

function tag(source, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = String(source || "").match(new RegExp("<" + escaped + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + escaped + ">", "i"));
  return match ? decodeXml(match[1].replace(/<[^>]+>/g, " ")) : "";
}

function attribute(source, name) {
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = String(source || "").match(new RegExp("\\b" + escaped + "\\s*=\\s*['\"]([^'\"]+)['\"]", "i"));
  return match ? decodeXml(match[1]) : "";
}

function normalizeFilmText(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

function isFullSpanishMovie(title, description, source) {
  const titleValue = normalizeFilmText(title);
  const value = titleValue + " " + normalizeFilmText(description);
  if (/\b(trailer|teaser|avance|shorts?|clip|escena|entrevista|behind the scenes|making of|promo)\b/.test(titleValue)) return false;
  const isFeature = /\bpelicula(?:s)?\s+completa(?:s)?\b|\blargometraje\b|\bfull\s+(?:[a-z]+\s+)?movies?\b|\bfull[- ]length\s+(?:feature\s+)?film\b|\bpelicula\s+entera\b/.test(value);
  const isSpanish = /\b(espanol|spanish|latino|latina|castellano|pelicula(?:s)?\s+completa(?:s)?)\b/.test(value);
  const explicitlyEnglish = /\b(in english|movie in english|film in english|english audio|audio in english)\b/.test(value);
  return isFeature && !explicitlyEnglish && (isSpanish || Boolean(source && source.language === "es"));
}

function parseFeed(xml, source) {
  const items = [];
  for (const entry of String(xml || "").matchAll(/<entry\b[^>]*>([\s\S]*?)<\/entry>/gi)) {
    const body = entry[1];
    const videoId = tag(body, "yt:videoId");
    const title = tag(body, "title");
    const mediaGroup = (body.match(/<media:group\b[^>]*>[\s\S]*?<\/media:group>/i) || [])[0] || "";
    const description = tag(mediaGroup, "media:description").slice(0, 650);
    if (!/^[\w-]{11}$/.test(videoId) || !isFullSpanishMovie(title, description, source)) continue;
    const publishedAt = tag(body, "published") || tag(body, "updated");
    const thumbnailMatch = mediaGroup.match(/<media:thumbnail\b[^>]*>/i);
    const thumbnail = thumbnailMatch ? attribute(thumbnailMatch[0], "url") : "";
    items.push({
      videoId,
      title: title.slice(0, 180),
      description,
      thumbnail: /^https:\/\//i.test(thumbnail) ? thumbnail : "https://i.ytimg.com/vi/" + videoId + "/hqdefault.jpg",
      publishedAt,
      sourceName: source.name,
      sourceUrl: source.url
    });
  }
  return items.slice(0, MAX_PER_SOURCE);
}

async function loadSource(source) {
  const url = "https://www.youtube.com/feeds/videos.xml?channel_id=" + encodeURIComponent(source.channelId);
  const response = await fetch(url, {
    headers: {
      "Accept": "application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
      "User-Agent": "Mozilla/5.0 (compatible; MediaChafaCatalog/1.0)"
    },
    cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true }
  });
  if (!response.ok) throw new Error(source.name + " respondió HTTP " + response.status);
  const xml = await response.text();
  if (!xml.includes("<feed") || !xml.includes("<entry")) throw new Error(source.name + " no devolvió un feed válido.");
  return parseFeed(xml, source);
}

export async function onRequestGet({ request }) {
  let cache = null;
  let cacheKey = null;
  let cached = null;
  try {
    cache = caches.default;
    cacheKey = makeCacheKey(request);
    cached = await readCatalogCache(cache, cacheKey);
  } catch {
    cache = null;
    cacheKey = null;
  }

  if (cached && !cached.stale) {
    return json(cached.data, 200, { "X-Xuper-Catalog-Cache": "hit" });
  }

  const results = await Promise.allSettled(SOURCES.map(loadSource));
  const freshItems = [];
  const errors = [];
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    if (result.status === "fulfilled") freshItems.push(...result.value);
    else errors.push(String(result.reason && result.reason.message || result.reason || SOURCES[index].name));
  }

  // Mezclar la última respuesta válida con los feeds actuales: una fuente caída
  // no debe borrar películas que ya estaban disponibles.
  const byVideoId = new Map();
  const cachedItems = cached && cached.data && Array.isArray(cached.data.items) ? cached.data.items : [];
  for (const item of cachedItems) {
    if (item && /^[-_a-zA-Z0-9]{11}$/.test(String(item.videoId || ""))) {
      byVideoId.set(String(item.videoId), item);
    }
  }
  for (const item of freshItems) {
    if (item && /^[-_a-zA-Z0-9]{11}$/.test(String(item.videoId || ""))) {
      byVideoId.set(String(item.videoId), item);
    }
  }
  const unique = Array.from(byVideoId.values())
    .sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0))
    .slice(0, MAX_TOTAL_ITEMS);

  const payload = {
    items: unique,
    count: unique.length,
    sources: SOURCES.map(source => ({ name: source.name, url: source.url })),
    errors,
    stale: Boolean(errors.length && !freshItems.length && cachedItems.length)
  };

  // No renovar la antigüedad de una respuesta vieja cuando ambos feeds fallan.
  if (cache && cacheKey && unique.length && (!errors.length || freshItems.length)) {
    await writeCatalogCache(cache, cacheKey, payload);
  }

  // La API responde con JSON incluso cuando los feeds están caídos para que el
  // cliente conserve el catálogo anterior y pueda mostrar el botón de reintento.
  return json(payload, 200, {
    "X-Xuper-Catalog-Cache": payload.stale ? "stale" : (freshItems.length ? "refreshed" : "fallback")
  });
}
