const API = "https://doraflix.fluxcedene.net/api/gql";
const PLAYER_API = "https://pelisplus.esplay.io/video/";
const TMDB = "https://image.tmdb.org/t/p/w500";
const TMDB_BACK = "https://image.tmdb.org/t/p/w1280";
const SITE = "https://pelisflixhd.love";
const PER_PAGE = 24;
const HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff"
};
const GENRES = [
  ["accion", "Acción"], ["aventura", "Aventura"], ["comedia", "Comedia"],
  ["drama", "Drama"], ["terror", "Terror"], ["ciencia-ficcion", "Ciencia ficción"],
  ["animacion", "Animación"], ["romance", "Romance"], ["thriller", "Suspenso"],
  ["fantasia", "Fantasía"], ["familia", "Familia"], ["crimen", "Crimen"]
];
const LIST_QUERY = "query listFilms($filter: FilterFindManyFilmInput, $limit: Int, $skip: Int, $sort: SortFindManyFilmInput) { listFilms(filter: $filter, limit: $limit, skip: $skip, sort: $sort) { name title name_es slug poster_path poster } }";
const SEARCH_QUERY = "query searchFilm($q: String!, $limit: Int) { searchFilm(input: $q, limit: $limit) { name title name_es slug poster_path poster } }";
const DETAIL_QUERY = "query detailFilm($slug: String!) { detailFilm(filter: {slug: $slug}) { name title name_es overview poster poster_path backdrop backdrop_path genres { name } links_online { _id server lang link } } }";

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: HEADERS });
}
function safeText(value, max = 300) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}
function image(base, path) {
  if (/^https:\/\//i.test(String(path || ""))) return String(path);
  if (/^\/[\w.-]+\.(?:jpg|jpeg|png|webp)$/i.test(String(path || ""))) return base + path;
  return "";
}
function filmOf(raw) {
  const slug = String(raw && raw.slug || "");
  if (!/^[\w-]{1,120}$/.test(slug)) return null;
  const title = safeText(raw.name_es || raw.name || raw.title, 160);
  if (!title) return null;
  return {
    id: slug,
    slug,
    title,
    poster: image(TMDB, raw.poster_path || raw.poster),
    backdrop: image(TMDB_BACK, raw.backdrop_path || raw.backdrop),
    kind: "movie"
  };
}
async function gql(operationName, query, variables, timeout = 12000) {
  const response = await fetch(API, {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ operationName, variables, query }),
    signal: AbortSignal.timeout(timeout),
    redirect: "follow"
  });
  if (!response.ok) throw new Error("PeliculasFlix respondió HTTP " + response.status);
  const body = await response.json();
  if (!body || !body.data) throw new Error("PeliculasFlix no devolvió datos de catálogo");
  return body.data;
}
function listDefinition(tab) {
  if (tab === "popular") return { sort: "POPULARITY_DESC", filter: { isPublish: true } };
  if (tab.startsWith("genre:")) {
    const slug = tab.slice(6);
    if (!GENRES.some(([id]) => id === slug)) throw new Error("Género no válido");
    return { sort: "CREATEDAT_DESC", filter: { isPublish: true, genres: { slug } } };
  }
  return { sort: "CREATEDAT_DESC", filter: { isPublish: true } };
}
async function listFilms(url) {
  const tab = safeText(url.searchParams.get("tab") || "latest", 40);
  const page = Math.max(1, Math.min(500, Number(url.searchParams.get("page") || 1)));
  const def = listDefinition(tab);
  const data = await gql("listFilms", LIST_QUERY, {
    filter: def.filter,
    limit: PER_PAGE,
    skip: (page - 1) * PER_PAGE,
    sort: def.sort
  });
  const rows = Array.isArray(data.listFilms) ? data.listFilms : [];
  const items = rows.map(filmOf).filter(Boolean);
  return { items, page, hasMore: rows.length >= PER_PAGE, source: "PeliculasFlix" };
}
async function searchFilms(url) {
  const q = safeText(url.searchParams.get("q"), 100);
  if (!q) return { items: [], hasMore: false, source: "PeliculasFlix" };
  const data = await gql("searchFilm", SEARCH_QUERY, { q, limit: 48 });
  return { items: (Array.isArray(data.searchFilm) ? data.searchFilm : []).map(filmOf).filter(Boolean), hasMore: false, source: "PeliculasFlix" };
}
async function detailFilm(slug) {
  if (!/^[\w-]{1,120}$/.test(String(slug || ""))) throw new Error("Identificador de película inválido");
  const data = await gql("detailFilm", DETAIL_QUERY, { slug });
  const raw = data && data.detailFilm;
  if (!raw) return null;
  const base = filmOf(raw);
  if (!base) return null;
  const genres = Array.isArray(raw.genres) ? raw.genres.map(g => safeText(g && g.name, 50)).filter(Boolean) : [];
  const links = Array.isArray(raw.links_online) ? raw.links_online : [];
  return {
    ...base,
    synopsis: safeText(raw.overview, 1600),
    genres,
    servers: links.map((server, index) => ({
      id: String(server && server._id || index),
      name: safeText(server && server.server || "Servidor " + (index + 1), 70),
      language: safeText(server && server.lang || "", 40),
      url: safeText(server && server.link || "", 800),
      direct: isDirectMedia(server && server.link) || String(server && server.link || "").includes("player.html#")
    })).filter(server => /^https:\/\//i.test(server.url))
  };
}
function isDirectMedia(value) {
  return /^https:\/\//i.test(String(value || "")) && /\.(?:m3u8|mp4|m4v|webm)(?:[?#]|$)/i.test(String(value || ""));
}
async function resolveDirect(server) {
  const link = String(server && server.url || "");
  if (!/^https:\/\//i.test(link)) return null;
  if (isDirectMedia(link)) return { url: link, type: /\.m3u8(?:[?#]|$)/i.test(link) ? "hls" : "file", server: server.name };
  const marker = "player.html#";
  const position = link.indexOf(marker);
  if (position >= 0) {
    const id = link.slice(position + marker.length).split(/[?#]/)[0];
    if (!/^[\w-]{1,200}$/.test(id)) return null;
    const response = await fetch(PLAYER_API + encodeURIComponent(id), {
      headers: { "Accept": "application/json", "Referer": SITE + "/" },
      signal: AbortSignal.timeout(9000),
      redirect: "follow"
    });
    if (!response.ok) return null;
    const payload = await response.json();
    const file = String(payload && payload.file || "");
    if (!isDirectMedia(file)) return null;
    return { url: file, type: /\.m3u8(?:[?#]|$)/i.test(file) ? "hls" : "file", server: server.name };
  }
  return null;
}
async function resolveFilm(url) {
  const slug = safeText(url.searchParams.get("slug"), 120);
  const detail = await detailFilm(slug);
  if (!detail) return null;
  for (const server of detail.servers) {
    try {
      const stream = await resolveDirect(server);
      if (stream) return { ...stream, title: detail.title, poster: detail.poster, slug };
    } catch { /* probar el siguiente enlace directo */ }
  }
  return { unavailable: true, title: detail.title, slug, message: "Esta película solo ofrece reproductores de terceros que requieren Kino Resolver. No hay un enlace directo compatible con el reproductor web." };
}
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "list";
  try {
    if (action === "list") return json(await listFilms(url));
    if (action === "search") return json(await searchFilms(url));
    if (action === "detail") {
      const result = await detailFilm(url.searchParams.get("slug"));
      return result ? json(result) : json({ error: "No se encontró la película." }, 404);
    }
    if (action === "resolve") {
      const result = await resolveFilm(url);
      return result ? json(result) : json({ error: "No se encontró una señal directa reproducible." }, 404);
    }
    if (action === "genres") return json({ genres: GENRES.map(([id, name]) => ({ id, name })) });
    return json({ error: "Acción no válida." }, 400);
  } catch (error) {
    console.error("XuperTV PeliculasFlix:", error instanceof Error ? error.message : String(error));
    return json({ error: "No se pudo consultar PeliculasFlix ahora. Intentá otra vez." }, 502);
  }
}
