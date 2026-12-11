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
const MAX_PER_SOURCE = 15;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=" + CACHE_SECONDS,
      "X-Content-Type-Options": "nosniff"
    }
  });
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

export async function onRequestGet() {
  const results = await Promise.allSettled(SOURCES.map(loadSource));
  const items = [];
  const errors = [];
  for (let index = 0; index < results.length; index += 1) {
    const result = results[index];
    if (result.status === "fulfilled") items.push(...result.value);
    else errors.push(String(result.reason && result.reason.message || result.reason || SOURCES[index].name));
  }
  const unique = Array.from(new Map(items.map(item => [item.videoId, item])).values())
    .sort((a, b) => Date.parse(b.publishedAt || 0) - Date.parse(a.publishedAt || 0));
  return json({
    items: unique,
    count: unique.length,
    sources: SOURCES.map(source => ({ name: source.name, url: source.url })),
    errors
  }, unique.length || !errors.length ? 200 : 502);
}
