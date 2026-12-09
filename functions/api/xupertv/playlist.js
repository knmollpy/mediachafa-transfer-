const PLAYLISTS = {
  argentina: "countries/ar.m3u",
  laplata: "cities/arlpg.m3u",
  buenosaires: "subdivisions/ar-b.m3u",
  spanish: "languages/spa.m3u",
  latam: "regions/latam.m3u",
  news: "categories/news.m3u",
  sports: "categories/sports.m3u",
  kids: "categories/kids.m3u",
  entertainment: "categories/entertainment.m3u",
  movies: "categories/movies.m3u"
};

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const source = url.searchParams.get("source") || "argentina";
  const path = PLAYLISTS[source];
  if (!path) return new Response("Lista IPTV no permitida.", { status: 400 });

  const upstreamUrl = "https://raw.githubusercontent.com/iptv-org/iptv/gh-pages/" + path;
  try {
    const upstream = await fetch(upstreamUrl, {
      headers: { "User-Agent": "MediaChafa-XuperTV/1.0", "Accept": "text/plain,*/*" },
      signal: AbortSignal.timeout(15000),
      redirect: "follow"
    });
    if (!upstream.ok) {
      return new Response("La lista IPTV respondió HTTP " + upstream.status + ".", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }
      });
    }
    const body = await upstream.text();
    if (!/^\s*#EXTM3U/i.test(body)) {
      return new Response("El proveedor no devolvió una lista M3U válida.", {
        status: 502,
        headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }
      });
    }
    if (body.length > 12 * 1024 * 1024) {
      return new Response("La lista IPTV supera el límite permitido.", {
        status: 413,
        headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }
      });
    }
    return new Response(body, {
      headers: {
        "Content-Type": "application/vnd.apple.mpegurl; charset=utf-8",
        "Cache-Control": "public, max-age=180, stale-while-revalidate=300",
        "Access-Control-Allow-Origin": "*",
        "X-Content-Type-Options": "nosniff"
      }
    });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "No se pudo cargar la lista IPTV.", {
      status: 502,
      headers: { "Cache-Control": "no-store", "Access-Control-Allow-Origin": "*" }
    });
  }
}
