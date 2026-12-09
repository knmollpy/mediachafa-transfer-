const PLAYLISTS = {
  argentina: ["countries/ar.m3u"],
  // La lista de La Plata trae muy pocas señales de TV; se amplía con canales
  // bonaerenses y nacionales para que esta opción tenga una grilla útil.
  laplata: ["cities/arlpg.m3u", "subdivisions/ar-b.m3u", "countries/ar.m3u"],
  buenosaires: ["subdivisions/ar-b.m3u"],
  spanish: ["languages/spa.m3u"],
  latam: ["regions/latam.m3u"],
  news: ["categories/news.m3u"],
  sports: ["categories/sports.m3u"],
  kids: ["categories/kids.m3u"],
  entertainment: ["categories/entertainment.m3u"],
  movies: ["categories/movies.m3u"]
};

const HEADERS = {
  "User-Agent": "MediaChafa-XuperTV/1.0",
  "Accept": "text/plain,*/*"
};

async function fetchPlaylist(path) {
  const upstreamUrl = "https://raw.githubusercontent.com/iptv-org/iptv/gh-pages/" + path;
  const upstream = await fetch(upstreamUrl, {
    headers: HEADERS,
    signal: AbortSignal.timeout(15000),
    redirect: "follow"
  });
  if (!upstream.ok) throw new Error("La lista " + path + " respondió HTTP " + upstream.status + ".");
  const body = await upstream.text();
  if (!/^\s*#EXTM3U/i.test(body)) throw new Error("El proveedor no devolvió una lista M3U válida.");
  return body;
}

function combinePlaylists(bodies) {
  const output = ["#EXTM3U"];
  const seenUrls = new Set();
  for (const body of bodies) {
    let pending = [];
    for (const rawLine of body.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || /^#EXTM3U/i.test(line)) continue;
      pending.push(line);
      if (line.startsWith("#")) continue;
      if (!seenUrls.has(line)) {
        seenUrls.add(line);
        output.push(...pending);
      }
      pending = [];
    }
  }
  return output.join("\n") + "\n";
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const source = url.searchParams.get("source") || "argentina";
  const paths = PLAYLISTS[source];
  if (!paths) return new Response("Lista IPTV no permitida.", { status: 400 });

  try {
    const bodies = await Promise.all(paths.map(fetchPlaylist));
    const body = bodies.length === 1 ? bodies[0] : combinePlaylists(bodies);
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
