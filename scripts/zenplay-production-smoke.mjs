const base = (process.env.ZENPLAY_WORKER_URL || "https://zenplay-global-m3u.nxmollpy.workers.dev").replace(/\/$/, "");
const timeoutMs = 45000;

async function requestJson(path) {
  const response = await fetch(base + path, { headers: { Accept: "application/json" }, signal: AbortSignal.timeout(timeoutMs) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(data.error || "HTTP " + response.status);
    error.status = response.status;
    throw error;
  }
  return data;
}

async function probePlaybackRequest(streamUrl, useRange) {
  if (!streamUrl) return { ok: false, status: "NO_URL" };
  try {
    const headers = { Accept: "*/*" };
    if (useRange) headers.Range = "bytes=0-4095";
    const response = await fetch(streamUrl, {
      method: "GET",
      headers,
      signal: AbortSignal.timeout(timeoutMs)
    });
    const contentType = String(response.headers.get("content-type") || "").toLowerCase();
    let prefix = "";
    if (response.body) {
      const reader = response.body.getReader();
      const part = await reader.read();
      if (part.value) prefix = new TextDecoder().decode(part.value.slice(0, 2048));
      await reader.cancel().catch(() => {});
    }
    const looksLikeErrorPage = /^(?:\s*<!doctype html|\s*<html)/i.test(prefix);
    const looksLikeJsonError = contentType.includes("application/json") || /^\s*\{\s*"error"/i.test(prefix);
    const ok = (response.status === 200 || response.status === 206) && !looksLikeErrorPage && !looksLikeJsonError;
    let upstreamError = null;
    let proxyError = null;
    let upstreamHeaders = null;
    if (looksLikeJsonError) {
      try {
        const data = JSON.parse(prefix);
        const redact = value => String(value || "")
          .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL oculta]")
          .replace(/([?&](?:username|user|password|pass|token|auth|api_key|apikey)=)[^&\s"'<>]*/gi, "$1[oculto]")
          .replace(/\b(password|passwd|token|api[_-]?key)\s*[:=]\s*[^\s,;]+/gi, "$1=[oculto]")
          .slice(0, 240);
        proxyError = redact(data.error || data.message || data.detail || "");
        upstreamError = redact(data.upstreamError || "");
        upstreamHeaders = data.upstreamHeaders && typeof data.upstreamHeaders === "object"
          ? Object.fromEntries(Object.entries(data.upstreamHeaders).map(([key,value]) => [String(key).slice(0,40),String(value).slice(0,120)]))
          : null;
      } catch {
        upstreamError = "El proveedor devolvió JSON de error.";
      }
    }
    return { ok, status: response.status, contentType: contentType.split(";")[0] || "unknown", proxyError, upstreamError, upstreamHeaders };
  } catch (error) {
    return { ok: false, status: error && error.name === "TimeoutError" ? "TIMEOUT" : "NETWORK_ERROR" };
  }
}

async function probePlayback(streamUrl) {
  const ranged = await probePlaybackRequest(streamUrl, true);
  if (ranged.ok) {
    return { ...ranged, rangeStatus: ranged.status, normalStatus: null, usedRangeFallback: false };
  }
  const normal = await probePlaybackRequest(streamUrl, false);
  return {
    ...normal,
    rangeStatus: ranged.status,
    normalStatus: normal.status,
    rangeError: ranged.upstreamError || null,
    usedRangeFallback: normal.ok
  };
}

async function main() {
  const catalog = await requestJson("/catalog");
  const sources = Array.isArray(catalog.sources) ? catalog.sources : [];
  if (!sources.length) throw new Error("No hay ninguna lista M3U compartida en producción.");

  const report = [];
  let failed = false;
  for (const source of sources) {
    const counts = { movie: 0, series: 0, live: 0 };
    const samples = { movie: null, series: null, live: null };
    const seriesCandidates = [];
    const m3uCacheStatuses = {};
    let rangeFallbackPages = 0;
    let m3uBytes = 0;
    let offset = 0;
    let index = 0;
    let pages = 0;
    let m3uError = "";

    while (true) {
      const path = "/catalog/page?sourceId=" + encodeURIComponent(source.id) +
        "&offset=" + offset + "&index=" + index + "&limit=1000";
      let page;
      try {
        page = await requestJson(path);
      } catch (error) {
        m3uError = "M3U HTTP " + (error.status || "ERROR") + ": " + error.message;
        failed = true;
        break;
      }
      const cacheStatus=String(page.cacheStatus||"UNKNOWN").toUpperCase();
      m3uCacheStatuses[cacheStatus]=(m3uCacheStatuses[cacheStatus]||0)+1;
      if(page.rangeFallback)rangeFallbackPages++;
      m3uBytes=Math.max(m3uBytes,Number(page.totalBytes||0));
      for (const type of ["movie", "series", "live"]) {
        counts[type] += Number(page.counts && page.counts[type] || 0);
        if (!samples[type] && Array.isArray(page.items)) {
          samples[type] = page.items.find(item => item.type === type && item.streamUrl) || null;
        }
      }
      const nextOffset = Number(page.nextOffset);
      const nextIndex = Number(page.nextIndex);
      if (!Number.isSafeInteger(nextOffset) || nextOffset < offset ||
          !Number.isSafeInteger(nextIndex) || nextIndex < index ||
          (!page.done && nextOffset === offset && nextIndex === index)) {
        m3uError = "El cursor M3U no avanzó correctamente.";
        failed = true;
        break;
      }
      offset = nextOffset;
      index = nextIndex;
      pages++;
      if (page.done) break;
      if (pages > 5000) {
        m3uError = "Se detuvo la lectura por exceso de páginas.";
        failed = true;
        break;
      }
    }

    const xtreamCounts = { movie: 0, series: 0, live: 0 };
    const xtreamErrors = [];
    let xtreamStatus = null;
    let xtreamStatusError = null;
    if (source.xtream && source.xtream.available) {
      try {
        xtreamStatus = await requestJson("/catalog/xtream/status?sourceId=" + encodeURIComponent(source.id));
      } catch (error) {
        xtreamStatusError = String(error && error.message || "No se pudo consultar el estado Xtream.").slice(0, 200);
      }
      for (const kind of ["movie", "series", "live"]) {
        try {
          const page = await requestJson("/catalog/xtream/page?sourceId=" + encodeURIComponent(source.id) +
            "&kind=" + kind + "&offset=0&limit=2");
          xtreamCounts[kind] = Number(page.totalCount || 0);
          if (kind === "series" && Array.isArray(page.items)) {
            for (const item of page.items) {
              if (item && item.providerType === "global-xtream-series" &&
                  !seriesCandidates.some(candidate => candidate.seriesId === item.seriesId) &&
                  seriesCandidates.length < 5) seriesCandidates.push(item);
            }
          }
          if (!samples[kind] && Array.isArray(page.items)) {
            samples[kind] = page.items.find(item => item.streamUrl) || page.items[0] || null;
          }
        } catch (error) {
          xtreamErrors.push(kind + ": HTTP " + (error.status || "ERROR") + " " + error.message);
          if (m3uError || !counts[kind]) failed = true;
        }
      }
    }

    const playback = {};
    let seriesDetailError = null;
    let seriesDetailEpisodeCount = 0;
    let seriesDetailCandidatesChecked = 0;
    for (const kind of ["movie", "series", "live"]) {
      let sample = samples[kind];
      if (kind === "series" && sample && !sample.streamUrl) sample = null;
      if (kind === "series" && !sample) {
        for (const candidate of seriesCandidates) {
          seriesDetailCandidatesChecked++;
          try {
            const detail = await requestJson("/catalog/xtream/detail?sourceId=" + encodeURIComponent(source.id) +
              "&seriesId=" + encodeURIComponent(candidate.seriesId));
            const episodes = Object.values(detail.episodes || {}).flat();
            seriesDetailEpisodeCount += episodes.length;
            const episode = episodes.find(item => item && item.streamUrl);
            if (episode) { sample = episode; break; }
            seriesDetailError = "La ficha de " + String(candidate.title || "la serie").slice(0, 80) +
              " no devolvió episodios reproducibles.";
          } catch (error) {
            seriesDetailError = String(error && error.message || "No se pudo consultar el detalle de la serie.").slice(0, 240);
          }
        }
        if (!sample && !seriesDetailError) seriesDetailError = "No se recibieron identificadores de series compatibles.";
      }
      playback[kind] = await probePlayback(sample && sample.streamUrl);
      if (!playback[kind].ok) failed = true;
    }

    const combined = {
      movie: counts.movie + xtreamCounts.movie,
      series: counts.series + xtreamCounts.series,
      live: counts.live + xtreamCounts.live
    };
    if (!combined.movie || !combined.series || !combined.live) failed = true;
    report.push({
      source: source.label || "Servidor M3U",
      providerCookiePresent: Boolean(source.providerCookiePresent),
      m3uPages: pages,
      m3uNextOffset: offset,
      m3uNextIndex: index,
      m3uBytes,
      m3uLimitBytes: 33554432,
      m3uCacheStatuses,
      rangeFallbackPages,
      m3uCounts: counts,
      xtreamCounts,
      xtreamStatus,
      xtreamStatusError,
      rawAvailableCounts: combined,
      m3uError: m3uError || null,
      xtreamErrors,
      seriesDetailCandidatesChecked,
      seriesDetailEpisodeCount,
      seriesDetailError,
      playback
    });
  }

  console.log(JSON.stringify({ ok: !failed, sourceCount: sources.length, report }, null, 2));
  if (failed) process.exitCode = 1;
}

main().catch(error => {
  console.error("ZenPlay production smoke failed:", error.message);
  process.exitCode = 1;
});
