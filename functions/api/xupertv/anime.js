const ADDON_BASE = "https://pigamer37.alwaysdata.net";
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}

function allowedPath(path) {
  if (!path || path.length > 1800 || !path.startsWith("/") || path.includes("..") || path.includes("\\\\")) return false;
  const configuredExternalStream = path.startsWith("/externalStreams=true/stream/");
  const routePath = configuredExternalStream ? path.slice("/externalStreams=true".length) : path;
  if (configuredExternalStream && !routePath.startsWith("/stream/")) return false;
  const routePattern = new RegExp("^/(?:catalog|meta|stream)/(?:series|movie)/[A-Za-z0-9._~:%|=&+-]+[.]json$", "i");
  return routePattern.test(routePath);
}

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const path = requestUrl.searchParams.get("path") || "";
  if (!allowedPath(path)) return json({ error: "Ruta de catálogo Anime no válida." }, 400);

  try {
    const target = new URL(path, ADDON_BASE);
    if (target.origin !== ADDON_BASE) return json({ error: "Origen Anime no permitido." }, 403);
    const upstream = await fetch(target.href, {
      method: "GET",
      headers: {
        "Accept": "application/json",
        "User-Agent": "MediaChafa-XuperTV/1.0"
      },
      redirect: "follow",
      signal: AbortSignal.timeout(path.includes("/stream/") ? 28000 : 18000)
    });
    const body = await upstream.text();
    if (!upstream.ok) {
      return json({
        error: "La fuente Anime respondió HTTP " + upstream.status + ".",
        upstreamStatus: upstream.status
      }, upstream.status >= 400 && upstream.status < 500 ? upstream.status : 502);
    }
    let data;
    try { data = JSON.parse(body); }
    catch { return json({ error: "La fuente Anime devolvió una respuesta que no es JSON válido." }, 502); }
    return json(data);
  } catch (error) {
    console.error("XuperTV Anime proxy:", error instanceof Error ? error.message : String(error));
    return json({
      error: error instanceof Error && error.name === "TimeoutError"
        ? "La fuente Anime tardó demasiado en responder. Probá otra vez."
        : "No se pudo conectar con la fuente Anime desde MediaChafa."
    }, 502);
  }
}
