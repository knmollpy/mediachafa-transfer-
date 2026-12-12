const ADDON_BASE = "https://pigamer37.alwaysdata.net";
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
const STALE_CACHE_SECONDS = 24 * 60 * 60;

function json(data, status = 200, extraHeaders = {}) {
  const headers = new Headers(HEADERS);
  for (const [name, value] of Object.entries(extraHeaders)) headers.set(name, value);
  return new Response(JSON.stringify(data), { status, headers });
}

function allowedPath(path) {
  if (!path || path.length > 1800 || !path.startsWith("/") || path.includes("..") || path.includes("\\\\")) return false;
  const configuredExternalStream = path.startsWith("/externalStreams=true/stream/");
  const routePath = configuredExternalStream ? path.slice("/externalStreams=true".length) : path;
  if (configuredExternalStream && !routePath.startsWith("/stream/")) return false;
  const routePattern = new RegExp("^/(?:catalog|meta|stream)/(?:series|movie)/[A-Za-z0-9._~:%|=&+-]+[.]json$", "i");
  return routePattern.test(routePath);
}

function retryableStatus(status) {
  return [408, 425, 429, 500, 502, 503, 504].includes(status) || (status >= 520 && status <= 529);
}

function wait(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function makeCacheKey(path, origin) {
  const url = new URL("/_xuper-cache/anime", origin);
  url.searchParams.set("path", path);
  return new Request(url.href, { method: "GET" });
}

async function readCached(cache, key, allowStale = false) {
  if (!cache || !key) return null;
  try {
    const response = await cache.match(key);
    if (!response) return null;
    const cachedAt = Number(response.headers.get("X-Xuper-Cached-At") || 0);
    const ttl = Number(response.headers.get("X-Xuper-TTL") || 0);
    if (!cachedAt || !ttl) return null;
    const ageSeconds = Math.max(0, (Date.now() - cachedAt) / 1000);
    const fresh = ageSeconds <= ttl;
    if (!fresh && (!allowStale || ageSeconds > STALE_CACHE_SECONDS)) return null;
    return { data: await response.json(), stale: !fresh };
  } catch {
    return null;
  }
}

async function writeCached(cache, key, data, ttlSeconds = 300) {
  if (!cache || !key) return;
  try {
    const headers = new Headers(HEADERS);
    headers.set("Cache-Control", "public, max-age=" + (ttlSeconds < 300 ? ttlSeconds : STALE_CACHE_SECONDS));
    headers.set("X-Xuper-Cached-At", String(Date.now()));
    headers.set("X-Xuper-TTL", String(ttlSeconds));
    await cache.put(key, new Response(JSON.stringify(data), { status: 200, headers }));
  } catch {
    // El caché es una mejora opcional: un fallo de caché nunca debe interrumpir Xuper TV.
  }
}

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const path = requestUrl.searchParams.get("path") || "";
  const configuredExternalStream = path.startsWith("/externalStreams=true/stream/");
  if (!allowedPath(path)) return json({ error: "Ruta de catálogo Anime no válida." }, 400);

  const routePath = path.startsWith("/externalStreams=true/stream/")
    ? path.slice("/externalStreams=true".length)
    : path;
  const isStream = routePath.startsWith("/stream/");
  const cacheable = (/^\/(?:catalog|meta|stream)\//i).test(routePath);
  let cache = null;
  let cacheKey = null;
  let staleData = null;
  let freshData = null;
  if (cacheable) {
    try {
      cache = caches.default;
      cacheKey = makeCacheKey(path, requestUrl.origin);
      const cached = await readCached(cache, cacheKey, !isStream);
      if (cached && !cached.stale) freshData = cached.data;
      else if (cached && !isStream) staleData = cached.data;
    } catch {
      cache = null;
      cacheKey = null;
    }
  }
  if (cacheable && freshData) {
    return json(freshData, 200, { "X-Xuper-Cache": "hit" });
  }

  let lastStatus = 0;
  let lastError = null;
  const timeoutMs = isStream ? 8000 : 12000;
  const maxAttempts = isStream ? 1 : 2;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      // Keep the provider's externalStreams=true route prefix when forwarding.
      // The normalized routePath is only for validation and stream detection; removing
      // this prefix silently disables external players and can make a valid episode
      // look like an upstream 502/empty response.
      const upstreamPath = configuredExternalStream ? path : routePath;
      const target = new URL(upstreamPath, ADDON_BASE);
      if (target.origin !== ADDON_BASE) return json({ error: "Origen Anime no permitido." }, 403);
      const upstream = await fetch(target.href, {
        method: "GET",
        headers: {
          "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/152.0.0.0 Safari/537.36"
        },
        redirect: "follow",
        signal: AbortSignal.timeout(timeoutMs)
      });

      if (!upstream.ok) {
        lastStatus = upstream.status;
        const detail = "La fuente Anime respondió HTTP " + upstream.status + ".";
        if (retryableStatus(upstream.status) && attempt < maxAttempts - 1) {
          await wait(350);
          continue;
        }
        if (retryableStatus(upstream.status)) {
          lastError = detail;
          break;
        }
        if (!isStream && staleData) return json(staleData, 200, { "X-Xuper-Cache": "stale" });
        return json({ error: detail, upstreamStatus: upstream.status, retryable: false }, upstream.status);
      }

      const body = await upstream.text();
      let data;
      try {
        data = JSON.parse(body);
      } catch {
        lastError = "La fuente Anime devolvió una respuesta que no es JSON válido.";
        lastStatus = 502;
        if (attempt < maxAttempts - 1) {
          await wait(250 + attempt * 200);
          continue;
        }
        break;
      }

      if (data && data.error) {
        lastError = String(data.error);
        lastStatus = 502;
        if (attempt < maxAttempts - 1) {
          await wait(250 + attempt * 200);
          continue;
        }
        break;
      }

      const hasStreamResults = Array.isArray(data && data.streams) && data.streams.length > 0;
      if (cacheable && (!isStream || hasStreamResults)) {
        await writeCached(cache, cacheKey, data, isStream ? 60 : 300);
      }
      return json(data);
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
      const timedOut = /timeout|timed out|aborted/i.test(String(lastError || ""));
      const retryLimit = timedOut ? Math.min(2, maxAttempts) : maxAttempts;
      if (attempt + 1 < retryLimit) {
        await wait(300 + attempt * 250);
        continue;
      }
    }
  }

  if (cacheable && staleData) {
    return json(staleData, 200, { "X-Xuper-Cache": "stale" });
  }

  const message = lastStatus
    ? "El proveedor de anime respondió HTTP " + lastStatus + " y no pudo entregar los reproductores de este capítulo."
    : /timeout|timed out/i.test(String(lastError || ""))
      ? "La fuente Anime tardó demasiado en responder. Probá nuevamente en un momento."
      : "No se pudo conectar con la fuente Anime. El proveedor externo puede estar temporalmente fuera de servicio.";
  const status = lastStatus ? 503 : 504;
  console.error("XuperTV Anime proxy:", message, lastError || "");
  return json({ error: message, upstreamStatus: lastStatus || null, retryable: true }, status);
}
