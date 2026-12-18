const GUIDE_URL = "https://iptv-epg.org/files/epg-ar.xml";
const CACHE_SECONDS = 900;
const MAX_GUIDE_BYTES = 25 * 1024 * 1024;
const PAST_WINDOW_MS = 2 * 60 * 60 * 1000;
const FUTURE_WINDOW_MS = 12 * 60 * 60 * 1000;
const MAX_PROGRAMMES = 5000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "public, max-age=60, s-maxage=900, stale-while-revalidate=1800",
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
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function attribute(source, name) {
  const match = String(source || "").match(new RegExp("\\b" + name + "\\s*=\\s*['\"]([^'\"]*)['\"]", "i"));
  return match ? decodeXml(match[1]) : "";
}

function tagText(source, name) {
  const match = String(source || "").match(new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)</" + name + ">", "i"));
  return match ? decodeXml(match[1]) : "";
}

function tagTexts(source, name) {
  const values = [];
  const pattern = new RegExp("<" + name + "\\b[^>]*>([\\s\\S]*?)</" + name + ">", "gi");
  for (const match of String(source || "").matchAll(pattern)) {
    const value = decodeXml(match[1]);
    if (value && !values.includes(value)) values.push(value);
  }
  return values.slice(0, 8);
}

function xmltvDate(value) {
  const match = String(value || "").trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\s*([+-])(\d{2})(\d{2}))?/);
  if (!match) return NaN;
  const [, year, month, day, hour, minute, second, sign, offsetHour, offsetMinute] = match;
  const localAsUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute), Number(second));
  const offset = (Number(offsetHour || 0) * 60 + Number(offsetMinute || 0)) * 60000;
  // iptv-epg.org labels Argentina's local wall-clock schedules as +0000.
  // Argentina is UTC-3, so a local 12:00 listing corresponds to 15:00 UTC.
  if (!sign || offset === 0) return localAsUtc + 3 * 60 * 60 * 1000;
  return localAsUtc - (sign === "+" ? offset : -offset);
}

function safeText(value, max = 500) {
  return String(value || "").replace(/\s+/g, " ").trim().slice(0, max);
}

function parseChannels(xml) {
  const channels = [];
  for (const match of String(xml || "").matchAll(/<channel\b([^>]*)>([\s\S]*?)<\/channel>/gi)) {
    const id = safeText(attribute(match[1], "id"), 180);
    if (!id) continue;
    const displayNames = tagTexts(match[2], "display-name");
    channels.push({ id, displayNames });
    if (channels.length >= 2500) break;
  }
  return channels;
}

function parseProgrammes(xml, now) {
  const programmes = [];
  const earliest = now - PAST_WINDOW_MS;
  const latest = now + FUTURE_WINDOW_MS;
  for (const match of String(xml || "").matchAll(/<programme\b([^>]*)>([\s\S]*?)<\/programme>/gi)) {
    const channelId = safeText(attribute(match[1], "channel"), 180);
    const startMs = xmltvDate(attribute(match[1], "start"));
    const stopMs = xmltvDate(attribute(match[1], "stop"));
    if (!channelId || !Number.isFinite(startMs) || !Number.isFinite(stopMs) || stopMs <= startMs) continue;
    if (stopMs < earliest || startMs > latest) continue;
    const title = safeText(tagText(match[2], "title"), 180);
    if (!title) continue;
    const description = safeText(tagText(match[2], "desc"), 1000);
    const categories = tagTexts(match[2], "category").slice(0, 8);
    programmes.push({ channelId, title, description, categories, startMs, stopMs });
  }
  // XMLTV feeds may group programmes by channel rather than by time. Parse
  // the full window first, then cap the chronological response so later
  // channel IDs are not silently starved by an early-loop limit.
  programmes.sort((a, b) => a.startMs - b.startMs);
  return programmes.slice(0, MAX_PROGRAMMES);
}

export async function onRequestGet() {
  try {
    const response = await fetch(GUIDE_URL, {
      headers: {
        "Accept": "application/xml, text/xml;q=0.9, */*;q=0.8",
        "User-Agent": "MediaChafa-ZenPlay-EPG/1.0"
      },
      cf: { cacheTtl: CACHE_SECONDS, cacheEverything: true },
      signal: AbortSignal.timeout(20000),
      redirect: "follow"
    });
    if (!response.ok) throw new Error("La guía de Argentina respondió HTTP " + response.status + ".");
    const xml = await response.text();
    if (xml.length > MAX_GUIDE_BYTES) throw new Error("La guía XMLTV supera el límite de tamaño permitido.");
    if (!/<tv\b/i.test(xml) || !/<programme\b/i.test(xml)) throw new Error("El proveedor no devolvió un XMLTV válido.");

    const now = Date.now();
    const channels = parseChannels(xml);
    const programmes = parseProgrammes(xml, now);
    if (!channels.length) throw new Error("La guía XMLTV no contiene canales reconocibles.");

    return json({
      source: "iptv-epg.org · Argentina",
      generatedAt: new Date(now).toISOString(),
      channels,
      programmes,
      count: programmes.length
    });
  } catch (error) {
    return json({
      error: error instanceof Error ? error.message : "No se pudo consultar la guía EPG."
    }, 502);
  }
}
