const DEFAULT_WORKER = "https://zenplay-global-m3u.nxmollpy.workers.dev";
const DEFAULT_PAGES = "https://fix-zenplay-anime-cache-and.mediachafa-transfer.pages.dev";
const DEFAULT_ANIME = "https://pigamer37.alwaysdata.net";
const workerBase = (process.env.ZENPLAY_M3U_WORKER_URL || DEFAULT_WORKER).replace(/\/$/, "");
const pagesBase = (process.env.ZENPLAY_PAGES_BASE_URL || DEFAULT_PAGES).replace(/\/$/, "");
const animeBase = (process.env.ANIMES_BASE_URL || DEFAULT_ANIME).replace(/\/$/, "");
const providers = ["animeav1", "henaojara", "tioanime", "latanime", "porygonsubs"];
const rows = [];

const elapsed = start => Math.round((performance.now() - start) * 10) / 10;
const safeText = value => String(value || "")
  .replace(/https?:\/\/[^\s"'<>]+/gi, "[URL]")
  .replace(/([?&](?:username|password|user|pass|token|apikey|api_key)=)[^&\s]+/gi, "$1[oculto]")
  .replace(/[\r\n\t]+/g, " ")
  .slice(0, 180);

function add(row) {
  rows.push({
    source: safeText(row.source),
    check: safeText(row.check),
    status: safeText(row.status),
    count: row.count ?? "",
    ms: row.ms ?? "",
    detail: safeText(row.detail)
  });
}

async function fetchResponse(url, options = {}) {
  const start = performance.now();
  const controller = new AbortController();
  const timeoutMs = options.timeoutMs || 18000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, {
      method: options.method || "GET",
      headers: options.headers || { Accept: "application/json", "User-Agent": "ZenPlay-Live-Probe/1.0" },
      redirect: "follow",
      signal: controller.signal
    });
    const duration = elapsed(start);
    return { response, ms: duration, error: "" };
  } catch (error) {
    return {
      response: null,
      ms: elapsed(start),
      error: error && error.name === "AbortError" ? "timeout" : safeText(error && error.message || error)
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchJson(url, options = {}) {
  const result = await fetchResponse(url, options);
  if (!result.response) return { ok: false, status: null, ms: result.ms, error: result.error, data: null, headers: null };
  const response = result.response;
  let data = null;
  let parseError = "";
  try {
    data = await response.json();
  } catch {
    parseError = "respuesta no JSON";
    try { await response.body?.cancel(); } catch {}
  }
  return {
    ok: response.ok,
    status: response.status,
    ms: result.ms,
    error: parseError,
    data,
    headers: response.headers
  };
}

function statusLabel(result) {
  if (result.status === null) return "TIMEOUT/RED";
  if (result.status >= 200 && result.status < 300) return "OK";
  if (result.status === 401 || result.status === 403) return "BLOQUEADO";
  if (result.status === 404) return "NO ENCONTRADO";
  if (result.status === 429) return "LIMITADO";
  if (result.status >= 500) return "CAÍDO " + result.status;
  return "HTTP " + result.status;
}

async function probeStream(streamUrl) {
  if (!streamUrl) return { status: "SIN ENLACE", ms: "", detail: "El catálogo no entregó un enlace reproducible." };
  const started = performance.now();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 14000);
  try {
    const response = await fetch(streamUrl, {
      method: "GET",
      headers: {
        Range: "bytes=0-0",
        Accept: "*/*",
        "User-Agent": "VLC/3.0.21 LibVLC/3.0.21"
      },
      redirect: "follow",
      signal: controller.signal
    });
    if (!response.ok && response.status !== 206) {
      let detail="El proveedor rechazó una petición real de reproducción.";
      try{
        const body=await response.text();
        let payload=null;
        try{payload=JSON.parse(body);}catch{}
        if(payload&&payload.error){
          detail=safeText(payload.error);
          if(payload.upstreamError)detail+=" · origen: "+safeText(payload.upstreamError);
          const finalHost=payload.upstreamHeaders&&payload.upstreamHeaders["final-host"];
          const targetRoute=payload.upstreamHeaders&&payload.upstreamHeaders["target-route"];
          const finalRoute=payload.upstreamHeaders&&payload.upstreamHeaders["final-route"];
          if(finalHost)detail+=" · host final: "+safeText(finalHost);
          if(targetRoute)detail+=" · ruta destino: "+safeText(targetRoute);
          if(finalRoute)detail+=" · ruta final: "+safeText(finalRoute);
          const upstream=payload.upstreamHeaders||{};
          const scheme=upstream["target-scheme"],port=upstream["target-port"];
          if(scheme||port)detail+=" · transporte: "+safeText((scheme||"")+"//"+(port||""));
          const headers=upstream["stream-header-names"];
          if(headers)detail+=" · cabeceras: "+safeText(headers);
          if(upstream["auth-present"])detail+=" · auth: "+safeText(upstream["auth-present"]);
        }else if(body){
          detail=safeText(body.slice(0,500));
        }
      }catch{}
      return {status:statusLabel({status:response.status}),ms:elapsed(started),detail};
    }
    const contentType = response.headers.get("Content-Type") || "";
    const reader = response.body && response.body.getReader ? response.body.getReader() : null;
    const first = reader ? await reader.read() : {value:null,done:true};
    const bytes = first.value ? first.value.byteLength : 0;
    if (reader) await reader.cancel().catch(()=>{});
    if (!bytes) {
      return {status:"SIN DATOS",ms:elapsed(started),detail:"El servidor aceptó la respuesta pero no entregó el primer byte del stream."};
    }
    if (/text\/html/i.test(contentType)) {
      return {status:"HTML, NO VIDEO",ms:elapsed(started),detail:"El servidor entregó HTML en lugar de un stream reproducible."};
    }
    return {
      status:"OK · "+response.status,
      ms:elapsed(started),
      detail:"Se recibió el primer bloque de datos ("+bytes+" bytes) con Content-Type "+(contentType||"no informado")+"."
    };
  } catch (error) {
    return {
      status:error&&error.name==="AbortError"?"TIMEOUT":"ERROR DE RED",
      ms:elapsed(started),
      detail:error&&error.name==="AbortError"?"El enlace no entregó datos en 14 segundos.":safeText(error&&error.message||error)
    };
  } finally {
    clearTimeout(timer);
  }
}

async function probeM3UAndXtream() {
  const start = performance.now();
  const health = await fetchJson(workerBase + "/health", { timeoutMs: 12000 });
  add({
    source: "ZenPlay M3U Worker",
    check: "health",
    status: health.ok && health.data && health.data.ok ? "OK" : statusLabel(health),
    ms: health.ms,
    detail: health.data && health.data.service || health.error || "No se pudo confirmar el servicio."
  });
  const catalog = await fetchJson(workerBase + "/catalog", { timeoutMs: 18000 });
  if (!catalog.ok || !catalog.data || !Array.isArray(catalog.data.sources)) {
    add({
      source: "ZenPlay M3U Worker",
      check: "lista de servidores configurados",
      status: statusLabel(catalog),
      ms: catalog.ms,
      detail: catalog.error || catalog.data && catalog.data.error || "No se pudo leer el catálogo compartido."
    });
    return;
  }
  const sources = catalog.data.sources;
  add({
    source: "ZenPlay M3U Worker",
    check: "lista de servidores configurados",
    status: sources.length ? "OK" : "SIN SERVIDORES",
    count: sources.length,
    ms: catalog.ms,
    detail: sources.length ? "Se leyeron los nombres; las URLs y credenciales no se muestran." : "No hay listas guardadas en el Worker."
  });

  // Diagnóstico de transporte para los dos proveedores que devolvieron 525.
  // Se consulta /get.php SIN credenciales: solo comprobamos el handshake HTTP/TLS.
  const alternateTransport = [
    {label:"Otro servidor",host:"myultratv.com:8080"},
    {label:"X3",host:"planettvweb.com:8091"}
  ];
  for (const target of alternateTransport) {
    for (const scheme of ["http","https"]) {
      const check=await fetchResponse(scheme+"://"+target.host+"/get.php",{
        method:"GET",
        timeoutMs:10000,
        headers:{Accept:"*/*","User-Agent":"ZenPlay-Transport-Check/1.0"}
      });
      if(check.response){
        const code=check.response.status;
        add({
          source:target.label,
          check:"transporte "+scheme.toUpperCase()+" (sin credenciales)",
          status:code>=200&&code<500?"RESPONDE HTTP "+code:(code===525||code===526?"TLS FALLIDO "+code:"SERVIDOR "+code),
          ms:check.ms,
          detail:code>=200&&code<500
            ?"El puerto responde sin enviar credenciales; esto no valida usuario/contraseña."
            :"El servidor no completó una respuesta HTTP utilizable."
        });
        try{await check.response.body?.cancel();}catch{}
      }else{
        add({
          source:target.label,
          check:"transporte "+scheme.toUpperCase()+" (sin credenciales)",
          status:check.error==="timeout"?"TIMEOUT":"SIN CONEXIÓN",
          ms:check.ms,
          detail:"No se pudo establecer la conexión sin enviar usuario ni contraseña."
        });
      }
    }
  }

  for (const source of sources) {
    const pageUrl = new URL(workerBase + "/catalog/page");
    pageUrl.searchParams.set("sourceId", source.id);
    pageUrl.searchParams.set("offset", "0");
    pageUrl.searchParams.set("index", "0");
    pageUrl.searchParams.set("limit", "2");
    const page = await fetchJson(pageUrl.href, { timeoutMs: 55000 });
    const items = Array.isArray(page.data && page.data.items) ? page.data.items : [];
    const usable = Number(page.data && page.data.usableCount || 0);
    const status = page.ok
      ? (usable > 0 ? "OK" : (Number(page.data && page.data.skipped || 0) ? "PARCIAL" : "VACÍO"))
      : statusLabel(page);
    add({
      source: source.label || "Servidor M3U",
      check: "leer M3U",
      status,
      count: usable,
      ms: page.ms,
      detail: page.ok
        ? (Number(page.data.streamLines || 0) + " enlaces · " + Number(page.data.skipped || 0) + " omitidos")
        : (page.error || page.data && page.data.error || "El Worker no pudo leer la lista.")
    });
    if (page.ok && items.length) {
      for (const [index,item] of items.slice(0,3).entries()) {
        if (!item || !item.streamUrl) {
          add({
            source: source.label || "Servidor M3U",
            check: "elemento "+(index+1)+" de la M3U",
            status: "SIN ENLACE",
            detail: "El elemento descargado no contiene URL de reproducción."
          });
          continue;
        }
        let tokenMode="INVÁLIDO";
        try{
          const resolved=new URL(item.streamUrl);
          const token=resolved.searchParams.get("token");
          tokenMode=token
            ?(!resolved.searchParams.has("i")&&!resolved.searchParams.has("h")&&!resolved.searchParams.has("o")
              ?"TOKEN DIRECTO CIFRADO":"TOKEN LEGACY CON ÍNDICE")
            :"SIN TOKEN";
        }catch{}
        add({
          source: source.label || "Servidor M3U",
          check: "token de reproducción "+(index+1),
          status: tokenMode,
          detail: tokenMode==="TOKEN DIRECTO CIFRADO"
            ?"El destino individual y sus cabeceras viajan cifrados; no se vuelve a leer get.php."
            :"El enlace no está usando el formato de reproducción directa esperado."
        });
        const playback = await probeStream(item.streamUrl);
        add({
          source: source.label || "Servidor M3U",
          check: "reproducir elemento "+(index+1),
          status: playback.status,
          ms: playback.ms,
          detail: playback.detail
        });
      }
    }

    if (!source.xtream || !source.xtream.available || !source.xtream.endpoint) {
      add({
        source: source.label || "Servidor M3U",
        check: "Xtream API",
        status: "NO APLICA",
        detail: "La URL guardada no identifica un endpoint get.php/player_api.php. La descarga M3U se comprueba por separado."
      });
      continue;
    }

    const statusUrl = new URL(workerBase + "/catalog/xtream/status");
    statusUrl.searchParams.set("sourceId", source.id);
    const xtreamStatus = await fetchJson(statusUrl.href, { timeoutMs: 26000 });
    const authOk = Boolean(xtreamStatus.data && xtreamStatus.data.authenticated);
    const xtreamError = safeText(xtreamStatus.error || xtreamStatus.data && xtreamStatus.data.error || "");
    const upstreamCode = Number((xtreamError.match(/HTTP\s+(\d{3})/i)||[])[1]||0);
    const xtreamState = xtreamStatus.ok
      ? (authOk ? "OK" : "CREDENCIALES RECHAZADAS")
      : upstreamCode===404 ? "SIN PLAYER API (404)"
      : (upstreamCode===525||upstreamCode===526) ? "TLS PROVEEDOR ("+upstreamCode+")"
      : statusLabel(xtreamStatus);
    add({
      source: source.label || "Servidor M3U",
      check: "Xtream autenticación",
      status: xtreamState,
      ms: xtreamStatus.ms,
      detail: xtreamStatus.ok
        ? (xtreamStatus.data.status || "Respuesta recibida") + (xtreamStatus.data.expiration ? " · vence " + xtreamStatus.data.expiration.slice(0, 10) : "")
        : (xtreamError || "No se pudo consultar Player API.")
    });
    if (!xtreamStatus.ok || !authOk) continue;

    for (const kind of ["movie", "series", "live"]) {
      const listUrl = new URL(workerBase + "/catalog/xtream/page");
      listUrl.searchParams.set("sourceId", source.id);
      listUrl.searchParams.set("kind", kind);
      listUrl.searchParams.set("offset", "0");
      listUrl.searchParams.set("limit", "1");
      const list = await fetchJson(listUrl.href, { timeoutMs: 30000 });
      const entries = Array.isArray(list.data && list.data.items) ? list.data.items : [];
      add({
        source: source.label || "Servidor M3U",
        check: "Xtream " + kind,
        status: list.ok ? (entries.length ? "OK" : "VACÍO") : statusLabel(list),
        count: entries.length,
        ms: list.ms,
        detail: list.error || list.data && list.data.error || "Categoría consultada."
      });
      if (kind === "series" && entries[0] && entries[0].seriesId) {
        const detailUrl = new URL(workerBase + "/catalog/xtream/detail");
        detailUrl.searchParams.set("sourceId", source.id);
        detailUrl.searchParams.set("seriesId", entries[0].seriesId);
        const detail = await fetchJson(detailUrl.href, { timeoutMs: 30000 });
        const episodes = Object.values(detail.data && detail.data.episodes || {}).flat();
        add({
          source: source.label || "Servidor M3U",
          check: "Xtream episodios",
          status: detail.ok ? (episodes.length ? "OK" : "SIN EPISODIOS") : statusLabel(detail),
          count: episodes.length,
          ms: detail.ms,
          detail: detail.error || detail.data && detail.data.error || "Detalle de la primera serie."
        });
        if (detail.ok && episodes[0] && episodes[0].streamUrl) {
          const playback = await probeStream(episodes[0].streamUrl);
          add({source: source.label || "Servidor M3U",check:"Xtream stream de episodio",status:playback.status,ms:playback.ms,detail:playback.detail});
        }
      } else if ((kind === "movie" || kind === "live") && entries[0] && entries[0].streamUrl) {
        const playback = await probeStream(entries[0].streamUrl);
        add({source: source.label || "Servidor M3U",check:"Xtream stream "+kind,status:playback.status,ms:playback.ms,detail:playback.detail});
      }
    }
  }
  add({
    source: "ZenPlay M3U Worker",
    check: "tiempo de diagnóstico",
    status: "COMPLETADO",
    ms: elapsed(start),
    detail: "No se imprimieron URLs, tokens ni credenciales."
  });
}

async function probeAnimeProvider(providerId, direct = true) {
  const path = "/catalog/series/" + encodeURIComponent(providerId + "|onair") + ".json";
  const directResult = await fetchJson(animeBase + path, { timeoutMs: 14000 });
  const metas = Array.isArray(directResult.data && directResult.data.metas) ? directResult.data.metas : [];
  add({
    source: providerId,
    check: direct ? "catálogo directo AnimES" : "catálogo via proxy Pages",
    status: directResult.ok ? (metas.length ? "OK" : "VACÍO") : statusLabel(directResult),
    count: metas.length,
    ms: directResult.ms,
    detail: directResult.error || directResult.data && directResult.data.error || (directResult.ok ? "Respuesta JSON válida." : "El backend compartido no respondió.")
  });

  if (directResult.ok && metas[0] && metas[0].id) {
    const metaPath = "/meta/series/" + encodeURIComponent(metas[0].id) + ".json";
    const meta = await fetchJson(animeBase + metaPath, { timeoutMs: 14000 });
    const info = meta.data && meta.data.meta;
    const videos = Array.isArray(info && info.videos) ? info.videos : [];
    add({
      source: providerId,
      check: "ficha del primer anime",
      status: meta.ok && info && info.id ? "OK" : statusLabel(meta),
      count: videos.length,
      ms: meta.ms,
      detail: meta.error || meta.data && meta.data.message || "Metadatos consultados."
    });
    if (meta.ok && videos[0] && videos[0].id) {
      const streamPath = "/stream/series/" + encodeURIComponent(videos[0].id) + ".json";
      const stream = await fetchJson(animeBase + streamPath, { timeoutMs: 18000 });
      const streams = Array.isArray(stream.data && stream.data.streams) ? stream.data.streams : [];
      add({
        source: providerId,
        check: "servidores del primer episodio",
        status: stream.ok ? (streams.length ? "OK" : "SIN STREAMS") : statusLabel(stream),
        count: streams.length,
        ms: stream.ms,
        detail: stream.error || stream.data && stream.data.message || stream.data && stream.data.error || "Lista de reproductores."
      });
    }
  }

  const proxyUrl = new URL(pagesBase + "/api/xupertv/anime");
  proxyUrl.searchParams.set("path", path);
  const proxied = await fetchJson(proxyUrl.href, { timeoutMs: 18000 });
  const cachedMetas = Array.isArray(proxied.data && proxied.data.metas) ? proxied.data.metas : [];
  const cacheMode = proxied.headers && proxied.headers.get("X-Xuper-Cache") || "sin caché";
  add({
    source: providerId,
    check: "catálogo via proxy Pages",
    status: proxied.ok
      ? (cachedMetas.length ? (cacheMode === "stale" ? "CACHÉ ANTIGUA" : "OK") : "VACÍO")
      : statusLabel(proxied),
    count: cachedMetas.length,
    ms: proxied.ms,
    detail: proxied.error || proxied.data && proxied.data.error || cacheMode
  });
}

async function runPool(list, limit, callback) {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, list.length) }, async () => {
    while (next < list.length) {
      const item = list[next++];
      await callback(item);
    }
  }));
}

