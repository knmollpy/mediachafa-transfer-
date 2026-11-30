const STORAGE_WORKER = "https://mediachafa-storage.nxmollpy.workers.dev";
const ROUTE_PREFIX = "/api/drive";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, PATCH, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, apikey, x-client-info, Range, If-Range",
  "Access-Control-Expose-Headers": "Content-Length, Content-Range, Accept-Ranges, Content-Disposition",
  "Access-Control-Max-Age": "86400",
  "Vary": "Origin"
};

function jsonError(message, status = 502) {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
  });
}

export async function onRequest({ request }) {
  const url = new URL(request.url);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }

  const suffix = url.pathname.slice(ROUTE_PREFIX.length) || "/";
  // This proxy is intentionally limited to the authenticated Google Drive API.
  if (!suffix.startsWith("/google/")) {
    return jsonError("Ruta de Google Drive no permitida.", 404);
  }

  const upstreamUrl = new URL(suffix + url.search, STORAGE_WORKER);
  const headers = new Headers(request.headers);
  for (const name of ["host", "content-length", "connection", "keep-alive", "proxy-authenticate", "proxy-authorization", "te", "trailer", "transfer-encoding", "upgrade"]) {
    headers.delete(name);
  }

  try {
    const init = {
      method: request.method,
      headers,
      redirect: "manual"
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }

    const upstream = await fetch(new Request(upstreamUrl, init));
    const responseHeaders = new Headers(upstream.headers);
    for (const [name, value] of Object.entries(CORS_HEADERS)) {
      responseHeaders.set(name, value);
    }
    responseHeaders.set("Cache-Control", "no-store");

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: responseHeaders
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(JSON.stringify({
      message: "MediaChafa Google Drive proxy failed",
      path: suffix,
      error: message
    }));
    return jsonError("No se pudo conectar con el servicio de Google Drive. No se cambió ninguna cuenta ni se borraron archivos. Reintentá en unos segundos.");
  }
}
