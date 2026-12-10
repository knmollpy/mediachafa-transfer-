const ALLOWED_STREAM_HOSTS = new Set([
  "138.121.113.175","138.121.15.230","138.59.227.20","15.204.246.24","158.172.155.130","158.172.217.18",
  "181.78.79.131","183.giatvcdn.com","190.128.214.97","190.93.224.42","200.115.120.1","204.199.3.2",
  "38.187.7.252","38.252.238.18","38.87.224.19","45.134.141.161","45.171.64.30","45.173.231.22",
  "45.184.109.10","45.185.163.75","45.226.205.96","45.70.168.162","5cd577a3dd8ec.streamlock.net",
  "5fb24b460df87.streamlock.net",
  "5f700d5b2c46f.streamlock.net","617c5175c970b.streamlock.net","6c849fb3.wurl.com",
  "amg26268-amg26268c14-freelivesports-emea-10267.playouts.now.amagi.tv","arcast.net",
  "bantel-cdn1.iptvperu.tv","ca.centaurychile.com","canadaremar2.todostreaming.es",
  "canal11saltatv.unpocodeawita.workers.dev","canal8mdq.unpocodeawita.workers.dev","canaletaplus.com",
  "canalsantaferts.argtelemax.workers.dev","cdn.40mediagroup.com","cdn.mycloudstream.io","cdn1.tvlin.net",
  "cloud.tvomix.com","coninfo.net","edge.enhdtv.com","edgectc.com","envivo.cespalarroyito.coop",
  "g1.mc-hor.transport.edge-access.net","g2.mc-hor.transport.edge-access.net","g4.vxral-hor.transport.edge-access.net",
  "genexservicios.com","intelincloud01.com.ar","iptv.bitred.cl","iptv.ixfo.com.ar","lbgo.bozztv.com",
  "live.enhdtv.com","live2.tensila.com","live20.bozztv.com","livestream.lumpentv.com.ar","livetrx01.vodgc.net",
  "mdstrm.com","media.cdnvid.com","media.neuquen.gov.ar","micanal.ovh","mistserver.telpin.com.ar",
  "mp.panelchs.com","nd106.republicaservers.com","ntvcanal7.com.ar","online.coopmorteros.coop",
  "op-group1-swiftservehd-1.dens.tv","panel.host-live.com","player.videohost.click","prepublish.f.qaotic.net",
  "proxystream.iteltv.com.ar","radiomaria.inovanex.stream","redirector.rudo.video","smt-usr-edge01.sensa.com.ar",
  "srs.unsj.edu.ar","srv2.zcast.com.br","srv4.zcast.com.br","stmv1.voxtvhd.com.br","stmv4.voxtvhd.com.br",
  "stmv6.voxtvhd.com.br","stmvideo3.livecastv.com","stmvideo6.livecastv.com","stratus.stream.cespi.unlp.edu.ar",
  "stream-gtlc.telecentro.net.ar","stream.arcast.com.ar","stream.arcast.live","stream.arcast.net",
  "stream.radiosmundiales.com","stream.t5satelital.blog","stream1.sersat.com","streamconex.com",
  "streaming.telered.com.ar","streaming01.mikrolive.tv","streamlov.alsolnet.com","streamtv12.ddns.net",
  "streamyes.alsolnet.com","tdcserver.com","tuvideoonline.com.ar","tv.alterna.ar","tv.mediacp.eu",
  "tv.streamcasthd.com","unlimited1-us.dps.live","videohd.live","videostream.shockmedia.com.ar",
  "vivo.canal3tacural.com.ar","vivo.solumedia.com","vs20.live.opencaster.com","vtm2.msinteractiva.com",
  "w2.manasat.com","www.coninfo.net"
]);

function isAnimeMediaHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return host === "mp4upload.com" || host.endsWith(".mp4upload.com") ||
    host === "yourupload.com" || host.endsWith(".yourupload.com") ||
    /(^|\\.)uqload\\.(?:com|co|io|net|to|org)$/.test(host);
}

function isAllowedHost(hostname) {
  const host = String(hostname || "").toLowerCase();
  return ALLOWED_STREAM_HOSTS.has(host) || isAnimeMediaHost(host);
}

function validTarget(value) {
  try {
    const url = new URL(value);
    if (!["http:", "https:"].includes(url.protocol)) return null;
    if (url.username || url.password || !isAllowedHost(url.hostname)) return null;
    url.hash = "";
    return url;
  } catch {
    return null;
  }
}

function cleanHeader(value, maxLength) {
  const text = String(value || "").slice(0, maxLength);
  return /[\r\n]/.test(text) ? "" : text;
}

