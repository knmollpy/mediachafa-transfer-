(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const state = { channels: [], current: null, hls: null, shaka: null, mpegts: null, hlsRecoveryAttempts: 0, favorites: new Set(), category: "all", query: "", lowResource: false, active: false, sourceName: "", trackHandler: null };

  function esc(value) {
    return String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" })[char]);
  }
  function safeUrl(value, base) {
    try {
      const url = base ? new URL(value, base) : new URL(value);
      return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
    } catch { return null; }
  }
  let xuperIntroTimer = null;
  function showXuperIntro() {
    const host=$("xupertv-root");
    if(!host)return;
    const previous=host.querySelector(".xuper-intro-screen");
    if(previous)previous.remove();
    const intro=document.createElement("div");
    intro.className="xuper-intro-screen";
    intro.setAttribute("role","img");
    intro.setAttribute("aria-label","ZenPlay");
    const mark=document.createElement("div");
    mark.className="zenplay-intro-mark";
    mark.innerHTML='<span class="zenplay-intro-symbol" aria-hidden="true">▶</span><span>ZENPLAY</span><small>MEDIA CHAFA</small>';
    intro.appendChild(mark);
    host.appendChild(intro);
    if(xuperIntroTimer)window.clearTimeout(xuperIntroTimer);
    xuperIntroTimer=window.setTimeout(()=>{
      if(!intro.isConnected)return;
      intro.classList.add("is-leaving");
      window.setTimeout(()=>intro.remove(),460);
      xuperIntroTimer=null;
    },3600);
  }
  function dismissXuperIntro() {
    if(xuperIntroTimer){window.clearTimeout(xuperIntroTimer);xuperIntroTimer=null;}
    const intro=document.querySelector("#xupertv-root .xuper-intro-screen");
    if(intro)intro.remove();
  }
  function parseAttrs(line) {
    const attrs = {};
    for (const match of line.matchAll(/([\w-]+)="([^"]*)"/g)) attrs[match[1].toLowerCase()] = match[2];
    return attrs;
  }
  function parseM3U(text, baseUrl) {
    const result = [];
    let pending = null;
    let groupFallback = "";
    for (const raw of String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith("#EXTINF:")) {
        const comma = line.indexOf(",");
        const meta = comma < 0 ? line : line.slice(0, comma);
        const attrs = parseAttrs(meta);
        pending = {
          name: (comma >= 0 ? line.slice(comma + 1).trim() : "") || attrs["tvg-name"] || attrs["tvg-id"] || "Canal sin nombre",
          logo: safeUrl(attrs["tvg-logo"] || ""),
          group: attrs["group-title"] || groupFallback || "Sin categoría",
          tvgId: attrs["tvg-id"] || "",
          userAgent: attrs["http-user-agent"] || "",
          referrer: attrs["http-referrer"] || ""
        };
        groupFallback = "";
        continue;
      }
      if (line.startsWith("#EXTGRP:")) {
        groupFallback = line.slice(8).trim();
        if (pending && pending.group === "Sin categoría") pending.group = groupFallback;
        continue;
      }
      const vlcOption = line.match(/^#EXTVLCOPT:(http-user-agent|http-referrer)=(.*)$/i);
      if (vlcOption && pending) {
        if (vlcOption[1].toLowerCase() === "http-user-agent") pending.userAgent = vlcOption[2].trim();
        else pending.referrer = vlcOption[2].trim();
        continue;
      }
      if (line.startsWith("#")) continue;
      if (!/^https?:\/\//i.test(line) && !baseUrl) { pending = null; continue; }
      const url = safeUrl(line, baseUrl);
      if (!url) { pending = null; continue; }
      const info = pending || {};
      result.push({
        id: result.length,
        name: info.name || "Canal " + (result.length + 1),
        logo: info.logo || "",
        group: info.group || "Sin categoría",
        tvgId: info.tvgId || "",
        userAgent: info.userAgent || "",
        referrer: info.referrer || "",
        url
      });
      pending = null;
    }
    return result;
  }
  function status(message, tone) {
    const node = $("xt-status");
    if (node) { node.textContent = message; node.dataset.tone = tone || "info"; }
  }
  function renderCategories() {
    const select = $("xt-category");
    if (!select) return;
    const groups = Array.from(new Set(state.channels.map((item) => item.group))).sort((a,b) => a.localeCompare(b,"es"));
    const prior = state.category;
    select.innerHTML = '<option value="all">Todas las categorías</option><option value="favorites">★ Favoritos</option>' +
      groups.map((g) => '<option value="' + esc(g) + '">' + esc(g) + '</option>').join("");
    select.value = prior === "favorites" || groups.includes(prior) ? prior : "all";
    state.category = select.value;
  }
  function renderChannels() {
    const list = $("xt-channel-list");
    if (!list) return;
    const query = state.query.toLocaleLowerCase("es");
    const matches = state.channels.filter((item) => {
      const categoryOk = state.category === "all" || (state.category === "favorites" ? state.favorites.has(item.id) : item.group === state.category);
      const searchOk = !query || item.name.toLocaleLowerCase("es").includes(query) || item.group.toLocaleLowerCase("es").includes(query) || item.tvgId.toLocaleLowerCase("es").includes(query);
      return categoryOk && searchOk;
    });
    $("xt-channel-count").textContent = matches.length + (matches.length === 1 ? " canal" : " canales");
    const limit = state.lowResource ? 120 : 350;
    const shown = matches.slice(0, limit);
    if (!shown.length) {
      list.innerHTML = '<div class="xt-empty"><span>▣</span><strong>No hay canales para mostrar</strong><small>Probá otra búsqueda o categoría, o cargá una lista M3U.</small></div>';
      return;
    }
    list.innerHTML = shown.map((item) => {
      const selected = state.current && state.current.id === item.id;
      const favorite = state.favorites.has(item.id);
      const logo = !state.lowResource && item.logo
        ? '<img class="xt-channel-logo" src="' + esc(item.logo) + '" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<span class="xt-channel-placeholder">TV</span>';
      return '<article class="xt-channel-row' + (selected ? ' is-playing' : '') + '">' +
        '<button class="xt-channel-main" type="button" data-xt-play="' + item.id + '" aria-label="Reproducir ' + esc(item.name) + '">' +
        logo + '<span class="xt-channel-copy"><strong>' + esc(item.name) + '</strong><small>' + esc(item.group) + '</small></span><span class="xt-play-mark" aria-hidden="true">▶</span></button>' +
        '<button class="xt-favorite' + (favorite ? ' is-favorite' : '') + '" type="button" data-xt-favorite="' + item.id + '" aria-label="' + (favorite ? 'Quitar de favoritos' : 'Agregar a favoritos') + '">' + (favorite ? "★" : "☆") + '</button></article>';
    }).join("");
    if (matches.length > limit) list.insertAdjacentHTML("beforeend", '<p class="xt-list-limit">Se muestran los primeros ' + limit + ' resultados. Usá la búsqueda para encontrar otros canales.</p>');
  }
  async function loadScript(urls, globalName) {
    if (globalName && window[globalName]) return window[globalName];
    const candidates = Array.isArray(urls) ? urls : [urls];
    let lastError = null;
    for (const url of candidates) {
      try {
        const existing = Array.from(document.scripts).find((node) => node.src === url);
        if (existing) {
          // El preload está declarado antes de tv.js con defer, por lo que al
          // llegar acá ya terminó. Si falló, quitamos la etiqueta para probar el CDN alternativo.
          if (existing.id === "xuper-hls-preload" && globalName && !window[globalName]) {
            existing.remove();
            continue;
          }
          await new Promise((resolve, reject) => {
            if (globalName && window[globalName]) return resolve();
            existing.addEventListener("load", resolve, { once: true });
            existing.addEventListener("error", reject, { once: true });
          });
        } else {
          await new Promise((resolve, reject) => {
            const script = document.createElement("script");
            script.src = url;
            script.async = true;
            script.crossOrigin = "anonymous";
            script.onload = resolve;
            script.onerror = () => {
              script.remove();
              reject(new Error("No se pudo cargar el reproductor auxiliar desde " + new URL(url).hostname + "."));
            };
            document.head.appendChild(script);
          });
        }
        if (!globalName || window[globalName]) return globalName ? window[globalName] : true;
        throw new Error("El reproductor auxiliar se cargó sin exponer su API.");
      } catch (error) {
        lastError = error;
      }
    }
    throw lastError || new Error("No se pudo cargar el reproductor auxiliar.");
  }
  async function releasePlayers(clearVideo) {
    const video = $("xt-video");
    if (state.hls) { try { state.hls.destroy(); } catch {} state.hls = null; }
    if (state.shaka) { try { await state.shaka.destroy(); } catch {} state.shaka = null; }
    if (state.mpegts) {
      try { state.mpegts.pause(); } catch {}
      try { await state.mpegts.unload(); } catch {}
      try { state.mpegts.detachMediaElement(); } catch {}
      try { await state.mpegts.destroy(); } catch {}
      state.mpegts = null;
    }
    state.hlsRecoveryAttempts = 0;
    if (video) {
      try { video.pause(); } catch {}
      if (clearVideo) { video.removeAttribute("src"); video.load(); }
      if (video.parentElement) video.parentElement.classList.remove("is-playing");
    }
  }

  // Cambiar entre señales HLS no debe esperar una promesa: el navegador conserva
  // así la activación del toque que permite iniciar el audio/video automáticamente.
  function releaseHlsForSwitch(clearVideo) {
    const video = $("xt-video");
    if (state.hls) { try { state.hls.destroy(); } catch {} state.hls = null; }
    state.hlsRecoveryAttempts = 0;
    if (!video) return;
    try { video.pause(); } catch {}
    if (clearVideo) {
      video.removeAttribute("src");
      try { video.load(); } catch {}
    }
    if (video.parentElement) video.parentElement.classList.remove("is-playing");
  }
  function kindOf(value) {
    const url = new URL(value);
    let path = url.pathname.toLowerCase();
    const original = url.searchParams.get("url");
    if (original) {
      try { path = new URL(original).pathname.toLowerCase(); } catch {}
    }
    if (path.endsWith(".m3u8")) return "hls";
    if (path.endsWith(".mpd")) return "dash";
    if (path.endsWith(".ts") || path.endsWith(".m2ts") || path.endsWith(".mts")) return "mpegts";
    if (path.endsWith(".flv")) return "flv";
    return "file";
  }
  function trackLabel(track, index, kind) {
    const language = String(track && (track.lang || track.language || track.languageCode) || "").trim();
    const name = String(track && (track.name || track.label || track.roles && track.roles[0]) || "").trim();
    const code = language ? " (" + language + ")" : "";
    return (name || language || ((kind === "audio" ? "Audio " : "Subtítulos ") + (index + 1))) + (name && language && !name.toLowerCase().includes(language.toLowerCase()) ? code : "");
  }
  function getQualityLevels() {
    const byHeight = new Map();
    if (state.hls && Array.isArray(state.hls.levels)) {
      state.hls.levels.forEach((level, levelIndex) => {
        const height = Number(level && level.height || 0);
        if (!height) return;
        const bitrate = Number(level.bitrate || level.maxBitrate || level.averageBitrate || 0);
        const key = String(height);
        const previous = byHeight.get(key);
        if (!previous || bitrate > previous.bitrate) {
          byHeight.set(key, {
            value:key, height, width:Number(level.width || 0), bitrate, levelIndex,
            label:height + "p"
          });
        }
      });
    } else if (state.shaka && state.shaka.getVariantTracks) {
      const variants = state.shaka.getVariantTracks() || [];
      const active = variants.find(track => track.active);
      variants.forEach(track => {
        const height = Number(track && track.height || 0);
        if (!height) return;
        const key = String(height);
        const bitrate = Number(track.bandwidth || track.videoBandwidth || 0);
        const previous = byHeight.get(key);
        const sameAudio = active && track.audioId && active.audioId === track.audioId;
        const previousSameAudio = previous && active && previous.audioId && previous.audioId === active.audioId;
        if (!previous || (sameAudio && !previousSameAudio) || (sameAudio === previousSameAudio && bitrate > previous.bitrate)) {
          byHeight.set(key, {
            value:key, height, width:Number(track.width || 0), bitrate, levelIndex:-1,
            label:height + "p"
          });
        }
      });
    } else {
      const video = $("xt-video");
      if (video && Number(video.videoHeight) > 0) {
        const height = Number(video.videoHeight);
        return [{
          value:"source", height, width:Number(video.videoWidth || 0), bitrate:0, levelIndex:-1,
          label:height + "p · original"
        }];
      }
    }
    return Array.from(byHeight.values()).sort((a,b)=>a.height-b.height);
  }

  function getTracks() {
    const video = $("xt-video");
    let audio = [], subtitles = [];
    if (state.hls) {
      audio = (state.hls.audioTracks || []).map((track, index) => ({
        index, label: trackLabel(track, index, "audio"), selected: index === state.hls.audioTrack
      }));
      subtitles = (state.hls.subtitleTracks || []).map((track, index) => ({
        index, label: trackLabel(track, index, "subtitle"), selected: index === state.hls.subtitleTrack
      }));
    } else if (state.shaka) {
      const variants = state.shaka.getVariantTracks ? state.shaka.getVariantTracks() : [];
      const seen = new Set();
      audio = variants.map((track, index) => ({ track, index })).filter(({track}) => {
        const key = String(track.audioId || track.language || track.label || "audio");
        if (seen.has(key)) return false;
        seen.add(key); return true;
      }).map(({track,index}) => ({
        index, label: trackLabel(track,index,"audio") + (track.height ? " · " + track.height + "p" : ""),
        selected: Boolean(track.active)
      }));
      subtitles = (state.shaka.getTextTracks ? state.shaka.getTextTracks() : []).map((track,index) => ({
        index, label: trackLabel(track,index,"subtitle"), selected: Boolean(track.active)
      }));
    } else if (video) {
      const nativeAudio = video.audioTracks;
      if (nativeAudio) for (let i = 0; i < nativeAudio.length; i++) {
        const track = nativeAudio[i];
        audio.push({ index:i, label:trackLabel(track,i,"audio"), selected:Boolean(track.enabled) });
      }
      const nativeText = video.textTracks;
      if (nativeText) for (let i = 0; i < nativeText.length; i++) {
        const track = nativeText[i];
        if (track.kind === "subtitles" || track.kind === "captions") {
          subtitles.push({ index:i, label:trackLabel(track,i,"subtitle"), selected:track.mode === "showing" });
        }
      }
    }
    return { audio, subtitles, quality:getQualityLevels(), selectedQuality:state.selectedQuality || "auto" };
  }
  function notifyTracks() {
    if (typeof state.trackHandler === "function") {
      try { state.trackHandler(getTracks()); } catch {}
    }
  }
  function selectAudioTrack(index) {
    const n = Number(index);
    if (!Number.isInteger(n) || n < 0) return;
    if (state.hls) { state.hls.audioTrack = n; return; }
    if (state.shaka) {
      const tracks = state.shaka.getVariantTracks ? state.shaka.getVariantTracks() : [];
      if (tracks[n]) state.shaka.selectVariantTrack(tracks[n], true);
      return;
    }
    const tracks = $("xt-video") && $("xt-video").audioTracks;
    if (tracks && tracks[n]) for (let i=0;i<tracks.length;i++) tracks[i].enabled = i === n;
    notifyTracks();
  }
  function selectSubtitleTrack(index) {
    const n = Number(index);
    if (state.hls) { state.hls.subtitleTrack = Number.isInteger(n) ? n : -1; return; }
    if (state.shaka) {
      if (n < 0) { state.shaka.setTextTrackVisibility(false); return; }
      const tracks = state.shaka.getTextTracks ? state.shaka.getTextTracks() : [];
      if (tracks[n]) { state.shaka.selectTextTrack(tracks[n]); state.shaka.setTextTrackVisibility(true); }
      return;
    }
    const tracks = $("xt-video") && $("xt-video").textTracks;
    if (tracks) for (let i=0;i<tracks.length;i++) {
      if (tracks[i].kind === "subtitles" || tracks[i].kind === "captions") tracks[i].mode = i === n ? "showing" : "disabled";
    }
    notifyTracks();
  }
  function waitForVerifiedVideo(video,minimumSeconds,timeoutMs) {
    return new Promise((resolve,reject)=>{
      let settled=false;
      const cleanup=()=>{
        clearTimeout(timer);
        video.removeEventListener("loadedmetadata",check);
        video.removeEventListener("durationchange",check);
        video.removeEventListener("canplay",check);
        video.removeEventListener("error",onError);
      };
      const finish=(error,value)=>{
        if(settled)return;
        settled=true;cleanup();
        if(error)reject(error);else resolve(value);
      };
      const onError=()=>finish(new Error("El navegador no pudo decodificar el archivo de video."));
      const check=()=>{
        if(video.error)return onError();
        const duration=Number(video.duration);
        if(Number.isFinite(duration)&&duration>0&&duration<minimumSeconds){
          return finish(new Error("El archivo encontrado es demasiado corto ("+Math.round(duration)+" s). Se descartó para evitar reproducir una muestra."));
        }
        if(Number.isFinite(duration)&&duration>=minimumSeconds&&video.readyState>=3){
          return finish(null,duration);
        }
      };
      const timer=setTimeout(()=>finish(new Error("El archivo no entregó datos de reproducción compatibles a tiempo.")),timeoutMs||20000);
      video.addEventListener("loadedmetadata",check);
      video.addEventListener("durationchange",check);
      video.addEventListener("canplay",check);
      video.addEventListener("error",onError);
      check();
    });
  }
  function selectQuality(value) {
    const requested = String(value || "auto");
    if (requested === "auto") {
      state.selectedQuality = "auto";
      if (state.hls) state.hls.currentLevel = -1;
      if (state.shaka) state.shaka.configure({ abr:{ enabled:true } });
      notifyTracks();
      return;
    }
    const quality = getQualityLevels().find(entry => entry.value === requested);
    if (!quality) return;
    if (state.hls) {
      if (quality.levelIndex < 0) return;
      // Cambia en el siguiente fragmento para conservar el búfer ya descargado.
      state.hls.nextLevel = quality.levelIndex;
    } else if (state.shaka) {
      const variants = state.shaka.getVariantTracks ? state.shaka.getVariantTracks() : [];
      const current = variants.find(track => track.active);
      const candidates = variants.filter(track => Number(track.height || 0) === quality.height);
      if (!candidates.length) return;
      const target = candidates.find(track => current && track.audioId && track.audioId === current.audioId) ||
        candidates.slice().sort((a,b)=>Number(b.bandwidth||0)-Number(a.bandwidth||0))[0];
      state.shaka.configure({ abr:{ enabled:false } });
      state.shaka.selectVariantTrack(target, true, 5);
    } else {
      return;
    }
    state.selectedQuality = quality.value;
    notifyTracks();
  }

  function preferenceMatchesTrack(track, preference) {
    const value=String(track&&(track.lang||track.language||track.languageCode||track.name||track.label)||"").toLowerCase();
    if(!value)return false;
    if(preference==="es-419")return /es[-_ ]?(419|mx|ar|lat)|latin|latino|espanol latino/.test(value);
    if(preference==="es")return /(^|[^a-z])(es|spa|spanish|espanol|castellano)([^a-z]|$)/.test(value)||/es[-_]/.test(value);
    if(preference==="original")return !/(^|[^a-z])(es|spa|spanish|espanol|castellano)([^a-z]|$)/.test(value);
    return false;
  }
  function applyPlaybackPreferences(channel) {
    const audioPref=channel&&channel.preferredAudio||"auto";
    const subtitlePref=channel&&channel.preferredSubtitles||"auto";
    if(state.hls) {
      if(audioPref!=="auto"&&audioPref!=="original") {
        const audio=state.hls.audioTracks||[];
        const index=audio.findIndex(track=>preferenceMatchesTrack(track,audioPref));
        if(index>=0)state.hls.audioTrack=index;
      } else if(audioPref==="original") {
        const audio=state.hls.audioTracks||[];
        const index=audio.findIndex(track=>!preferenceMatchesTrack(track,"es"));
        if(index>=0)state.hls.audioTrack=index;
      }
      if(subtitlePref==="off")state.hls.subtitleTrack=-1;
      else if(subtitlePref==="es") {
        const subtitles=state.hls.subtitleTracks||[];
        const index=subtitles.findIndex(track=>preferenceMatchesTrack(track,"es"));
        if(index>=0)state.hls.subtitleTrack=index;
      }
      notifyTracks();return;
    }
    if(state.shaka) {
      const variants=state.shaka.getVariantTracks?state.shaka.getVariantTracks():[];
      if(audioPref!=="auto") {
        const track=variants.find(t=>preferenceMatchesTrack(t,audioPref));
        if(track)state.shaka.selectVariantTrack(track,true);
      }
      const text=state.shaka.getTextTracks?state.shaka.getTextTracks():[];
      if(subtitlePref==="off")state.shaka.setTextTrackVisibility(false);
      else if(subtitlePref==="es") {
        const track=text.find(t=>preferenceMatchesTrack(t,"es"));
        if(track){state.shaka.selectTextTrack(track);state.shaka.setTextTrackVisibility(true);}
      }
      notifyTracks();return;
    }
    const video=$("xt-video");if(!video)return;
    const audio=video.audioTracks;
    if(audio&&audioPref!=="auto") {
      let selected=-1;
      for(let i=0;i<audio.length;i++)if(preferenceMatchesTrack(audio[i],audioPref)){selected=i;break;}
      if(selected>=0)for(let i=0;i<audio.length;i++)audio[i].enabled=i===selected;
    }
    const subtitles=video.textTracks;
    if(subtitles) {
      if(subtitlePref==="off")for(let i=0;i<subtitles.length;i++)subtitles[i].mode="disabled";
      else if(subtitlePref==="es") {
        let selected=-1;
        for(let i=0;i<subtitles.length;i++)if(preferenceMatchesTrack(subtitles[i],"es")){selected=i;break;}
        if(selected>=0)for(let i=0;i<subtitles.length;i++)subtitles[i].mode=i===selected?"showing":"disabled";
      }
    }
    notifyTracks();
  }
  function hlsStartupError(data) {
    const detail = String(data && (data.details || data.type) || "networkError");
    const code = Number(data && data.response && data.response.code || 0);
    const labels = {
      manifestLoadError: "el servidor rechazó o no entregó el manifiesto",
      manifestLoadTimeOut: "el servidor tardó demasiado en entregar el manifiesto",
      manifestParsingError: "el manifiesto HLS está mal formado",
      levelLoadError: "no se pudo cargar la variante de video",
      levelLoadTimeOut: "la variante de video agotó el tiempo de espera",
      fragLoadError: "no se pudo descargar un segmento de video",
      fragLoadTimeOut: "un segmento de video tardó demasiado",
      bufferAddCodecError: "el navegador no admite el códec de esta señal",
      keyLoadError: "no se pudo obtener la clave de reproducción"
    };
    const message = labels[detail] || detail.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
    return new Error("La fuente HLS falló" + (code ? " (HTTP " + code + ")" : "") + ": " + message + ".");
  }

  function attachHlsSource(Hls, video, channel, sourceUrl, profile) {
    return new Promise((resolve, reject) => {
      const light = state.lowResource || profile === "light";
      const stable = profile === "compatibility";
      const hls = new Hls({
        enableWorker: !light,
        lowLatencyMode: false,
        capLevelToPlayerSize: true,
        backBufferLength: light ? 8 : stable ? 60 : 30,
        maxBufferLength: light ? 10 : stable ? 50 : 30,
        maxMaxBufferLength: light ? 18 : stable ? 90 : 60,
        maxBufferHole: 0.5,
        manifestLoadingMaxRetry: 2,
        levelLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 3,
        manifestLoadingTimeOut: 10000,
        levelLoadingTimeOut: 10000,
        fragLoadingTimeOut: 15000
      });
      state.hls = hls;
      state.hlsRecoveryAttempts = 0;
      let settled = false;
      let timer = null;

      const cleanupStartup = () => {
        if (timer) clearTimeout(timer);
        hls.off(Hls.Events.MEDIA_ATTACHED, onMediaAttached);
        hls.off(Hls.Events.MANIFEST_PARSED, onManifestParsed);
        hls.off(Hls.Events.ERROR, onStartupError);
        if (Hls.Events.DESTROYING) hls.off(Hls.Events.DESTROYING, onDestroying);
      };
      const finish = (error, destroyPlayer) => {
        if (settled) return;
        settled = true;
        cleanupStartup();
        if (error && state.hls === hls) state.hls = null;
        if (error && destroyPlayer !== false) {
          try { hls.destroy(); } catch {}
        }
        if (error) reject(error);
        else {
          hls.on(Hls.Events.ERROR, onRuntimeError);
          resolve(hls);
        }
      };
      const onMediaAttached = () => {
        if (state.current !== channel) {
          finish(new Error("Se canceló el cambio de canal."), true);
          return;
        }
        try {
          hls.loadSource(sourceUrl);
        } catch (error) {
          finish(error instanceof Error ? error : new Error("No se pudo abrir la fuente HLS."), true);
        }
      };
      const onManifestParsed = () => {
        if (state.current !== channel) {
          finish(new Error("Se canceló el cambio de canal."), true);
          return;
        }
        finish(null, false);
        notifyTracks();
      };
      const onStartupError = (_event, data) => {
        if (!data || !data.fatal) return;
        finish(hlsStartupError(data), true);
      };
      const onDestroying = () => finish(new Error("Se canceló la reproducción del canal."), false);
      const onRuntimeError = (_event, data) => {
        if (!data || !data.fatal || state.hls !== hls || state.current !== channel) return;
        if (data.type === Hls.ErrorTypes.NETWORK_ERROR && state.hlsRecoveryAttempts < 2) {
          state.hlsRecoveryAttempts++;
          hls.startLoad();
          status("Reconectando la señal en vivo…", "loading");
          return;
        }
        if (data.type === Hls.ErrorTypes.MEDIA_ERROR && state.hlsRecoveryAttempts < 3) {
          state.hlsRecoveryAttempts++;
          hls.recoverMediaError();
          status("Recuperando el decodificador de video…", "loading");
          return;
        }
        status(hlsStartupError(data).message + " Probá otro canal.", "error");
      };

      timer = setTimeout(
        () => finish(new Error("El servidor no respondió al manifiesto HLS en 12 segundos."), true),
        12000
      );
      hls.on(Hls.Events.MEDIA_ATTACHED, onMediaAttached);
      hls.on(Hls.Events.MANIFEST_PARSED, onManifestParsed);
      hls.on(Hls.Events.ERROR, onStartupError);
      if (Hls.Events.DESTROYING) hls.on(Hls.Events.DESTROYING, onDestroying);
      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, () => {
        if (state.current === channel && state.hls === hls) {
          applyPlaybackPreferences(channel);
          notifyTracks();
        }
      });
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, () => {
        if (state.current === channel && state.hls === hls) {
          applyPlaybackPreferences(channel);
          notifyTracks();
        }
      });
      const onQualityUpdate = () => {
        if (state.current === channel && state.hls === hls) notifyTracks();
      };
      if (Hls.Events.LEVELS_UPDATED) hls.on(Hls.Events.LEVELS_UPDATED, onQualityUpdate);
      if (Hls.Events.LEVEL_SWITCHED) hls.on(Hls.Events.LEVEL_SWITCHED, onQualityUpdate);
      try {
        hls.attachMedia(video);
      } catch (error) {
        finish(error instanceof Error ? error : new Error("No se pudo conectar HLS al reproductor."), true);
      }
    });
  }

  function ensureVideoElement() {
    let video=$("xt-video");
    if(video)return video;
    const frame=document.querySelector("#xupertv-root .xcat-player-frame") ||
      document.querySelector("#xupertv-root .xt-player-frame");
    if(!frame)return null;
    video=document.createElement("video");
    video.id="xt-video";
    video.controls=true;
    video.playsInline=true;
    video.setAttribute("webkit-playsinline","");
    video.preload="metadata";
    video.setAttribute("controlslist","nodownload nofullscreen noremoteplayback");
    const fullscreenButton=frame.querySelector(".xcat-player-fullscreen");
    if(fullscreenButton)frame.replaceChildren(video,fullscreenButton);
    else frame.replaceChildren(video);
    return video;
  }

  async function playChannel(channel) {
    if (!channel) return;
    const video = ensureVideoElement();
    if(!video){
      status("No se encontró el área de video de ZenPlay.", "error");
      return;
    }
    state.current = channel;
    state.selectedQuality = "auto";
    $("xt-now-title").textContent = channel.name;
    $("xt-now-subtitle").textContent = channel.group + " · Lista: " + state.sourceName;
    renderChannels();
    status("Preparando " + channel.name + "…", "loading");
    const kind = kindOf(channel.url);
    if (kind === "hls" && !state.shaka && !state.mpegts) {
      releaseHlsForSwitch(true);
    } else {
      await releasePlayers(true);
    }
    video.onloadedmetadata=()=>{notifyTracks();applyPlaybackPreferences(channel);};
    video.onloadeddata=()=>{
      if(video.videoWidth>0&&video.videoHeight>0)status("Imagen lista · "+channel.name,"success");
      else if(video.readyState>=2)status("La fuente está entregando audio, pero no informó una pista de imagen.","error");
      notifyTracks();
    };
    video.onaddtrack=()=>{notifyTracks();applyPlaybackPreferences(channel);};
    video.onplaying=()=>{
      if(video.parentElement)video.parentElement.classList.add("is-playing");
      if(video.videoWidth>0&&video.videoHeight>0)status("Reproduciendo · "+channel.name,"success");
      else if(video.readyState>=2)status("La fuente comenzó a reproducir, pero no está entregando imagen.","error");
      else status("Reproduciendo · "+channel.name,"success");
    };
    video.onwaiting=()=>{if(state.current)status("Esperando datos de "+channel.name+"…","loading");};
    video.onerror=()=>{if(state.current)status("El navegador no pudo decodificar esta señal. Probá otra fuente o canal.","error");};
    try {
      if (kind === "hls") {
        // En Android/Chrome usamos Hls.js; ante un fallo del proxy probamos
        // la URL original del canal antes de descartar la señal.
        let Hls = window.Hls || null;
        if (!Hls) {
          try {
            Hls = await loadScript([
              "https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js",
              "https://unpkg.com/hls.js@1.7.4/dist/hls.min.js"
            ], "Hls");
          } catch {}
        }

        if (Hls && typeof Hls.isSupported === "function" && Hls.isSupported()) {
          const profile = channel.bufferProfile || "balanced";
          const candidates = [{ url: channel.url, label: "proxy de MediaChafa" }];
          const directUrl = safeUrl(channel.fallbackUrl);
          if (directUrl && directUrl !== channel.url) candidates.push({ url: directUrl, label: "fuente directa" });
          let lastError = null;
          for (let index = 0; index < candidates.length; index++) {
            try {
              await attachHlsSource(Hls, video, channel, candidates[index].url, profile);
              if (index > 0) status("La señal abrió desde la fuente directa.", "success");
              lastError = null;
              break;
            } catch (error) {
              lastError = error;
              if (state.current !== channel) return;
              if (index < candidates.length - 1) {
                try { video.pause(); video.removeAttribute("src"); video.load(); } catch {}
                status("Falló el proxy (" + (error.message || "error de red") + "). Probando la fuente original…", "loading");
              }
            }
          }
          if (lastError) throw lastError;
          if (!state.hls) throw new Error("No se pudo conectar el motor HLS al reproductor.");
        } else if (video.canPlayType("application/vnd.apple.mpegurl")) {
          // En Safari preferimos la URL original: el reproductor nativo maneja HLS.
          video.src = safeUrl(channel.fallbackUrl) || channel.url;
        } else {
          throw new Error("Este navegador no ofrece soporte HLS compatible. Probá abrir ZenPlay en Safari o Chrome actualizado.");
        }
      } else if (kind === "mpegts" || kind === "flv") {
        const Mpegts = await loadScript([
          "https://cdn.jsdelivr.net/npm/mpegts.js@1.8.2/dist/mpegts.min.js",
          "https://unpkg.com/mpegts.js@1.8.2/dist/mpegts.min.js"
        ], "mpegts");
        if (!Mpegts || !Mpegts.isSupported || !Mpegts.isSupported()) {
          if (video.canPlayType(kind === "flv" ? "video/x-flv" : "video/mp2t")) {
            video.src = channel.url;
          } else {
            throw new Error("Este navegador no admite MPEG-TS. Probá una fuente HLS (.m3u8) del mismo canal.");
          }
        } else {
          state.mpegts = Mpegts.createPlayer({
            type: kind === "flv" ? "flv" : "mpegts",
            isLive: true,
            url: channel.url
          }, {
            enableWorker: false,
            enableStashBuffer: true,
            stashInitialSize: 384,
            liveBufferLatencyChasing: true,
            autoCleanupSourceBuffer: true,
            autoCleanupMaxBackwardDuration: 60,
            autoCleanupMinBackwardDuration: 30
          });
          state.mpegts.on(Mpegts.Events.ERROR, (type, detail) => {
            if (state.current === channel) {
              status("La señal MPEG-TS falló (" + String(detail || type || "error") + "). El servidor puede bloquear el video web.", "error");
            }
          });
          state.mpegts.attachMediaElement(video);
          state.mpegts.load();
        }
      } else if (kind === "dash") {
        const shaka = await loadScript("https://cdn.jsdelivr.net/npm/shaka-player@5.3.7/dist/shaka-player.compiled.js", "shaka");
        if (!shaka || !shaka.Player) throw new Error("No se pudo iniciar Shaka Player.");
        state.shaka = new shaka.Player();
        await state.shaka.attach(video);
        const profile=channel.bufferProfile||"balanced";
        const light=state.lowResource||profile==="light";
        const stable=profile==="compatibility";
        state.shaka.configure({ streaming: {
          bufferingGoal: light ? 12 : stable ? 50 : 30,
          rebufferingGoal: light ? 2 : stable ? 5 : 2,
          retryParameters: { maxAttempts: stable ? 4 : 2, baseDelay: 500, maxDelay: 2500 }
        }});
        state.shaka.addEventListener("error", () => status("Shaka Player no pudo reproducir esta fuente DASH.", "error"));
        state.shaka.addEventListener("trackschanged", notifyTracks);
        state.shaka.addEventListener("texttrackschanged", notifyTracks);
        await state.shaka.load(channel.url);
        applyPlaybackPreferences(channel);
      } else {
        video.src = channel.url;
      }
      if (kind === "file" || (kind === "hls" && !state.hls) || ((kind === "mpegts" || kind === "flv") && !state.mpegts)) video.load();
      if(channel.minimumDurationSeconds){
        const duration=await waitForVerifiedVideo(video,channel.minimumDurationSeconds,20000);
        status("Video completo verificado · "+Math.round(duration/60)+" min. Iniciando reproducción…","info");
      }
      notifyTracks();
      try {
        await video.play();
        status("Reproduciendo · " + channel.name, "success");
      } catch (error) {
        const errorName = error && error.name ? error.name : "Error";
        const detail = error && error.message ? " · " + error.message : "";
        if (errorName === "NotAllowedError") {
          status("El navegador bloqueó el inicio automático. Tocá ▶ en el video para habilitar la señal con sonido.", "error");
        } else {
          status("El navegador rechazó esta fuente (" + errorName + "). Probando el respaldo disponible… " + detail, "error");
          throw error;
        }
      }
    } catch (error) {
      if (state.current !== channel) return;
      await releasePlayers(true);
      state.current = null;
      status(error && error.message ? error.message : "No se pudo iniciar este canal.", "error");
      throw error;
    }
  }
  function setLowResource(enabled) {
    state.lowResource = Boolean(enabled);
    $("xupertv-root").classList.toggle("is-low-resource", state.lowResource);
    const button = $("xt-low-resource");
    button.setAttribute("aria-pressed", String(state.lowResource));
    button.textContent = state.lowResource ? "Modo ligero: activado" : "Modo ligero: desactivado";
    $("xt-mode-label").textContent = state.lowResource ? "Modo ligero" : "Modo normal";
    status(state.lowResource
      ? "Modo ligero: menos efectos, sin logotipos y buffers de reproducción reducidos."
      : "Modo normal activado.", "info");
    if (state.current) void playChannel(state.current).catch(() => {});
    renderChannels();
  }
  function loadPlaylist(text, name, baseUrl) {
    const channels = parseM3U(text, baseUrl);
    if (!channels.length) {
      status("No encontramos canales válidos. La lista debe contener direcciones HTTP o HTTPS.", "error");
      return;
    }
    void releasePlayers(true);
    state.channels = channels; state.current = null; state.favorites.clear(); state.category = "all"; state.query = "";
    state.sourceName = name || "lista M3U";
    $("xt-search").value = "";
    $("xt-source-name").textContent = state.sourceName;
    $("xt-total-channels").textContent = String(channels.length);
    $("xt-now-title").textContent = "Elegí un canal";
    $("xt-now-subtitle").textContent = "Tu lista está cargada en esta sesión.";
    $("xt-video").poster = "";
    $("xt-video").removeAttribute("src"); $("xt-video").load();
    renderCategories(); renderChannels();
    status("Lista cargada: " + channels.length + " canales. Elegí uno para reproducir.", "success");
  }
  function init() {
    const root = $("xupertv-root");
    if (!root) return;
    root.innerHTML = [
      '<div class="xt-hero"><div><div class="xt-kicker">MEDIA CHAFA · REPRODUCTOR WEB</div><h2 id="xt-title">ZenPlay</h2><p>Televisión en vivo desde tus propias listas y fuentes autorizadas.</p></div><div class="xt-hero-mark" aria-hidden="true">XT</div></div>',
      '<div class="xt-toolbar"><button class="xt-button xt-button-primary" id="xt-show-url" type="button">＋ Agregar lista M3U</button><label class="xt-button xt-file-button" for="xt-file">↑ Importar archivo</label><input class="xt-hidden-input" id="xt-file" type="file" accept=".m3u,.m3u8,.txt,audio/x-mpegurl,application/vnd.apple.mpegurl,text/plain"><button class="xt-button" id="xt-low-resource" type="button" aria-pressed="false">Modo ligero: desactivado</button><button class="xt-button xt-button-muted" id="xt-stop" type="button">Detener</button></div>',
      '<form class="xt-url-form xt-hidden" id="xt-url-form"><label for="xt-url">Dirección de tu lista M3U/M3U8</label><div class="xt-url-row"><input id="xt-url" type="url" inputmode="url" autocomplete="off" placeholder="https://tu-proveedor/lista.m3u"><button class="xt-button xt-button-primary" id="xt-connect" type="submit">Cargar lista</button></div><small>La dirección se usa solo en esta pestaña; no se guarda en MediaChafa ni se envía a nuestros servidores. El proveedor debe permitir acceso desde el navegador (CORS).</small></form>',
      '<div class="xt-status" id="xt-status" role="status" aria-live="polite">Cargá una lista M3U o M3U8 para empezar.</div>',
      '<div class="xt-layout"><aside class="xt-channels"><div class="xt-list-head"><div><strong>Canales</strong><small id="xt-channel-count">0 canales</small></div><span class="xt-source-badge" id="xt-total-channels">0</span></div><input class="xt-search" id="xt-search" type="search" placeholder="Buscar canal o categoría…" autocomplete="off"><select class="xt-category" id="xt-category" aria-label="Filtrar por categoría"><option value="all">Todas las categorías</option></select><div class="xt-channel-list" id="xt-channel-list"><div class="xt-empty"><span>▣</span><strong>Tu lista está vacía</strong><small>Importá un archivo M3U o pegá la dirección de una lista que tengas autorizada.</small></div></div></aside>',
      '<section class="xt-player-column" aria-label="Reproductor de televisión"><div class="xt-player-frame"><video id="xt-video" controls playsinline preload="none" controlslist="nodownload noplaybackrate"></video><div class="xt-player-overlay" id="xt-player-overlay"><span>XT</span><strong>Listo para reproducir</strong><small>Seleccioná un canal de tu lista.</small></div></div>',
      '<div class="xt-now-playing"><div><span class="xt-now-kicker">REPRODUCIENDO</span><h3 id="xt-now-title">Elegí un canal</h3><p id="xt-now-subtitle">Todavía no hay ninguna fuente cargada.</p></div><span class="xt-live-pill"><i></i> EN VIVO</span></div>',
      '<div class="xt-info-grid"><div><span>Lista activa</span><strong id="xt-source-name">Ninguna</strong></div><div><span>Compatibilidad</span><strong>HLS · DASH · MP4</strong></div><div><span>Preferencias</span><strong id="xt-mode-label">Modo normal</strong></div></div>',
      '<div class="xt-notes"><strong>Sobre esta versión web</strong><p>Es una adaptación para navegador: no ejecuta Electron, FFmpeg, DLNA ni procesos locales de Windows. Algunas fuentes pueden fallar por CORS, códecs o restricciones del proveedor. No incluye canales ni listas preinstaladas.</p></div>',
      '<div class="xt-credit">Adaptación web para MediaChafa · Proyecto original: <a href="https://github.com/Jeremy200045/ZenPlay-webOS-Desktop" target="_blank" rel="noopener noreferrer">ZenPlay / Super TV PC Edition</a> · <a href="/app-source/xupertv/LICENSE-MIT.txt" target="_blank" rel="noopener noreferrer">Licencia MIT</a></div></section></div>'
    ].join("");

    $("xt-show-url").addEventListener("click", () => {
      $("xt-url-form").classList.toggle("xt-hidden");
      if (!$("xt-url-form").classList.contains("xt-hidden")) $("xt-url").focus();
    });
    $("xt-url-form").addEventListener("submit", async (event) => {
      event.preventDefault();
      const url = safeUrl($("xt-url").value.trim());
      if (!url) return status("Pegá una dirección HTTP o HTTPS válida.", "error");
      const button = $("xt-connect");
      button.disabled = true; button.textContent = "Cargando…";
      status("Descargando la lista desde el proveedor…", "loading");
      try {
        const response = await fetch(url, { method: "GET", mode: "cors", credentials: "omit", cache: "no-store" });
        if (!response.ok) throw new Error("El servidor respondió con estado " + response.status + ".");
        const text = await response.text();
        if (text.length > 8 * 1024 * 1024) throw new Error("La lista supera el límite de 8 MB.");
        loadPlaylist(text, new URL(url).hostname, url);
        $("xt-url-form").classList.add("xt-hidden");
      } catch (error) {
        status((error && error.message ? error.message : "No se pudo cargar la lista.") + " Si el navegador informa CORS, importá el archivo M3U descargado en tu dispositivo.", "error");
      } finally { button.disabled = false; button.textContent = "Cargar lista"; }
    });
    $("xt-file").addEventListener("change", async (event) => {
      const file = event.target.files && event.target.files[0]; event.target.value = "";
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) return status("El archivo de lista supera el límite de 8 MB.", "error");
      try { loadPlaylist(await file.text(), file.name, null); }
      catch { status("No se pudo leer el archivo seleccionado.", "error"); }
    });
    $("xt-search").addEventListener("input", (event) => { state.query = event.target.value; renderChannels(); });
    $("xt-category").addEventListener("change", (event) => { state.category = event.target.value; renderChannels(); });
    $("xt-channel-list").addEventListener("click", (event) => {
      const favorite = event.target.closest("[data-xt-favorite]");
      if (favorite) {
        const id = Number(favorite.dataset.xtFavorite);
        if (state.favorites.has(id)) state.favorites.delete(id); else state.favorites.add(id);
        renderChannels(); return;
      }
      const play = event.target.closest("[data-xt-play]");
      if (play) {
        const channel = state.channels.find((item) => item.id === Number(play.dataset.xtPlay));
        if (channel) void playChannel(channel);
      }
    });
    $("xt-low-resource").addEventListener("click", () => setLowResource(!state.lowResource));
    $("xt-stop").addEventListener("click", async () => {
      await releasePlayers(true); state.current = null;
      $("xt-now-title").textContent = "Reproducción detenida";
      $("xt-now-subtitle").textContent = "Elegí otro canal cuando quieras.";
      renderChannels(); status("Reproducción detenida.", "info");
    });
    $("xt-video").addEventListener("error", () => {
      if (state.current) status("El navegador no pudo reproducir esta fuente. Puede usar un códec no compatible o bloquear la reproducción web.", "error");
    });
    $("xt-video").addEventListener("playing", () => {
      $("xt-video").parentElement.classList.add("is-playing");
      if (state.current) status("Reproduciendo · " + state.current.name, "success");
    });
    $("xt-video").addEventListener("waiting", () => { if (state.current) status("Esperando datos del canal…", "loading"); });
    window.mediaChafaTV = {
      setActive(active) {
        const next = Boolean(active);
        const entering = next && !state.active;
        state.active = next;
        if (entering) showXuperIntro();
        if (!next) {
          dismissXuperIntro();
          const video = $("xt-video");
          if (video && !video.paused) video.pause();
        }
      },
      stop() { return releasePlayers(true); },
      playUrl(url, name, group, options) {
        const safe = safeUrl(url);
        if (!safe) return Promise.reject(new Error("La dirección del contenido no es válida."));
        options=options||{};
        const minimumDurationSeconds=Number(options.minimumDurationSeconds)||0;
        return playChannel({
          id:"external-"+Date.now(),name:name||"Contenido",group:group||"Catálogo",url:safe,
          fallbackUrl: safeUrl(options.fallbackUrl || ""),
          minimumDurationSeconds,
          preferredAudio:options.preferredAudio||"auto",
          preferredSubtitles:options.preferredSubtitles||"auto",
          bufferProfile:options.bufferProfile||"balanced"
        });
      },
      parsePlaylist(text, baseUrl) { return parseM3U(text, baseUrl); },
      loadPlaylist,
      getChannels() { return state.channels.slice(); },
      getTracks,
      selectAudioTrack,
      selectSubtitleTrack,
      selectQuality,
      onTracksChanged(handler) { state.trackHandler = typeof handler === "function" ? handler : null; notifyTracks(); }
    };
    // HLS.js se descarga mientras se arma ZenPlay, no al tocar un canal.
    // Esto evita perder la activación del usuario durante la carga del reproductor.
    void loadScript([
      "https://cdn.jsdelivr.net/npm/hls.js@1.7.4/dist/hls.min.js",
      "https://unpkg.com/hls.js@1.7.4/dist/hls.min.js"
    ], "Hls").catch(() => {});
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init, { once: true });
  else init();
})();