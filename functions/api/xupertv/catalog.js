const ARCHIVE_BASE = "https://archive.org";
const JSON_HEADERS = {
  "Content-Type": "application/json; charset=utf-8",
  "Cache-Control": "public, max-age=120",
  "X-Content-Type-Options": "nosniff"
};
const ROWS_PER_PAGE = 12;
const MIN_MOVIE_SECONDS = 180;
const MIN_FILE_BYTES_WITHOUT_DURATION = 24 * 1024 * 1024;

function json(data, status = 200, cache = true) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...JSON_HEADERS, "Cache-Control": cache ? JSON_HEADERS["Cache-Control"] : "no-store" }
  });
}
function first(value) {
  return Array.isArray(value) ? value[0] : value;
}
function cleanText(value, max = 500) {
  return String(first(value) ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}
function licenseUrl(value) {
  const url = cleanText(value, 500);
  return /^https?:\/\//i.test(url) ? url : "";
}
function allowedLicense(value) {
  const url = licenseUrl(value).toLowerCase();
  return /creativecommons\.org\/(?:licenses\/(?:by|by-sa|by-nc|by-nc-sa|by-nd|by-nc-nd)\/|publicdomain\/(?:zero|mark)\/)/.test(url);
}
function licenseLabel(value) {
  const url = licenseUrl(value).toLowerCase();
  if (url.includes("/publicdomain/zero/")) return "CC0 · Dominio público";
  if (url.includes("/publicdomain/mark/")) return "Public Domain Mark";
  const match = url.match(/\/licenses\/(by(?:-nc)?(?:-sa|-nd)?)(?:\/|$)/);
  return match ? "CC " + match[1].toUpperCase() : "Creative Commons";
}
function parseDuration(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value > 10000 ? value / 1000 : value;
  const input = cleanText(value, 80).toLowerCase();
  if (!input) return 0;
  if (/^\d+(?:\.\d+)?$/.test(input)) return Number(input);
  const clock = input.match(/^(?:(\d{1,3}):)?(\d{1,2}):(\d{2})(?:\.\d+)?$/);
  if (clock) return Number(clock[1] || 0) * 3600 + Number(clock[2]) * 60 + Number(clock[3]);
  let seconds = 0;
  const units = [
    [/([\d.]+)\s*(?:h|hr|hrs|hour|hours)\b/, 3600],
    [/([\d.]+)\s*(?:m|min|mins|minute|minutes)\b/, 60],
    [/([\d.]+)\s*(?:s|sec|secs|second|seconds)\b/, 1]
  ];
  for (const [pattern, scale] of units) {
    const match = input.match(pattern);
    if (match) seconds += Number(match[1]) * scale;
  }
  return seconds;
}
function runtimeLabel(seconds) {
  if (!seconds) return "";
  const total = Math.round(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  return h ? (h + " h " + m + " min") : (m + " min");
}
function safeFileUrl(identifier, name) {
  const path = String(name || "").split("/").map(part => encodeURIComponent(part)).join("/");
  return ARCHIVE_BASE + "/download/" + encodeURIComponent(identifier) + "/" + path;
}
function fileSize(file) {
  const n = Number(file && (file.size || file.length));
  return Number.isFinite(n) && n > 0 ? n : 0;
}
function isPrivate(file) {
  return file && (file.private === true || String(file.private).toLowerCase() === "true");
}
function candidateFiles(files, durationSeconds) {
  return (Array.isArray(files) ? files : [])
    .filter(file => {
      const name = String(file && file.name || "");
      if (!name || isPrivate(file) || String(file.source || "").toLowerCase() === "metadata") return false;
      if (!/\.(mp4|m4v|webm)$/i.test(name)) return false;
      if (/(?:sample|preview|trailer|teaser|thumbnail|thumb|poster|cover|screenshot|_ia_thumb)/i.test(name)) return false;
      const size = fileSize(file);
      if (durationSeconds && durationSeconds < MIN_MOVIE_SECONDS) return false;
      if (!durationSeconds && size < MIN_FILE_BYTES_WITHOUT_DURATION) return false;
      if (size && durationSeconds && size / durationSeconds < 9000) return false;
      const format = String(file.format || "").toLowerCase();
      if (/(hevc|h\.265|av1|prores|quicktime)/i.test(format)) return false;
      if (format && !/(mpeg4|h\.264|h264|mp4|webm|vp8|vp9)/i.test(format)) return false;
      return size > 0;
    })
    .sort((a, b) => {
      const score = file => {
        const name = String(file.name || "").toLowerCase();
        const format = String(file.format || "").toLowerCase();
        return (name.endsWith(".mp4") ? 100 : name.endsWith(".m4v") ? 70 : 50) +
          (/(h\.264|h264|mpeg4)/i.test(format) ? 20 : 0) +
          Math.min(10, fileSize(file) / (1024 * 1024 * 100));
      };
      return score(b) - score(a);
    });
}
async function probeFile(url) {
  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { "Range": "bytes=0-1023", "Accept": "video/mp4, video/webm, application/octet-stream;q=0.9, */*;q=0.5" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000)
    });
    const type = String(response.headers.get("content-type") || "").toLowerCase();
    const validStatus = response.status === 206 || response.status === 200;
    const validType = !type.includes("text/html") && !type.includes("application/json") && !type.startsWith("audio/");
    const ok = validStatus && validType;
    try { await response.body?.cancel(); } catch {}
    return ok;
  } catch {
    try { await response?.body?.cancel(); } catch {}
    return false;
  }
}
async function getJson(url, timeout = 8000) {
  const response = await fetch(url, {
    headers: { "Accept": "application/json", "User-Agent": "MediaChafa-XuperTV/1.0" },
    redirect: "follow",
    signal: AbortSignal.timeout(timeout)
  });
  if (!response.ok) throw new Error("Fuente externa HTTP " + response.status);
  return response.json();
}
async function verifyArchiveItem(identifier, fallback = {}) {
  if (!/^[a-zA-Z0-9._-]{1,120}$/.test(String(identifier || ""))) return null;
  let data;
  try {
    data = await getJson(ARCHIVE_BASE + "/metadata/" + encodeURIComponent(identifier));
  } catch {
    return null;
  }
  const metadata = data && data.metadata || {};
  const acceptedLicense = licenseUrl(metadata.licenseurl || fallback.licenseurl);
  if (!allowedLicense(acceptedLicense)) return null;
  if (metadata.mediatype && String(metadata.mediatype).toLowerCase() !== "movies") return null;
  const title = cleanText(metadata.title || fallback.title || identifier, 180);
  if (!title) return null;
  const durationSeconds = parseDuration(metadata.runtime || metadata.duration || fallback.runtime);
  const candidates = candidateFiles(data.files, durationSeconds);
  for (const file of candidates.slice(0, 5)) {
    const streamUrl = safeFileUrl(identifier, file.name);
    if (!await probeFile(streamUrl)) continue;
    const size = fileSize(file);
    return {
      id: String(identifier),
      title,
      year: cleanText(metadata.year || metadata.date || fallback.year, 12),
      language: cleanText(metadata.language || fallback.language, 40),
      description: cleanText(metadata.description || fallback.description, 800),
      runtime: runtimeLabel(durationSeconds) || cleanText(metadata.runtime || fallback.runtime, 30),
      durationSeconds: durationSeconds || 0,
      licenseUrl: acceptedLicense,
      licenseLabel: licenseLabel(acceptedLicense),
      poster: ARCHIVE_BASE + "/services/img/" + encodeURIComponent(identifier),
      pageUrl: ARCHIVE_BASE + "/details/" + encodeURIComponent(identifier),
      streamUrl,
      fileName: String(file.name),
      fileSize: size,
      format: cleanText(file.format, 60)
    };
  }
  return null;
}
async function mapLimit(items, limit, worker) {
  const results = new Array(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try { results[index] = await worker(items[index], index); }
      catch { results[index] = null; }
    }
  });
  await Promise.all(runners);
  return results.filter(Boolean);
}
async function searchArchive(url) {
  const page = Math.max(1, Math.min(1000, Number(url.searchParams.get("page") || 1)));
  const language = url.searchParams.get("language") === "all" ? "all" : "es";
  const term = cleanText(url.searchParams.get("q") || "", 80).replace(/[\x00-\x1f"\\]/g, " ").trim();
  const clauses = ["mediatype:movies", "licenseurl:http*creativecommons.org*"];
  if (language === "es") clauses.push("(language:Spanish OR language:spa OR language:es)");
  if (term) clauses.push('title:"' + term + '"');
  const search = new URL(ARCHIVE_BASE + "/advancedsearch.php");
  search.searchParams.set("q", clauses.join(" AND "));
  ["identifier", "title", "year", "date", "language", "licenseurl", "description", "creator", "runtime"].forEach(field => search.searchParams.append("fl[]", field));
  search.searchParams.append("sort[]", "downloads desc");
  search.searchParams.set("rows", String(ROWS_PER_PAGE));
  search.searchParams.set("page", String(page));
  search.searchParams.set("output", "json");
  const data = await getJson(search.href, 10000);
  const response = data && data.response || {};
  const docs = Array.isArray(response.docs) ? response.docs : [];
  const items = await mapLimit(docs, 6, doc => verifyArchiveItem(doc.identifier, doc));
  return {
    items,
    total: Number(response.numFound || 0),
    page,
    hasMore: docs.length === ROWS_PER_PAGE && page * ROWS_PER_PAGE < Number(response.numFound || 0),
    verified: items.length
  };
}

export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action") || "search";
  try {
    if (action === "resolve") {
      const id = String(url.searchParams.get("id") || "");
      const item = await verifyArchiveItem(id);
      if (!item) return json({ error: "No encontramos un archivo de video completo, disponible y compatible para esta película." }, 404, false);
      return json(item, 200, false);
    }
    if (action === "search") {
      const result = await searchArchive(url);
      return json(result, 200, false);
    }
    return json({ error: "Acción no válida." }, 400, false);
  } catch (error) {
    console.error("XuperTV catalog error:", error instanceof Error ? error.message : String(error));
    return json({ error: "No se pudo consultar el catálogo verificado de Internet Archive. Probá de nuevo." }, 502, false);
  }
}