async function main() {
  add({source:"AnimES",check:"manifest",status:"INICIANDO",detail:"Comprobando el addon público."});
  const manifest = await fetchJson(animeBase + "/manifest.json", { timeoutMs: 12000 });
  rows[0] = {
    source:"AnimES",
    check:"manifest",
    status:manifest.ok ? "OK" : statusLabel(manifest),
    count:Array.isArray(manifest.data && manifest.data.catalogs) ? manifest.data.catalogs.length : "",
    ms:manifest.ms,
    detail:manifest.error || manifest.data && manifest.data.name || "Manifest del addon."
  };

  await runPool(providers, 2, provider => probeAnimeProvider(provider, true));

  const apotoxin = await fetchJson(animeBase + "/stream/series/tt0131179%3A1%3A1.json", { timeoutMs: 16000 });
  const apotoxinStreams = Array.isArray(apotoxin.data && apotoxin.data.streams)
    ? apotoxin.data.streams.filter(stream => /apotoxin/i.test(String(stream.name || "")))
    : [];
  add({
    source:"Apotoxin Fansub",
    check:"stream especial Detective Conan",
    status:apotoxin.ok ? (apotoxinStreams.length ? "OK" : "SIN RESULTADO") : statusLabel(apotoxin),
    count:apotoxinStreams.length,
    ms:apotoxin.ms,
    detail:apotoxin.error || apotoxin.data && apotoxin.data.message || "Fuente especial; no ofrece catálogo propio."
  });

  const cinemeta = await fetchJson("https://v3-cinemeta.strem.io/catalog/series/top.json", { timeoutMs: 12000 });
  const cinemetaMetas = Array.isArray(cinemeta.data && cinemeta.data.metas) ? cinemeta.data.metas : [];
  add({
    source:"Cinemeta",
    check:"catálogo alternativo",
    status:cinemeta.ok ? (cinemetaMetas.length ? "OK" : "VACÍO") : statusLabel(cinemeta),
    count:cinemetaMetas.length,
    ms:cinemeta.ms,
    detail:cinemeta.error || cinemeta.data && cinemeta.data.error || "Metadatos generales de series."
  });

  await probeM3UAndXtream();

  const header = "| Fuente | Comprobación | Estado | Elementos | ms | Detalle |\n|---|---|---:|---:|---:|---|";
  const table = rows.map(row => "| " + [
    row.source,row.check,row.status,row.count,row.ms,row.detail
  ].map(value => String(value ?? "").replace(/\|/g,"/")).join(" | ") + " |").join("\n");
  const summary = "## Prueba en vivo de proveedores ZenPlay\n\n" + header + "\n" + table +
    "\n\nNo se imprimieron enlaces, tokens ni credenciales de las listas M3U.";
  console.log(summary);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const { appendFileSync } = await import("node:fs");
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary + "\n");
  }
}

main().catch(error => {
  console.error("No se pudo completar el diagnóstico:", safeText(error && error.message || error));
  process.exitCode = 1;
});
