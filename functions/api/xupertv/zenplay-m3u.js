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

function localStreamUrl(token, origin) {
  const local = new URL(ROUTE, origin);
  local.searchParams.set("path", "/stream");
  local.searchParams.set("token", token);
  return local.href;
}

function rewriteStreamUrl(value, origin) {
  try {
    const parsed = new URL(String(value || ""));
    if (parsed.origin !== UPSTREAM_ORIGIN || parsed.pathname !== "/stream") return value;
    const token = parsed.searchParams.get("token");
    return token ? localStreamUrl(token, origin) : value;
  } catch {
    return value;
  }
}

function rewritePlaylist(text, origin) {
  const pattern = new RegExp("https://zenplay-global-m3u[.]nxmollpy[.]workers[.]dev/stream[?]token=([^\\s\"'<>]+)", "g");
  return String(text || "").replace(pattern, match => rewriteStreamUrl(match, origin));
}

function allowedPath(path) {
  return path === "/health" || path === "/catalog" || path === "/playlist" ||
    path === "/stream" || path === "/sources" ||
    (path.startsWith("/sources/") && /^[a-f0-9-]{8,80}$/i.test(path.slice("/sources/".length)));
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
  if (!allowedPath(path)) return json({ error: "Ruta M3U no permitida." }, 404);

  const upstreamUrl = new URL(UPSTREAM_ORIGIN + path);
  for (const [key, value] of current.searchParams) {
    if (key !== "path") upstreamUrl.searchParams.append(key, value);
  }

  const headers = new Headers();
  for (const name of ["Authorization", "Content-Type", "Accept", "Range", "If-Range"]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }

  const init = { method, headers, redirect: "manual" };
  if (method !== "GET" && method !== "HEAD") init.body = await request.arrayBuffer();

  try {
    const upstream = await fetch(upstreamUrl.href, init);
    if (path === "/catalog" && upstream.ok && contentType.toLowerCase().includes("application/json")) {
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

    if (path === "/catalog" && upstream.ok && /application\\/json/i.test(contentType)) {
      const data = await upstream.json();
      if (Array.isArray(data.items)) {
        data.items = data.items.map(item => ({
          ...item,
          streamUrl: rewriteStreamUrl(item.streamUrl, current.origin)
        }));
      }
      return new Response(JSON.stringify(data), { status: upstream.status, headers: responseHeaders });
    }

    if ((path === "/stream" || path === "/playlist") &&
        upstream.ok && (/mpegurl/i.test(contentType) || path === "/playlist")) {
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