function proxyReference(value, base, origin) {
  try {
    const absolute = new URL(value, base);
    if (!["http:", "https:"].includes(absolute.protocol)) return value;
    if (!isAllowedHost(absolute.hostname)) return absolute.href;
    const proxy = new URL("/api/xupertv/stream", origin);
    proxy.searchParams.set("url", absolute.href);
    return proxy.href;
  } catch {
    return value;
  }
}

function rewriteManifest(text, baseUrl, origin) {
  return String(text).split(/\r?\n/).map(line => {
    const trimmed = line.trim();
    if (!trimmed) return line;
    if (trimmed.startsWith("#")) {
      return line.replace(/URI="([^"]+)"/g, (_match, uri) =>
        'URI="' + proxyReference(uri, baseUrl, origin) + '"'
      );
    }
    return proxyReference(trimmed, baseUrl, origin);
  }).join("\n");
}

async function fetchAllowed(target, headers, redirects = 0) {
  const response = await fetch(target.href, {
    method: "GET",
    headers,
    redirect: "manual",
    signal: AbortSignal.timeout(20000)
  });
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    if (redirects >= 4) throw new Error("La señal redirige demasiadas veces.");
    const location = response.headers.get("location");
    if (!location) return response;
    const next = validTarget(new URL(location, target).href);
    if (!next) throw new Error("La señal redirigió a un servidor que no está habilitado.");
    return fetchAllowed(next, headers, redirects + 1);
  }
  return response;
}

function makeHeaders(upstream, contentType, cacheControl) {
  const headers = new Headers({
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
    "Access-Control-Allow-Headers": "Range, Origin, Accept, Content-Type",
    "Access-Control-Expose-Headers": "Accept-Ranges, Content-Length, Content-Range",
    "Cache-Control": cacheControl,
    "X-Content-Type-Options": "nosniff"
  });
  if (contentType) headers.set("Content-Type", contentType);
  for (const name of ["accept-ranges", "content-range", "content-length"]) {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

export async function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS",
      "Access-Control-Allow-Headers": "Range, Origin, Accept, Content-Type",
      "Access-Control-Max-Age": "86400"
    }
  });
}

export async function onRequestGet({ request }) {
  const requestUrl = new URL(request.url);
  const target = validTarget(requestUrl.searchParams.get("url") || "");
  if (!target) {
    return new Response("Fuente no habilitada para el proxy IPTV.", {
      status: 403,
      headers: makeHeaders(new Response(null), "text/plain; charset=utf-8", "no-store")
    });
  }

  const upstreamHeaders = new Headers({
    "User-Agent": cleanHeader(requestUrl.searchParams.get("ua"), 300) ||
      "Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/124.0 Mobile Safari/537.36",
    "Accept": "*/*"
  });
  const referer = cleanHeader(requestUrl.searchParams.get("ref"), 500);
  if (referer) {
    try {
      const refUrl = new URL(referer);
      if (["http:", "https:"].includes(refUrl.protocol)) upstreamHeaders.set("Referer", refUrl.href);
    } catch {}
  }
  const range = request.headers.get("Range");
  if (range && /^bytes=\d*-\d*$/.test(range)) upstreamHeaders.set("Range", range);

  try {
    const upstream = await fetchAllowed(target, upstreamHeaders);
    const contentType = upstream.headers.get("content-type") || "";
    const finalUrl = upstream.url || target.href;
    const final = new URL(finalUrl);
    if (!isAllowedHost(final.hostname)) {
      return new Response("La señal redirigió a un servidor no habilitado.", {
        status: 403,
        headers: makeHeaders(new Response(null), "text/plain; charset=utf-8", "no-store")
      });
    }
    const looksLikeManifest = /\.m3u8?(?:$|[?#])/i.test(final.pathname) ||
      /mpegurl|vnd\.apple\.mpegurl/i.test(contentType);

    if (looksLikeManifest && upstream.ok) {
      const body = await upstream.text();
      if (body.length > 2 * 1024 * 1024) {
        return new Response("El manifiesto IPTV supera el tamaño permitido.", {
          status: 413,
          headers: makeHeaders(upstream, "text/plain; charset=utf-8", "no-store")
        });
      }
      const rewritten = rewriteManifest(body, finalUrl, requestUrl.origin);
      const manifestHeaders = makeHeaders(new Response(null), "application/vnd.apple.mpegurl; charset=utf-8", "no-store");
      return new Response(rewritten, {
        status: upstream.status,
        headers: manifestHeaders
      });
    }

    return new Response(upstream.body, {
      status: upstream.status,
      statusText: upstream.statusText,
      headers: makeHeaders(upstream, contentType || "application/octet-stream", "no-store")
    });
  } catch (error) {
    return new Response(error instanceof Error ? error.message : "No se pudo obtener la señal.", {
      status: 502,
      headers: makeHeaders(new Response(null), "text/plain; charset=utf-8", "no-store")
    });
  }
}
