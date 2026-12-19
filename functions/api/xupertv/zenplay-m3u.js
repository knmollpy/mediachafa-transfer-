const UPSTREAM_ORIGIN = "https://zenplay-global-m3u.nxmollpy.workers.dev";
const ROUTE = "/api/xupertv/zenplay-m3u";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

function localStreamUrl(token, origin, sourceParams) {
  const url = new URL(ROUTE, origin);
  url.searchParams.set("path", "/stream");
  url.searchParams.set("token", token);
  for (const key of ["i", "h"]) {
    const value = sourceParams && sourceParams.get(key);
    if (value !== null && value !== undefined && value !== "") {
      url.searchParams.set(key, value);
    }
  }
  return url.href;
}

function rewriteStreamUrl(value, origin) {
  try {
    const parsed = new URL(String(value || ""));
    if (parsed.origin !== UPSTREAM_ORIGIN || parsed.pathname !== "/stream") return value;
    const token = parsed.searchParams.get("token");
    return token ? localStreamUrl(token, origin, parsed.searchParams) : value;
  } catch {
    return value;
  }
}

function rewritePlaylist(body, origin) {
  const workerStream = /https:\/\/zenplay-global-m3u\.nxmollpy\.workers\.dev\/stream\?token=([^\s"'<>]+)/g;
  return String(body || "").replace(workerStream, match => rewriteStreamUrl(match, origin));
}

const CATALOG_STREAM_URL =
  /https:\/\/zenplay-global-m3u\.nxmollpy\.workers\.dev\/stream\?token=([A-Za-z0-9_-]+)(?:&i=(\d+))?(?:&h=([A-Za-z0-9]+))?/g;

function rewriteCatalogChunk(chunk, origin) {
  const localPrefix = origin + ROUTE + "?path=%2Fstream&token=";
  return chunk.replace(CATALOG_STREAM_URL, (_match, token, index, fingerprint) =>
    localPrefix + token +
    (index !== undefined ? "&i=" + index : "") +
    (fingerprint ? "&h=" + fingerprint : "")
  );
}

// Reescribe el JSON mientras viaja, sin convertir las 80.000+ entradas en
// objetos ni crear una segunda copia completa al serializarlo.
function rewriteCatalogStream(body, origin) {
  if (!body) return null;

  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const marker = "https://zenplay-global-m3u.nxmollpy.workers.dev/stream?token=";
  const keepTail = 2048;
  let carry = "";

  const transform = new TransformStream({
    transform(chunk, controller) {
      const text = carry + decoder.decode(chunk, { stream: true });
      const cut = Math.max(0, text.length - keepTail);
      if (cut === 0) {
        carry = text;
        return;
      }

      // If a provider URL begins in the retained suffix, keep the whole URL
      // for the next chunk instead of rewriting only part of it.
      const markerAt = text.lastIndexOf(marker);
      let safeEnd = cut;
      if (markerAt >= cut) {
        safeEnd = markerAt;
      } else if (markerAt >= 0) {
        const endFromMarker = text.slice(markerAt).search(/["\\s<>]/);
        if (endFromMarker < 0 || markerAt + endFromMarker >= cut) safeEnd = markerAt;
      }
      const safeText = text.slice(0, safeEnd);
      carry = text.slice(safeEnd);
      if (safeText) controller.enqueue(encoder.encode(rewriteCatalogChunk(safeText, origin)));
    },
    flush(controller) {
      carry += decoder.decode();
      if (carry) controller.enqueue(encoder.encode(rewriteCatalogChunk(carry, origin)));
    }
  });

  return body.pipeThrough(transform);
}

function isAllowedPath(path) {
  if (path === "/health" || path === "/catalog" || path === "/playlist" ||
      path === "/stream" || path === "/sources") return true;
  if (!path.startsWith("/sources/")) return false;
  return /^[a-f0-9-]{8,80}$/i.test(path.slice("/sources/".length));
}

export async function onRequest({ request }) {
  const current = new URL(request.url);
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": current.origin,
        "Access-Control-Allow-Methods": "GET,HEAD,POST,PUT,DELETE,OPTIONS",
        "Access-Control-Allow-Headers": "Authorization,Content-Type,Range",
        "Access-Control-Max-Age": "86400"
      }
    });
  }

  if (!["GET", "HEAD", "POST", "PUT", "DELETE"].includes(method)) {
    return json({ error: "Método no permitido." }, 405);
  }

  const path = current.searchParams.get("path") || "/catalog";
  if (!isAllowedPath(path)) return json({ error: "Ruta M3U no permitida." }, 404);

  const upstreamUrl = new URL(UPSTREAM_ORIGIN + path);
  for (const [key, value] of current.searchParams.entries()) {
    if (key !== "path") upstreamUrl.searchParams.append(key, value);
  }

  const requestHeaders = new Headers();
  for (const name of ["Authorization", "Content-Type", "Accept", "Range", "If-Range"]) {
    const value = request.headers.get(name);
    if (value) requestHeaders.set(name, value);
  }

  try {
    const init = { method, headers: requestHeaders, redirect: "manual" };
    if (method !== "GET" && method !== "HEAD") {
      init.body = await request.arrayBuffer();
    }

    const upstream = await fetch(upstreamUrl.href, init);
    const contentType = upstream.headers.get("Content-Type") || "application/octet-stream";
    const responseHeaders = new Headers({
      "Content-Type": contentType,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    });

    for (const name of ["Content-Range", "Accept-Ranges", "Last-Modified", "ETag"]) {
      const value = upstream.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }

    if (method === "HEAD") {
      const length = upstream.headers.get("Content-Length");
      if (length) responseHeaders.set("Content-Length", length);
      return new Response(null, { status: upstream.status, headers: responseHeaders });
    }

    if (path === "/catalog" && upstream.ok && contentType.toLowerCase().includes("json")) {
      const body = rewriteCatalogStream(upstream.body, current.origin);
      return new Response(body || "", { status: upstream.status, headers: responseHeaders });
    }

    if ((path === "/stream" || path === "/playlist") && upstream.ok &&
        (contentType.toLowerCase().includes("mpegurl") || path === "/playlist")) {
      const body = rewritePlaylist(await upstream.text(), current.origin);
      return new Response(body, { status: upstream.status, headers: responseHeaders });
    }

    const length = upstream.headers.get("Content-Length");
    if (length) responseHeaders.set("Content-Length", length);
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  } catch {
    return json({
      error: "No se pudo conectar con el servicio M3U compartido de ZenPlay. Revisá la conexión e intentá nuevamente."
    }, 502);
  }
}
