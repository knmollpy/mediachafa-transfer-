(() => {
  "use strict";
  const root = document.getElementById("xupertv-root");
  if (!root) return;
  const rootHomeMarker = document.createComment("xupertv-root-home");
  if (root.parentNode) root.parentNode.insertBefore(rootHomeMarker, root);
  const $ = (id) => document.getElementById(id);
  const CINEMETA = "https://v3-cinemeta.strem.io";
  // Señales directas de respaldo. El catálogo principal de TV se alimenta desde M3U.
  const ARGENTINA_CHANNELS = [
    {id:"canal10cordoba",title:"Canal 10 Córdoba",group:"Aire · Córdoba · Señal oficial",channelId:"UCUzonpa3XKurQVycdMY70XQ",poster:"https://www.google.com/s2/favicons?domain=cba24.com.ar&sz=128",code:"10",sourceLabel:"YouTube oficial"},
    {id:"canal26",title:"Canal 26",group:"Noticias · HLS",url:"https://stream-gtlc.telecentro.net.ar/hls/canal26hls/main.m3u8",poster:"https://www.google.com/s2/favicons?domain=canal26.com&sz=128",code:"26",sourceLabel:"HLS"},
    {id:"deportv",title:"DeporTV",group:"Deportes · HLS",url:"https://5fb24b460df87.streamlock.net/live-cont.ar/deportv/playlist.m3u8",sourceLabel:"HLS",poster:"https://www.google.com/s2/favicons?domain=deportv.gob.ar&sz=128",code:"DT"},
    {id:"unlp",title:"TV Universidad · UNLP",group:"La Plata · Universidad",url:"https://stratus.stream.cespi.unlp.edu.ar/hls/tvunlp.m3u8",sourceLabel:"HLS",poster:"https://www.google.com/s2/favicons?domain=unlp.edu.ar&sz=128",code:"UNLP"}
  ];
  const FREE_CATALOG = [
    {
      id:"free-filmix-black-dragon",type:"movie",category:"movie",title:"Quién Mató a Bruce Lee (1975)",
      year:"1975",runtime:"1 h 29 min",genres:["Acción","Artes marciales","Drama"],
      synopsis:"Tras la muerte de Bruce Lee, bandas rivales buscan un misterioso manual de combate. Película completa publicada por el canal oficial de FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"KcaQ1jCZ-O0"
    },
    {
      id:"free-filmix-bernadette",type:"movie",category:"movie",title:"Bernadette: El Milagro de Lourdes (1990)",
      year:"1990",runtime:"1 h 53 min",genres:["Drama","Biografía","Historia"],
      synopsis:"Drama biográfico sobre una joven de Lourdes y su vocación religiosa. Película completa en español publicada por el canal oficial de FILMIX.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"7pQHo80lzC8"
    },
    {
      id:"free-filmix-shooting",type:"movie",category:"movie",title:"El Tiroteo (1966)",
      year:"1966",runtime:"1 h 20 min",genres:["Western","Drama","Suspenso"],
      synopsis:"Una misteriosa mujer guía a dos vaqueros a través del desierto en un western psicológico de culto. Película completa publicada por FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"N6SWZEApPdE"
    },
    {
      id:"free-drstone-ep1",type:"series",category:"anime",title:"Dr. STONE · Episodio 1",
      year:"2019",runtime:"21 min",genres:["Anime","Ciencia ficción","Aventura"],
      synopsis:"Primer episodio completo de Dr. STONE, publicado por el canal oficial de Crunchyroll en español.",
      language:"Doblaje en español",sourceName:"Crunchyroll en Español",freeVideoId:"mYSS78eKIEE"
    },
    {
      id:"free-digimon-2020-ep1",type:"series",category:"anime",title:"Digimon Adventure (2020) · Episodio 1",
      year:"2020",runtime:"Episodio completo",genres:["Anime","Aventura","Familia"],
      synopsis:"Episodio completo oficial de Toei Animation. El video indica subtítulos en español; la disponibilidad puede variar según el país.",
      language:"Subtítulos en español",sourceName:"Toei Animation",freeVideoId:"m113fYKxJk0"
    },
    {
      id:"free-lostcanvas-ep1",type:"series",category:"anime",title:"Saint Seiya: The Lost Canvas · Episodio 1",
      year:"2020",runtime:"26 min",genres:["Anime","Acción","Fantasía"],
      synopsis:"La Guerra Santa entre Athena y Hades comienza en este episodio completo publicado por TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"4pIw2LQkpdI"
    },
    {
      id:"free-rayearth-ep1",type:"series",category:"anime",title:"Las Guerreras Mágicas · Episodio 1",
      year:"1994",runtime:"23 min",genres:["Anime","Aventura","Fantasía"],
      synopsis:"Lucy, Marina y Anaís llegan a Céfiro y descubren que deben convertirse en Guerreras Mágicas. Episodio completo en el canal oficial de TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"VVmD_L-FMkc"
    },
    {
      id:"free-filmix-nightmare",type:"movie",category:"movie",title:"Pesadilla Americana (1983)",
      year:"1983",runtime:"1 h 16 min",genres:["Terror","Suspenso","Crimen"],
      synopsis:"Un hombre investiga la desaparición de su hermana y sigue una pista que lo conduce a un mundo de chantaje y crimen. Película completa publicada por el canal oficial de FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"arC8oJX_lxI"
    },
    {
      id:"free-rayearth-ep2",type:"series",category:"anime",title:"Las Guerreras Mágicas · Episodio 2",
      year:"1994",runtime:"23 min",genres:["Anime","Aventura","Fantasía"],
      synopsis:"Las chicas llegan al Bosque del Silencio y conocen a Presea. Episodio completo publicado por TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"IqP_pACsl94"
    },
    {
      id:"free-sonicx-ep1",type:"series",category:"anime",title:"Sonic X · Episodio 1",
      year:"2003",runtime:"21 min",genres:["Anime","Aventura","Ciencia ficción"],
      synopsis:"Una explosión en el laboratorio de Eggman transporta a Sonic y sus amigos al mundo de los humanos. Episodio completo de TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"-NvY3rF6dGI"
    },
    {
      id:"free-kenichi-ep1",type:"series",category:"anime",title:"KenIchi · Episodio 1",
      year:"2006",runtime:"24 min",genres:["Anime","Acción","Comedia"],
      synopsis:"Kenichi conoce a Miu y a los maestros de Ryozanpaku, dando comienzo a su entrenamiento. Episodio completo de TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"YC0ZguDO6gg"
    },
    {
      id:"free-filmix-final-exam",type:"movie",category:"movie",title:"Examen Final (1981)",
      year:"1981",runtime:"1 h 29 min",genres:["Terror","Suspenso"],
      synopsis:"Un grupo de estudiantes queda atrapado en una situación mortal durante un examen. Película completa en español publicada por el canal oficial FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"wMq6i7FGpbc"
    },
    {
      id:"free-filmix-cthulhu",type:"movie",category:"movie",title:"La Mansión de los Cthulhu (1992)",
      year:"1992",runtime:"1 h 31 min",genres:["Terror","Fantasía","Suspenso"],
      synopsis:"Película completa de terror en español, publicada por el canal oficial FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"dlfNV8XxhQM"
    },
    {
      id:"free-fff-hearse",type:"movie",category:"movie",title:"Pasaje para un Coche Fúnebre",
      year:"1980",runtime:"Película completa",genres:["Terror","Suspenso"],
      synopsis:"Película completa en español publicada por FFF | Películas con indicación de distribución bajo licencia.",
      language:"Español",sourceName:"FFF | Películas (bajo licencia)",freeVideoId:"NDfcv5rlH0s"
    },
    {
      id:"free-todopelis-justice",type:"movie",category:"movie",title:"Misión de Justicia",
      year:"1992",runtime:"Película completa",genres:["Acción","Artes marciales","Crimen"],
      synopsis:"Película completa de acción en español. El canal indica que sus películas se publican bajo licencia de sus titulares y distribuidores.",
      language:"Español",sourceName:"Todo Pelis (licenciado)",freeVideoId:"l68LzvDezGA"
    },
    {
      id:"free-tms-red-baron",type:"series",category:"anime",title:"El Barón Rojo · Episodio 1",
      year:"1994",runtime:"21 min",genres:["Anime","Acción","Ciencia ficción"],
      synopsis:"Episodio de la serie de mechas publicado en el canal oficial TMS Anime Latino.",
      language:"Doblaje en español",sourceName:"TMS Anime Latino",freeVideoId:"CwTmQjaDfCQ"
    },
    {
      id:"free-tms-catseye",type:"series",category:"anime",title:"Ojos de Gato · Episodio 1",
      year:"1983",runtime:"24 min",genres:["Anime","Misterio","Acción"],
      synopsis:"Las hermanas Kisugi llevan una doble vida mientras intentan recuperar obras de arte. Episodio publicado por TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"wEmJdYzPv9M"
    },
    {
      id:"free-tms-sonicx-ep2",type:"series",category:"anime",title:"Sonic X · Episodio 2",
      year:"2003",runtime:"21 min",genres:["Anime","Aventura","Ciencia ficción"],
      synopsis:"Continúa la aventura de Sonic en el mundo humano. Episodio completo publicado por TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"lrt5wk34UGg"
    },
    {
      id:"free-rplay-vengar-punos",type:"movie",category:"movie",title:"Vengar Puños Errantes",
      runtime:"1 h 37 min",genres:["Acción","Artes marciales"],
      synopsis:"Película completa de Jackie Chan en español latino publicada por RPLAY, canal del grupo V Channels.",
      language:"Español latino",sourceName:"RPLAY (V Channels)",freeVideoId:"8i977gTZVI0"
    },
    {
      id:"free-rplay-reventar-tapadera",type:"movie",category:"movie",title:"Reventar la Tapadera",
      runtime:"1 h 44 min",genres:["Acción","Crimen","Suspenso"],
      synopsis:"Película completa de acción con Jet Li, doblada al español latino y publicada por RPLAY.",
      language:"Español latino",sourceName:"RPLAY (V Channels)",freeVideoId:"pZU278lgFng"
    },
    {
      id:"free-tms-rayearth-ep3",type:"series",category:"anime",title:"Las Guerreras Mágicas · Episodio 3",
      year:"1994",runtime:"23 min",genres:["Anime","Aventura","Fantasía"],
      synopsis:"Las guerreras atraviesan el Bosque del Silencio y conocen a un misterioso espadachín. Episodio oficial de TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"o2Xd9pin9oo"
    },
    {
      id:"free-tms-catseye-ep2",type:"series",category:"anime",title:"Ojos de Gato · Episodio 2",
      year:"1983",runtime:"24 min",genres:["Anime","Misterio","Acción"],
      synopsis:"Nami y Hitomi investigan una pintura en un museo. Episodio oficial de TMS Anime Latino.",
      language:"Español latino",sourceName:"TMS Anime Latino",freeVideoId:"Hv8I7MPLCw4"
    },
  ].map(item=>Object.assign(item,{id:String(item.id),poster:"https://i.ytimg.com/vi/"+item.freeVideoId+"/hqdefault.jpg",backdrop:"https://i.ytimg.com/vi/"+item.freeVideoId+"/hqdefault.jpg",rating:"",director:[],cast:[],source:"Canal oficial"}));
  const hasPlayableSource = item => Boolean(item && (item.providerData || item.freeVideoId));
  function validateUserEmbedUrl(value, server) {
    const safe = safeHttp(value);
    if (!safe) throw new Error("Ingresá una URL HTTP o HTTPS válida.");
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();
    const isMp4Upload = host === "mp4upload.com" || host.endsWith(".mp4upload.com");
    const isUpnShare = host === "upnshare.com" || host.endsWith(".upnshare.com");
    if (server === "MP4Upload") {
      if (!isMp4Upload || !/(^|\/)embed(?:-|\/)/i.test(parsed.pathname)) {
        throw new Error("Para MP4Upload pegá la URL oficial del reproductor embed (embed-…).");
      }
    } else if (server === "UPnShare") {
      if (!isUpnShare) throw new Error("La URL debe pertenecer a upnshare.com.");
    } else {
      throw new Error("Seleccioná MP4Upload o UPnShare.");
    }
    return safe;
  }
  function readUserMedia() {
    try {
      const saved = JSON.parse(localStorage.getItem("mediachafa-xupertv-user-media") || "[]");
      if (!Array.isArray(saved)) return [];
      return saved.filter(item => {
        if (!item || !item.id || !item.title || !item.server || !item.language) return false;
        try { validateUserEmbedUrl(item.url, item.server); return true; }
        catch { return false; }
      }).slice(0, 100);
    } catch { return []; }
  }
  function saveUserMedia() {
    try { localStorage.setItem("mediachafa-xupertv-user-media", JSON.stringify(state.userMedia)); }
    catch { setStatus("No se pudo guardar la biblioteca local. Revisá el almacenamiento del navegador."); }
  }
  const state = {
    screen:"live", movies:[], series:[], searchMovies:[], searchSeries:[],
    providerMovies:[], providerSeries:[], providerLive:[], m3uMovies:[], m3uSeries:[], m3uLive:[],
    favorites:new Set(readFavorites()), query:"", genre:"all", detail:null, detailBusy:false,
    detailError:"", seriesInfo:null, season:"", xtream:null, sourceLabel:"",
    catalogReady:false, catalogBusy:false, catalogError:"", playerVisible:false,
    livePlaying:null, searchTimer:null, iptvPlaylist:"argentina", iptvLoading:false, playbackImmersive:false, immersiveHistoryGuard:false,
    cloudStreamItems:[],cloudStreamQuery:"",cloudStreamPage:1,cloudStreamTab:"latest",
    cloudStreamBusy:false,cloudStreamReady:false,cloudStreamError:"",cloudStreamSource:"all",
    cloudStreamProviders:[],cloudStreamProvidersReady:false,
    userMedia:readUserMedia(),
    detailPrefs:{audio:"auto",subtitles:"auto",buffer:"balanced"},
    active:false,defaultChannelStarted:false,playerKind:"",playerTitle:"",playerGroup:"",playerIsLive:false,
    youtubeIframe:null,youtubeReady:false,youtubeMessagesBound:false,youtubeTimer:null,playerControlsTimer:null,
    playerPaused:true,playerDuration:0,playerCurrentTime:0,playerVolume:85,playerMuted:false,
    youtubeShouldAutoplay:true,playbackHistoryActive:false
  };

  function readFavorites() {
    try { const v=JSON.parse(localStorage.getItem("mediachafa-xupertv-favorites")||"[]"); return Array.isArray(v)?v:[]; }
    catch { return []; }
  }
  function saveFavorites() {
    try { localStorage.setItem("mediachafa-xupertv-favorites",JSON.stringify(Array.from(state.favorites))); } catch {}
  }
  function esc(value) {
    return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function safeHttp(value) {
    try { const u=new URL(String(value||"")); return u.protocol==="http:"||u.protocol==="https:"?u.href:""; } catch { return ""; }
  }
  function norm(value) {
    return String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
  }
  function itemKey(item) { return String(item.type||"movie")+":"+String(item.id||norm(item.title)); }
  function fromMeta(meta,type) {
    if(!meta||!meta.id||!meta.name)return null;
    return {id:String(meta.id),type:type||meta.type||"movie",title:String(meta.name),poster:safeHttp(meta.poster),
      backdrop:safeHttp(meta.background||meta.landscape||meta.poster),synopsis:String(meta.description||""),
      year:String(meta.releaseInfo||meta.year||""),rating:String(meta.imdbRating||""),
      genres:Array.isArray(meta.genres)?meta.genres:[],runtime:String(meta.runtime||""),
      director:Array.isArray(meta.director)?meta.director:(meta.director?[String(meta.director)]:[]),
      cast:Array.isArray(meta.cast)?meta.cast:[],imdbId:String(meta.id),source:"Cinemeta",providerData:null};
  }
  function fromXtream(item,type) {
    if(!item)return null;
    const id=String(type==="series"?(item.series_id||item.id):(item.stream_id||item.id||""));
    const title=String(item.name||item.title||"").trim();
    if(!id||!title)return null;
    return {id:"xt:"+type+":"+id,type,title,poster:safeHttp(item.cover||item.stream_icon||item.cover_big||item.movie_image),
      backdrop:safeHttp(Array.isArray(item.backdrop_path)?item.backdrop_path[0]:item.backdrop_path),
      synopsis:String(item.plot||item.description||""),year:String(item.year||item.releaseDate||""),
      rating:String(item.rating||""),genres:String(item.genre||item.category_name||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean),
      runtime:String(item.duration||""),director:item.director?[String(item.director)]:[],
      cast:String(item.cast||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean),
      source:"Tu servidor",providerData:Object.assign({},item,{providerType:type,providerId:id})};
  }
  function fromM3u(channel,type) {
    return {id:"m3u:"+type+":"+String(channel.id),type,title:String(channel.name||"Contenido"),
      poster:safeHttp(channel.logo),backdrop:"",synopsis:"",year:"",rating:"",
      genres:[String(channel.group||"Lista M3U")],runtime:"",director:[],cast:[],
      source:"Lista M3U",providerData:{url:safeHttp(channel.url),sourceName:state.sourceLabel}};
  }
  function mergeItems(type,metadata) {
    const provider=type==="series"?state.providerSeries.concat(state.m3uSeries):state.providerMovies.concat(state.m3uMovies);
    const metas=metadata|| (type==="series"?state.series:state.movies);
    const byName=new Map(metas.map(item=>[norm(item.title),item]));
    const used=new Set();
    const out=provider.map(item=>{
      const match=byName.get(norm(item.title));
      used.add(norm(item.title));
      return match?Object.assign({},match,item,{
        poster:item.poster||match.poster,backdrop:item.backdrop||match.backdrop,
        synopsis:item.synopsis||match.synopsis,year:item.year||match.year,
        rating:item.rating||match.rating,genres:item.genres&&item.genres.length?item.genres:match.genres,
        director:item.director&&item.director.length?item.director:match.director,
        cast:item.cast&&item.cast.length?item.cast:match.cast,imdbId:match.imdbId,metadataOnly:false
      }):Object.assign({},item,{metadataOnly:false});
    });
    return out; // No mostrar fichas sin una fuente real de reproducción.
  }
  function fetchJson(url,options) {
    return fetch(url,Object.assign({method:"GET",mode:"cors",credentials:"omit",cache:"no-store"},options||{}))
      .then(response=>{if(!response.ok)throw new Error("El catálogo respondió HTTP "+response.status+".");return response.json();});
  }
  async function loadCinemeta(type,search) {
    let url=CINEMETA+"/catalog/"+type+"/top";
    if(search)url+="/search="+encodeURIComponent(search);
    const data=await fetchJson(url+".json");
    return (Array.isArray(data.metas)?data.metas:[]).map(meta=>fromMeta(meta,type)).filter(Boolean);
  }
  async function loadCatalogs(force) {
    if(state.catalogBusy||(state.catalogReady&&!force))return;
    state.catalogBusy=true;state.catalogError="";setStatus("Actualizando catálogo…");
    try {
      const data=await Promise.all([loadCinemeta("movie"),loadCinemeta("series")]);
      state.movies=data[0];state.series=data[1];state.catalogReady=true;state.catalogError="";
      renderContentOnly();setStatus("Catálogo actualizado.");
    } catch(error) {
      state.catalogError=error&&error.message?error.message:"No se pudo cargar el catálogo.";
      renderContentOnly();setStatus(state.catalogError+" Revisá tu conexión.");
    } finally {state.catalogBusy=false;}
  }
  function setStatus(message) {
    const value=message||"";
    const node=$("xcat-status-top");if(node)node.textContent=value;
    const toast=$("xcat-system-toast");
    if(toast){
      toast.textContent=value;
      toast.classList.toggle("is-visible",Boolean(value));
      if(window.__knmollpyXuperToastTimer)clearTimeout(window.__knmollpyXuperToastTimer);
      if(value)window.__knmollpyXuperToastTimer=setTimeout(()=>{
        const current=$("xcat-system-toast");
        if(current)current.classList.remove("is-visible");
      },3800);
    }
  }
  function setScreen(screen) {
    if(state.playerVisible)stopCurrentPlayback();
    state.screen=screen;state.detail=null;state.genre="all";render();
    if(screen==="cloudstream"){
      if(!state.cloudStreamReady)void loadCloudStreamPage(true);
      void loadCloudStreamProviders();
    }
  }
  function favButton(item) {
    const active=state.favorites.has(itemKey(item));
    return '<button class="xcat-fav'+(active?" active":"")+'" type="button" data-favorite="'+esc(itemKey(item))+'" aria-label="'+(active?"Quitar de Mi lista":"Agregar a Mi lista")+'">'+(active?"♥":"＋")+'</button>';
  }
  function posterCard(item) {
    const poster=item.poster?'<img src="'+esc(item.poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<div class="xcat-poster-fallback">▶</div>';
    return '<article class="xcat-card"><button class="xcat-card-open" type="button" data-open-item="'+esc(itemKey(item))+'"><span class="xcat-poster">'+poster+
      (hasPlayableSource(item)?'<i class="xcat-source-dot" title="'+esc(item.freeVideoId?"Reproducción gratuita integrada":"Disponible en tu fuente")+'"></i>':'')+'</span><span class="xcat-card-title">'+esc(item.title)+'</span>'+
      '<span class="xcat-card-meta">'+esc([item.year,item.language].filter(Boolean).join(" · "))+(item.rating?" · ★ "+esc(item.rating):"")+'</span></button>'+favButton(item)+'</article>';
  }
  function cardRow(title,items,view) {
    if(!items.length)return "";
    return '<section class="xcat-row-section"><div class="xcat-row-head"><div><h3>'+esc(title)+'</h3><small>'+items.length+' títulos</small></div>'+
      '<button type="button" class="xcat-link-button" data-go-screen="'+esc(view)+'">Ver todo →</button></div><div class="xcat-horizontal">'+
      items.slice(0,18).map(posterCard).join("")+'</div></section>';
  }
  function renderHero() {
    const item=mergeItems("movie")[0]||FREE_CATALOG[0]||mergeItems("series")[0];
    if(!item)return '<section class="xcat-hero xcat-hero-empty"><div><span class="xcat-kicker">TU CINE EN MEDIA CHAFA</span><h2>Películas y series</h2><p>Explorá el catálogo y conectá tu fuente para reproducir tus títulos.</p><button class="xcat-primary" type="button" data-open-source>Conectar mi servidor</button></div></section>';
    const bg=item.backdrop||item.poster;
    return '<section class="xcat-hero">'+(bg?'<img class="xcat-hero-image" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-hero-scrim"></div><div class="xcat-hero-content"><span class="xcat-kicker">'+(item.freeVideoId?"GRATIS · REPRODUCCIÓN INTEGRADA":"DISPONIBLE EN TU FUENTE")+'</span><h2>'+esc(item.title)+'</h2>'+
      '<div class="xcat-hero-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,2).join(" · "))+'</span>':"")+'</div><p>'+esc((item.synopsis||"Consultá la ficha para conocer más detalles.").slice(0,190))+'</p>'+
      '<div class="xcat-hero-actions"><button class="xcat-primary" type="button" data-open-item="'+esc(itemKey(item))+'">Ver información</button>'+favButton(item)+'</div></div></section>';
  }
  function emptyOrLoading() {
    if(state.catalogBusy)return '<div class="xcat-loading"><span class="xcat-spinner"></span><strong>Preparando tu catálogo</strong><small>Buscando portadas, películas y series.</small></div>';
    if(state.catalogError)return '<div class="xcat-empty"><strong>No pudimos obtener el catálogo.</strong><p>'+esc(state.catalogError)+'</p><button class="xcat-secondary" type="button" data-reload>Reintentar</button></div>';
    return "";
  }
  function getItems(screen) {
    const sourceItems=mergeItems("movie").concat(mergeItems("series"));
    let items;
    if(screen==="movies")items=mergeItems("movie").concat(FREE_CATALOG.filter(x=>x.type==="movie"));
    else if(screen==="series")items=mergeItems("series").concat(FREE_CATALOG.filter(x=>x.type==="series"));
    else if(screen==="anime")items=sourceItems.filter(x=>(x.genres||[]).some(g=>/animation|animacion/i.test(g))||/anime/i.test(x.title)).concat(FREE_CATALOG.filter(x=>x.category==="anime"));
    else if(screen==="kids")items=sourceItems.filter(x=>(x.genres||[]).some(g=>/family|animation|familia|infantil/i.test(g))).concat(FREE_CATALOG.filter(x=>x.category==="kids"));
    else if(screen==="free")items=FREE_CATALOG.slice();
    else if(screen==="mylist")items=sourceItems.concat(FREE_CATALOG).filter(x=>state.favorites.has(itemKey(x)));
    else if(screen==="search")items=mergeItems("movie",state.searchMovies).concat(mergeItems("series",state.searchSeries),FREE_CATALOG);
    else items=[];
    const query=norm(state.query);
    return items.filter(item=>{
      const favOk=screen!=="mylist"||state.favorites.has(itemKey(item));
      const searchOk=!query||norm(item.title).includes(query)||norm(item.synopsis).includes(query);
      const genreOk=state.genre==="all"||(item.genres||[]).some(g=>norm(g)===norm(state.genre));
      return hasPlayableSource(item)&&favOk&&searchOk&&genreOk;
    });
  }
  function renderGrid(items) {
    if(!items.length)return '<div class="xcat-empty"><strong>'+ (state.screen==="mylist"?"Tu lista está vacía":"No encontramos títulos")+'</strong><p>'+
      (state.screen==="mylist"?"Guardá películas o series con el botón + para verlas acá.":"Probá otra búsqueda o conectá una fuente con tu catálogo.")+'</p></div>';
    return '<div class="xcat-grid">'+items.slice(0,240).map(posterCard).join("")+'</div>';
  }
  function renderLive() { return ""; }
  function renderContent() {
    if(state.screen==="cloudstream")return renderCloudStreamPage();
    if(state.screen==="home"){
      const movies=mergeItems("movie"),series=mergeItems("series");
      const freeMovies=FREE_CATALOG.filter(x=>x.type==="movie"),freeAnime=FREE_CATALOG.filter(x=>x.category==="anime");
      return renderHero()+cardRow("Películas gratis en español",freeMovies,"free")+cardRow("Anime gratis y legal",freeAnime,"free")+
        cardRow("Películas de tu fuente",movies,"movies")+cardRow("Series de tu fuente",series,"series")+
        cardRow("Mi lista",movies.concat(series,FREE_CATALOG).filter(x=>state.favorites.has(itemKey(x))),"mylist")+
        (!movies.length&&!series.length&&!freeMovies.length&&!freeAnime.length?emptyOrLoading():"");
    }
    if(state.screen==="live")return renderLive();
    const items=getItems(state.screen);
    const title={movies:"Películas",series:"Series",anime:"Anime",kids:"Infantil",free:"Gratis para ver",mylist:"Mi lista",search:"Resultados"}[state.screen]||"Catálogo";
    return '<div class="xcat-page-head"><div><span class="xcat-kicker">EXPLORAR</span><h2>'+title+'</h2><p>'+items.length+' títulos disponibles</p></div>'+
      '<select class="xcat-select" id="xcat-genre"><option value="all">Todos los géneros</option>'+
      ["Acción","Aventura","Animación","Comedia","Crimen","Documental","Drama","Familia","Fantasía","Historia","Terror","Misterio","Romance","Ciencia ficción","Suspenso"].map(g=>'<option value="'+esc(g)+'"'+(norm(g)===norm(state.genre)?" selected":"")+'>'+esc(g)+'</option>').join("")+
      '</select></div>'+renderGrid(items);
  }
  const CLOUDSTREAM_OFFICIAL_REPO="https://github.com/recloudstream/extensions";
  const CLOUDSTREAM_PLUGIN_INDEX="https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json";
  const IPTV_PLAYLISTS = {
    argentina: { label:"Argentina", url:"https://iptv-org.github.io/iptv/countries/ar.m3u" },
    laplata: { label:"La Plata", url:"https://iptv-org.github.io/iptv/cities/arlpg.m3u" },
    buenosaires: { label:"Buenos Aires", url:"https://iptv-org.github.io/iptv/subdivisions/ar-b.m3u" },
    spanish: { label:"En español", url:"https://iptv-org.github.io/iptv/languages/spa.m3u" },
    latam: { label:"Latinoamérica", url:"https://iptv-org.github.io/iptv/regions/latam.m3u" },
    news: { label:"Noticias", url:"https://iptv-org.github.io/iptv/categories/news.m3u" },
    sports: { label:"Deportes", url:"https://iptv-org.github.io/iptv/categories/sports.m3u" },
    kids: { label:"Infantiles", url:"https://iptv-org.github.io/iptv/categories/kids.m3u" },
    entertainment: { label:"Entretenimiento", url:"https://iptv-org.github.io/iptv/categories/entertainment.m3u" },
    movies: { label:"Películas", url:"https://iptv-org.github.io/iptv/categories/movies.m3u" }
  };

  function cloudCatalogItems() {
    const pflix=state.cloudStreamItems.map(item=>Object.assign({},item,{
      id:"pelisflix:"+String(item.slug||item.id),type:"movie",category:"movie",
      pelisflixSlug:String(item.slug||item.id),source:"PeliculasFlix",sourceName:"PeliculasFlix",
      genres:Array.isArray(item.genres)?item.genres:[],director:[],cast:[],
      synopsis:String(item.synopsis||""),year:String(item.year||"")
    }));
    return pflix.concat(FREE_CATALOG);
  }
  function findCloudCatalogItem(key) {
    return cloudCatalogItems().find(item=>itemKey(item)===String(key))||null;
  }
  function cloudPluginName(plugin) {
    const names={DailymotionProvider:"Dailymotion",InvidiousProvider:"Invidious",TwitchProvider:"Twitch",YoutubeProvider:"YouTube"};
    return names[plugin&&plugin.internalName]||String(plugin&&plugin.name||plugin&&plugin.internalName||"Fuente");
  }
  async function loadCloudStreamProviders(force) {
    if(state.cloudStreamProvidersReady&&!force)return;
    try {
      const data=await fetchJson(CLOUDSTREAM_PLUGIN_INDEX);
      state.cloudStreamProviders=(Array.isArray(data)?data:[])
        .filter(plugin=>plugin&&plugin.internalName&&plugin.internalName!=="InternetArchiveProvider"&&Number(plugin.status||0)===1);
      if(!state.cloudStreamProviders.length)throw new Error("No hay proveedores activos en el manifiesto.");
      state.cloudStreamProvidersReady=true;
    } catch(error) {
      state.cloudStreamProviders=[
        {internalName:"DailymotionProvider",name:"Dailymotion",description:"Proveedor de videos Dailymotion",status:1},
        {internalName:"InvidiousProvider",name:"Invidious",description:"Instancias alternativas de YouTube",status:1},
        {internalName:"TwitchProvider",name:"Twitch",description:"Transmisiones y canales de Twitch",status:1}
      ];
      state.cloudStreamProvidersReady=true;
    }
    if(state.screen==="cloudstream")renderContentOnly();
  }
  function cloudCatalogCard(item) {
    const key=esc(itemKey(item));
    const poster=safeHttp(item.poster);
    const image=poster
      ? '<img src="'+esc(poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">'
      : '<span class="xcs-poster-fallback">▶</span>';
    const source=item.pelisflixSlug?"PELISFLIX":String(item.sourceName||"CANAL OFICIAL");
    const meta=[item.year,item.runtime,item.language].filter(Boolean).slice(0,2).join(" · ");
    const action=item.freeVideoId
      ? '<button class="xcs-media-play" type="button" data-cloud-play="'+key+'" aria-label="Reproducir '+esc(item.title)+'">▶</button>'
      : '<button class="xcs-media-play" type="button" data-cloud-open="'+key+'" aria-label="Abrir '+esc(item.title)+'">›</button>';
    return '<article class="xcs-media-card"><button class="xcs-media-open" type="button" data-cloud-open="'+key+'">'+
      '<span class="xcs-media-poster">'+image+'<span class="xcs-media-preview">Ver ficha</span></span>'+
      '<span class="xcs-media-copy"><small>'+esc(source)+'</small><strong>'+esc(item.title)+'</strong><span>'+esc(meta||"Película · Español")+'</span></span></button>'+action+'</article>';
  }
  function cloudPluginCard(plugin) {
    const name=cloudPluginName(plugin);
    const description=String(plugin.description||"Extensión publicada en el repositorio oficial de CloudStream.");
    return '<article class="xcs-provider-card"><span class="xcs-provider-mark">'+esc(name.slice(0,2).toUpperCase())+'</span>'+
      '<div><strong>'+esc(name)+'</strong><small>'+esc(description)+'</small></div><span class="xcs-provider-state">CloudStream Android</span></article>';
  }
  function renderUserMediaSection() {
    const cards = state.userMedia.length
      ? '<div class="xcs-user-grid">' + state.userMedia.map(item =>
          '<article class="xcs-user-card"><div class="xcs-user-card-copy"><strong>' + esc(item.title) +
          '</strong><small>' + esc(item.server) + ' · ' + esc(item.language) +
          '</small></div><div class="xcs-user-card-actions"><button type="button" class="xcat-primary" data-user-media-play="' +
          esc(item.id) + '">▶ Reproducir</button><button type="button" class="xcat-secondary" data-user-media-remove="' +
          esc(item.id) + '" aria-label="Eliminar ' + esc(item.title) + '">×</button></div></article>'
        ).join("") + '</div>'
      : '<div class="xcs-user-empty">Todavía no agregaste enlaces. Podés guardar reproductores de archivos propios o contenidos que tengas permiso para mostrar.</div>';
    return '<section class="xcs-user-media"><div class="xcs-section-head"><div><h3>Mis servidores</h3>' +
      '<small>Enlaces personales de MP4Upload y UPnShare · ' + state.userMedia.length + '/100</small></div></div>' +
      '<form id="xcat-user-media-form" class="xcs-user-form">' +
      '<div class="xcs-user-form-row"><label>Título<input id="xcat-user-media-title" name="title" maxlength="100" required placeholder="Nombre del video"></label>' +
      '<label>Servidor<select id="xcat-user-media-server" name="server"><option value="MP4Upload">MP4Upload</option><option value="UPnShare">UPnShare</option></select></label>' +
      '<label>Audio / idioma<select id="xcat-user-media-language" name="language"><option value="Español doblado">Español doblado</option><option value="Español subtitulado">Español subtitulado</option><option value="Otro / sin especificar">Otro / sin especificar</option></select></label></div>' +
      '<label class="xcs-user-url-label">URL del reproductor embed<input id="xcat-user-media-url" name="url" type="url" required inputmode="url" placeholder="https://www.mp4upload.com/embed-…html"></label>' +
      '<div class="xcs-user-form-footer"><small>Se abre el reproductor original del proveedor, con sus controles y avisos. Usá solo videos tuyos o autorizados; no se extrae ni se descarga el archivo.</small>' +
      '<button class="xcat-primary" type="submit">＋ Guardar enlace</button></div>' +
      '<p id="xcat-user-media-error" class="xcs-user-error" role="status" aria-live="polite"></p></form>' +
      cards + '</section>';
  }
  function addUserMedia(form) {
    const data = new FormData(form);
    const title = String(data.get("title") || "").trim().slice(0, 100);
    const server = String(data.get("server") || "");
    const language = String(data.get("language") || "");
    const rawUrl = String(data.get("url") || "").trim();
    const errorNode = $("xcat-user-media-error");
    try {
      if (!title) throw new Error("Escribí un título.");
      if (state.userMedia.length >= 100) throw new Error("La biblioteca admite hasta 100 enlaces.");
      const url = validateUserEmbedUrl(rawUrl, server);
      if (state.userMedia.some(item => item.url === url)) throw new Error("Ese enlace ya está guardado.");
      state.userMedia.unshift({
        id: "user-" + Date.now() + "-" + state.userMedia.length,
        title, server, language, url
      });
      saveUserMedia();
      form.reset();
      renderContentOnly();
      setStatus("Enlace guardado en tu biblioteca local.");
    } catch (error) {
      if (errorNode) errorNode.textContent = error.message || "No se pudo guardar el enlace.";
    }
  }
  async function playUserMedia(item) {
    if(!item)return;
    let url;
    try{url=validateUserEmbedUrl(item.url,item.server);}
    catch(error){setStatus(error.message||"El enlace ya no es válido.");return;}
    disposeYouTubePlayer();
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();
    state.livePlaying={id:item.id,title:item.title,group:item.server+" · "+item.language};
    state.playerTitle=item.title;state.playerGroup=item.server+" · "+item.language;
    state.playerIsLive=false;state.sourceLabel=item.server;state.playerKind="external-embed";
    state.detail=null;state.detailBusy=false;state.playerVisible=true;beginPlaybackHistory();
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    renderPlayerOnly();
    const slot=$("xcat-external-player-slot");
    if(!slot){setStatus("No se pudo abrir el reproductor.");return;}
    const iframe=document.createElement("iframe");
    iframe.title=item.title+" · "+item.server;iframe.src=url;
    iframe.allow="autoplay; fullscreen; picture-in-picture; encrypted-media";
    iframe.allowFullscreen=true;iframe.referrerPolicy="strict-origin-when-cross-origin";
    iframe.loading="eager";iframe.className="xcat-official-embed";
    slot.replaceWith(iframe);
    const subtitle=$("xt-now-subtitle");if(subtitle)subtitle.textContent=item.server+" · "+item.language;
    setStatus("Reproducción integrada en el área de video de Xuper TV.");
  }
  function renderCloudStreamPage() {
    const all=cloudCatalogItems();
    const query=norm(state.cloudStreamQuery);
    const sourceOk=item=>state.cloudStreamSource==="all"||
      (state.cloudStreamSource==="pelisflix"?Boolean(item.pelisflixSlug):Boolean(item.freeVideoId));
    const filtered=all.filter(item=>sourceOk(item)&&(!query||
      norm(item.title).includes(query)||norm(item.synopsis).includes(query)));
    const filters=[["all","Todo"],["pelisflix","PeliculasFlix"],["official","Videos oficiales"]];
    const chips=filters.map(([id,label])=>'<button type="button" class="xcs-filter'+(state.cloudStreamSource===id?" active":"")+'" data-xcs-source="'+id+'">'+label+'</button>').join("");
    const tabs=[["latest","Novedades"],["popular","Populares"],...[
      ["accion","Acción"],["aventura","Aventura"],["comedia","Comedia"],["drama","Drama"],
      ["terror","Terror"],["ciencia-ficcion","Ciencia ficción"],["animacion","Animación"],["romance","Romance"]
    ].map(([id,label])=>["genre:"+id,label])];
    const tabHtml=tabs.map(([id,label])=>'<button type="button" class="xcs-tab'+(state.cloudStreamTab===id?" active":"")+'" data-cloud-tab="'+id+'">'+label+'</button>').join("");
    const cards=filtered.length
      ? '<div class="xcs-media-grid">'+filtered.map(cloudCatalogCard).join("")+'</div>'
      : '<div class="xcat-empty"><strong>No encontramos títulos.</strong><p>Probá con otro nombre o cambiá de fuente.</p></div>';
    const busy=state.cloudStreamBusy?'<div class="xcs-loading"><span class="xcat-spinner"></span><strong>Actualizando PeliculasFlix…</strong></div>':"";
    const error=state.cloudStreamError?'<div class="xcs-warning">'+esc(state.cloudStreamError)+' <button class="xcat-secondary" type="button" data-cloud-retry>Reintentar</button></div>':"";
    const providers=state.cloudStreamProviders.length
      ? state.cloudStreamProviders.map(cloudPluginCard).join("")
      : '<div class="xcs-provider-card"><div><strong>Consultando proveedores oficiales…</strong></div></div>';
    const more=state.cloudStreamPage>1||state.cloudStreamHasMore
      ? '<div class="xcs-pagination"><button class="xcat-secondary" type="button" data-cloud-page="prev" '+(state.cloudStreamPage<=1?"disabled":"")+'>'+"← Anterior"+'</button>'+
        '<span>Página '+state.cloudStreamPage+'</span><button class="xcat-secondary" type="button" data-cloud-page="next" '+(!state.cloudStreamHasMore?"disabled":"")+'>'+"Siguiente →"+'</button></div>'
      : "";
    return '<section class="xcs-page xcs-unified"><header class="xcs-heading"><div><span class="xcat-kicker">EXPLORAR · CATÁLOGO</span><h2>CloudStream</h2>'+
      '<p>Películas, anime y videos compatibles en una misma biblioteca.</p></div><a href="'+CLOUDSTREAM_OFFICIAL_REPO+'" target="_blank" rel="noopener noreferrer">Repositorio oficial ↗</a></header>'+
      renderUserMediaSection()+
      '<div class="xcs-note"><strong>Cómo está integrado:</strong> CloudStream es un reproductor Android extensible, no un catálogo único. Esta pantalla reúne el catálogo web de PeliculasFlix y videos publicados por canales oficiales. Las extensiones oficiales se muestran abajo, pero sus plugins Android no se ejecutan directamente dentro de esta página. Cada película sólo muestra reproducir cuando se obtiene un enlace directo compatible; los servidores que dependen de Kino Resolver quedan limitados a la app nativa.</div>'+
      '<form class="xcs-search" id="xcat-cloudstream-search-form"><input id="xcat-cloudstream-query" type="search" value="'+esc(state.cloudStreamQuery)+'" placeholder="Buscar películas y anime…">'+
      '<button class="xcat-primary" type="submit">Buscar</button></form>'+
      '<div class="xcs-filter-row">'+chips+'</div><div class="xcs-tabs">'+tabHtml+'</div>'+
      '<div class="xcs-results-meta">'+filtered.length+' títulos visibles · '+state.cloudStreamItems.length+' resultados de PeliculasFlix'+
      (state.cloudStreamBusy?" · sincronizando…":"")+'</div>'+busy+error+cards+more+
      '<section class="xcs-provider-section"><div class="xcs-section-head"><div><h3>Extensiones oficiales de CloudStream · Android</h3><small>Proveedores activos del manifiesto oficial.</small></div></div>'+
      '<div class="xcs-provider-grid">'+providers+'</div>'+
      '<p class="xcs-legal-foot">El manifiesto oficial publica metadatos de extensiones, no los videos en sí. PeliculasFlix muestra fichas y prueba sólo los enlaces que el reproductor web admite. Los servidores que necesitan el motor nativo de Kino Resolver no se anuncian como compatibles con esta página.</p></section></section>';
  }
  async function loadCloudStreamPage(resetPage) {
    if(state.cloudStreamBusy)return;
    if(resetPage)state.cloudStreamPage=1;
    state.cloudStreamBusy=true;state.cloudStreamError="";
    if(state.screen==="cloudstream")renderContentOnly();
    try {
      const url=new URL("/api/xupertv/peliculasflix",location.origin);
      url.searchParams.set("action",state.cloudStreamQuery?"search":"list");
      if(state.cloudStreamQuery)url.searchParams.set("q",state.cloudStreamQuery);
      else url.searchParams.set("tab",state.cloudStreamTab);
      url.searchParams.set("page",String(state.cloudStreamPage));
      const data=await fetchJson(url.href);
      state.cloudStreamItems=Array.isArray(data.items)?data.items:[];
      state.cloudStreamHasMore=Boolean(data.hasMore);
      state.cloudStreamReady=true;
    } catch(error) {
      state.cloudStreamError=error&&error.message?error.message:"No se pudo consultar el catálogo de PeliculasFlix.";
    } finally {
      state.cloudStreamBusy=false;
      if(state.screen==="cloudstream")renderContentOnly();
    }
    void loadCloudStreamProviders();
  }
  async function openPeliculasFlixDetail(item) {
    state.detail=Object.assign({},item,{type:"movie",peliculasFlixBusy:true,servers:[]});
    state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";
    renderDetail();
    try {
      const url=new URL("/api/xupertv/peliculasflix",location.origin);
      url.searchParams.set("action","detail");
      url.searchParams.set("slug",item.pelisflixSlug);
      const data=await fetchJson(url.href);
      if(data&&data.slug)state.detail=Object.assign({},item,data,{type:"movie",peliculasFlixBusy:false});
      else throw new Error("No se encontró la ficha de esta película.");
      state.detailBusy=false;renderDetail();
    } catch(error) {
      state.detailBusy=false;state.detailError=error&&error.message?error.message:"No se pudo abrir la ficha de PeliculasFlix.";
      renderDetail();
    }
  }
  async function playPeliculasFlix(item) {
    try {
      setStatus("Buscando un enlace directo compatible de PeliculasFlix…");
      const url=new URL("/api/xupertv/peliculasflix",location.origin);
      url.searchParams.set("action","resolve");
      url.searchParams.set("slug",item.pelisflixSlug);
      const result=await fetchJson(url.href);
      if(result.unavailable) {
        state.detailError=result.message||"Este título necesita Kino Resolver y no se puede reproducir directamente en la web.";
        renderDetail();setStatus(state.detailError);return;
      }
      if(!result.url)throw new Error("PeliculasFlix no devolvió un enlace directo.");
      state.sourceLabel="PeliculasFlix";state.livePlaying=null;
      await startPlayback(result.url,result.title||item.title,"PeliculasFlix · "+(result.server||"Servidor compatible"));
    } catch(error) {
      setStatus(error&&error.message?error.message:"No se pudo reproducir este título desde PeliculasFlix.");
    }
  }
  function argentinaChannels() {
    const extra=state.providerLive.concat(state.m3uLive).map((item,index)=>Object.assign({
      id:"external-tv-"+index,code:"TV",sourceType:"external"
    },item));
    return ARGENTINA_CHANNELS.concat(extra).slice(0,800);
  }
  function renderArgentinaChannels() {
    const items=argentinaChannels();
    const rows=items.map(item=>{
      const id=esc(item.id);
      const mark=item.poster
        ? '<img src="'+esc(item.poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<span class="xcat-channel-mark">'+esc(item.code||String(item.title||"TV").slice(0,3).toUpperCase())+'</span>';
      return '<button type="button" class="xcat-channel-item'+(state.livePlaying&&state.livePlaying.id===item.id?" active":"")+'" data-tv-channel="'+id+'">'+
        mark+'<span class="xcat-channel-copy"><strong>'+esc(item.title)+'</strong><small>'+esc(item.group||"En vivo")+'</small></span><span class="xcat-channel-play">▶</span></button>';
    }).join("");
    const playlists=Object.entries(IPTV_PLAYLISTS).map(([key,playlist])=>
      '<button type="button" data-load-argentina="'+key+'" class="'+(state.iptvPlaylist===key?"active":"")+'" '+(state.iptvLoading?"disabled":"")+'>'+esc(playlist.label)+'</button>'
    ).join("");
    return '<aside class="xcat-channel-rail"><header class="xcat-channel-head"><div><span class="xcat-kicker">EN VIVO · IPTV</span><h2>Televisión en vivo</h2><small>'+items.length+' canales cargados</small></div>'+
      '<span class="xcat-live-dot"></span></header><div class="xcat-channel-tools">'+playlists+'</div>'+
      '<div class="xcat-channel-list">'+rows+'</div><div class="xcat-channel-foot">'+
      (state.iptvLoading?"Cargando lista IPTV…":"Fuente activa: "+esc((IPTV_PLAYLISTS[state.iptvPlaylist]||IPTV_PLAYLISTS.argentina).label))+
      ' · Podés cambiar de lista cuando quieras.</div></aside>';
  }
  function refreshArgentinaChannelRail() {
    const current=root.querySelector(".xcat-channel-rail");
    if(current)current.outerHTML=renderArgentinaChannels();
    root.querySelectorAll("[data-go-screen]").forEach(button=>button.classList.toggle("active",button.dataset.goScreen===state.screen));
  }
  async function loadArgentinaPlaylist(kind) {
    const playlist=IPTV_PLAYLISTS[kind]||IPTV_PLAYLISTS.argentina;
    state.iptvPlaylist=kind in IPTV_PLAYLISTS?kind:"argentina";
    state.iptvLoading=true;
    renderContentOnly();refreshArgentinaChannelRail();
    setStatus("Cargando lista IPTV: "+playlist.label+"…");
    try {
      const response=await fetch(playlist.url,{mode:"cors",credentials:"omit",cache:"no-store"});
      if(!response.ok)throw new Error("La lista respondió HTTP "+response.status+".");
      const text=await response.text();
      if(text.length>12*1024*1024)throw new Error("La lista IPTV supera el límite de 12 MB.");
      if(!/^\s*#EXTM3U/i.test(text))throw new Error("El servidor no devolvió una lista M3U válida.");
      importM3U(text,"IPTV · "+playlist.label,playlist.url);
      // Las listas de categorías (Noticias, Cine, Deportes, etc.) también son canales en vivo.
      const parsedChannels=window.mediaChafaTV&&window.mediaChafaTV.getChannels?window.mediaChafaTV.getChannels():[];
      state.m3uLive=parsedChannels.map(channel=>({
        title:channel.name,poster:safeHttp(channel.logo),group:channel.group||"TV en vivo",
        providerData:{url:channel.url,sourceName:"IPTV · "+playlist.label},sourceType:"m3u"
      }));
      state.m3uMovies=[];
      state.m3uSeries=[];
      state.screen="live";
      renderContentOnly();refreshArgentinaChannelRail();
      setStatus("Lista IPTV cargada: "+playlist.label+". Elegí un canal para reproducir.");
    } catch(error) {
      setStatus((error&&error.message?error.message:"No se pudo cargar la lista IPTV.")+" Podés elegir otra lista o importar una M3U propia.");
    } finally {
      state.iptvLoading=false;
      refreshArgentinaChannelRail();
    }
  }
  function systemStatusMarkup() {
    return '<div class="xcat-system-status" aria-label="Estado del dispositivo">'+
      '<button class="xcat-system-icon" type="button" data-system-action="clock" title="Fecha y hora" aria-label="Fecha y hora">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" opacity=".2"/><path d="M12 6.5v5.8l4 2.3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>'+
      '<button class="xcat-system-icon" type="button" data-system-action="profile" title="Cuenta knmollpy" aria-label="Cuenta knmollpy">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="7.5" r="4" fill="currentColor"/><path d="M4.2 20c.4-4.1 3.5-6.4 7.8-6.4s7.4 2.3 7.8 6.4" fill="currentColor"/></svg></button>'+
      '<button class="xcat-system-icon" type="button" data-system-action="notifications" title="Notificaciones" aria-label="Notificaciones">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" fill="currentColor" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2"/></svg></button>'+
      '<span class="xcat-system-divider" aria-hidden="true"></span>'+
      '<div class="xcat-network-state" id="xcat-network-state" title="Estado de conexión">'+
        '<span class="xcat-wifi-bars" id="xcat-wifi-bars" data-level="0" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'+
        '<span class="xcat-network-copy"><strong id="xcat-network-label">Comprobando</strong><small id="xcat-network-detail">Estado de red</small></span></div>'+
      '<time class="xcat-system-clock" id="xcat-system-clock" aria-label="Hora local">--:--</time>'+
      '<button class="xcat-system-icon xcat-accessibility" type="button" data-system-action="accessibility" aria-pressed="false" title="Accesibilidad" aria-label="Activar modo de accesibilidad">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2.2" fill="currentColor"/><path d="M4 8.5h16M12 8.5v5.1m0 0-4.2 6.1m4.2-6.1 4.2 6.1M7.5 8.5l-1.7 5m10.7-5 1.7 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
      '<button class="xcat-system-icon xcat-system-exit" type="button" data-system-action="exit" title="Volver a MediaChafa" aria-label="Volver a MediaChafa">‹</button></div>';
  }
  function updateSystemStatus() {
    const clock=$("xcat-system-clock");
    if(clock) {
      const now=new Date();
      clock.textContent=new Intl.DateTimeFormat("es-AR",{hour:"2-digit",minute:"2-digit",hour12:false}).format(now);
      clock.dateTime=now.toISOString();
    }
    const nav=window.navigator||navigator;
    const connection=nav.connection||nav.mozConnection||nav.webkitConnection||null;
    const online=nav.onLine!==false;
    const type=String(connection&&connection.type||"").toLowerCase();
    const effective=String(connection&&connection.effectiveType||"").toLowerCase();
    const level=!online?0:!effective?2:(effective==="slow-2g"||effective==="2g"?1:effective==="3g"?2:effective==="4g"?4:2);
    const bars=$("xcat-wifi-bars");if(bars)bars.dataset.level=String(level);
    const label=$("xcat-network-label");
    if(label)label.textContent=!online?"Sin conexión":type==="wifi"?"Wi-Fi":type==="cellular"?"Datos móviles":"Conectado";
    const detail=$("xcat-network-detail");
    if(detail) {
      const downlink=Number(connection&&connection.downlink||0),rtt=Number(connection&&connection.rtt||0);
      const quality=effective?"Calidad "+effective.toUpperCase():"";
      const rate=downlink>0?downlink.toFixed(1)+" Mb/s aprox.":rtt>0?"RTT "+Math.round(rtt)+" ms":"";
      detail.textContent=!online?"Sin acceso a la red":[quality,rate].filter(Boolean).join(" · ")||"Red disponible";
    }
    const state=$("xcat-network-state");
    if(state){state.setAttribute("aria-label",!online?"Sin conexión":(type==="wifi"?"Wi-Fi conectado":"Conexión disponible")+(connection&&connection.downlink?" · "+connection.downlink+" Mb/s":""));state.title=type==="wifi"?"Wi-Fi conectado. La intensidad exacta no está disponible en el navegador.":"El navegador informa el estado y la velocidad estimada, no la potencia física de la señal."; }
  }
  function startSystemStatus() {
    updateSystemStatus();
    if(window.__knmollpyXuperStatusTimer)clearInterval(window.__knmollpyXuperStatusTimer);
    window.__knmollpyXuperStatusTimer=setInterval(updateSystemStatus,1000);
    window.addEventListener("online",updateSystemStatus);
    window.addEventListener("offline",updateSystemStatus);
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    if(connection&&connection.addEventListener)connection.addEventListener("change",updateSystemStatus);
  }

  function formatPlayerTime(value) {
    const seconds=Math.max(0,Math.floor(Number(value)||0));
    const hours=Math.floor(seconds/3600),minutes=Math.floor((seconds%3600)/60),rest=seconds%60;
    return hours?hours+":"+String(minutes).padStart(2,"0")+":"+String(rest).padStart(2,"0"):minutes+":"+String(rest).padStart(2,"0");
  }
  function showPlayerControls() {
    const frame=$("xcat-player-frame");if(!frame)return;
    frame.classList.add("xcat-controls-visible");
    if(state.playerControlsTimer)clearTimeout(state.playerControlsTimer);
    if(!state.playerPaused)state.playerControlsTimer=setTimeout(()=>{
      const current=$("xcat-player-frame");if(current)current.classList.remove("xcat-controls-visible");
    },5200);
  }
  function syncPlayerControls() {
    const frame=$("xcat-player-frame");if(!frame)return;
    const video=$("xt-video");
    let current=state.playerCurrentTime,duration=state.playerDuration,paused=state.playerPaused,volume=state.playerVolume,muted=state.playerMuted;
    if(!state.youtubeIframe&&video) {
      current=Number(video.currentTime)||0;duration=Number.isFinite(video.duration)?video.duration:0;
      paused=video.paused;volume=Math.round((Number(video.volume)||0)*100);muted=video.muted;
      state.playerCurrentTime=current;state.playerDuration=duration;state.playerPaused=paused;state.playerVolume=volume;state.playerMuted=muted;
    }
    const live=Boolean(state.livePlaying&&state.livePlaying.channelId);
    const toggle=$("xcat-player-toggle");if(toggle){toggle.textContent=paused?"▶":"Ⅱ";toggle.setAttribute("aria-label",paused?"Reproducir":"Pausar");}
    const currentLabel=$("xcat-player-current");if(currentLabel)currentLabel.textContent=formatPlayerTime(current);
    const durationLabel=$("xcat-player-duration");if(durationLabel)durationLabel.textContent=live?"EN VIVO":duration>0?formatPlayerTime(duration):"--:--";
    const seek=$("xcat-player-seek");
    if(seek){seek.disabled=live||!(duration>0);seek.value=duration>0?String(Math.min(1000,Math.max(0,Math.round(current/duration*1000)))):"0";}
    const mute=$("xcat-player-mute");if(mute){mute.textContent=muted||volume===0?"🔇":"🔊";mute.setAttribute("aria-label",muted?"Activar sonido":"Silenciar");}
    const volumeInput=$("xcat-player-volume");if(volumeInput)volumeInput.value=String(muted?0:volume);
  }
  function sendYouTubeCommand(func,args) {
    const iframe=state.youtubeIframe;
    if(!iframe||!iframe.contentWindow)return;
    try{iframe.contentWindow.postMessage(JSON.stringify({event:"command",func,args:Array.isArray(args)?args:[]}),"https://www.youtube.com");}catch(_error){}
  }
  function bindYouTubeMessages() {
    if(state.youtubeMessagesBound)return;
    state.youtubeMessagesBound=true;
    window.addEventListener("message",event=>{
      const iframe=state.youtubeIframe;
      if(!iframe||event.source!==iframe.contentWindow)return;
      if(event.origin!=="https://www.youtube.com"&&event.origin!=="https://www.youtube-nocookie.com")return;
      let data=event.data;
      if(typeof data==="string"){try{data=JSON.parse(data);}catch(_error){return;}}
      if(!data||typeof data!=="object")return;
      if(data.event==="onReady") {
        state.youtubeReady=true;
        sendYouTubeCommand("setVolume",[state.playerMuted?0:state.playerVolume]);
        if(state.playerMuted)sendYouTubeCommand("mute",[]);
        if(state.youtubeShouldAutoplay)sendYouTubeCommand("playVideo",[]);
        showPlayerControls();syncPlayerControls();
      } else if(data.event==="onStateChange") {
        const playerState=Number(data.info);
        if(Number.isFinite(playerState))state.playerPaused=playerState!==1&&playerState!==3;
        if(playerState===1)setStatus("Reproduciendo · "+(state.livePlaying&&state.livePlaying.title||"Contenido"));
        if(playerState===0)setStatus("La reproducción terminó.");
        syncPlayerControls();
      } else if(data.event==="infoDelivery") {
        const info=data.info||{};
        if(Number.isFinite(Number(info.currentTime)))state.playerCurrentTime=Number(info.currentTime);
        if(Number.isFinite(Number(info.duration)))state.playerDuration=Number(info.duration);
        if(Number.isFinite(Number(info.volume)))state.playerVolume=Number(info.volume);
        if(typeof info.muted==="boolean")state.playerMuted=info.muted;
        if(Number.isFinite(Number(info.playerState)))state.playerPaused=Number(info.playerState)!==1&&Number(info.playerState)!==3;
        syncPlayerControls();
      } else if(data.event==="onError") {
        setStatus("YouTube no permite insertar esta señal. Probá otra transmisión o el enlace oficial.");
      }
    },false);
  }
  function attachYouTubeIframe(iframe,autoplay) {
    bindYouTubeMessages();
    state.youtubeIframe=iframe;state.youtubeReady=false;state.youtubeShouldAutoplay=Boolean(autoplay);
    state.playerPaused=true;state.playerCurrentTime=0;state.playerDuration=0;
    iframe.addEventListener("load",()=>{
      if(state.youtubeIframe!==iframe||!iframe.contentWindow)return;
      try{
        iframe.contentWindow.postMessage(JSON.stringify({event:"listening",id:"mediachafa-xuper"}),"https://www.youtube.com");
        ["onReady","onStateChange","onError","onPlaybackQualityChange"].forEach(name=>{
          iframe.contentWindow.postMessage(JSON.stringify({event:"command",func:"addEventListener",args:[name]}),"https://www.youtube.com");
        });
      }catch(_error){}
    },{once:true});
    if(state.youtubeTimer)clearInterval(state.youtubeTimer);
    state.youtubeTimer=setInterval(()=>{
      if(!state.youtubeIframe||!state.youtubeReady)return;
      ["getCurrentTime","getDuration","getVolume","isMuted"].forEach(command=>sendYouTubeCommand(command,[]));
    },1000);
    showPlayerControls();syncPlayerControls();
  }
  function disposeYouTubePlayer() {
    if(state.youtubeTimer)clearInterval(state.youtubeTimer);
    state.youtubeTimer=null;
    if(state.youtubeIframe)sendYouTubeCommand("stopVideo",[]);
    state.youtubeIframe=null;state.youtubeReady=false;state.youtubeShouldAutoplay=false;
    state.playerDuration=0;state.playerCurrentTime=0;state.playerPaused=true;
    if(state.playerControlsTimer)clearTimeout(state.playerControlsTimer);
    state.playerControlsTimer=null;
  }
  function bindPlayerUi() {
    const video=$("xt-video");
    if(video&&!video.dataset.xcatPlayerBound) {
      video.dataset.xcatPlayerBound="1";
      ["play","pause","playing","timeupdate","loadedmetadata","durationchange","volumechange","ended"].forEach(name=>{
        video.addEventListener(name,()=>{syncPlayerControls();if(name==="play"||name==="playing")showPlayerControls();});
      });
    }
    const frame=$("xcat-player-frame");
    if(frame&&!frame.dataset.xcatPlayerBound) {
      frame.dataset.xcatPlayerBound="1";
      frame.addEventListener("mousemove",()=>{if(state.playerVisible)showPlayerControls();});
    }
    syncPlayerControls();
  }
  function togglePlayerPlayback() {
    if(state.youtubeIframe)sendYouTubeCommand(state.playerPaused?"playVideo":"pauseVideo",[]);
    else {
      const video=$("xt-video");if(!video)return;
      if(video.paused)void video.play().catch(()=>setStatus("Tocá reproducir otra vez si el navegador bloqueó el inicio."));
      else video.pause();
    }
    showPlayerControls();syncPlayerControls();
  }
  function togglePlayerMute() {
    if(state.youtubeIframe) {
      state.playerMuted=!state.playerMuted;
      sendYouTubeCommand(state.playerMuted?"mute":"unMute",[]);
    } else {
      const video=$("xt-video");if(!video)return;
      video.muted=!video.muted;state.playerMuted=video.muted;
    }
    showPlayerControls();syncPlayerControls();
  }
  function setPlayerVolume(value) {
    const volume=Math.max(0,Math.min(100,Number(value)||0));state.playerVolume=volume;state.playerMuted=volume===0;
    if(state.youtubeIframe) {
      sendYouTubeCommand("setVolume",[volume]);
      sendYouTubeCommand(volume===0?"mute":"unMute",[]);
    } else {
      const video=$("xt-video");if(video){video.volume=volume/100;video.muted=volume===0;}
    }
    showPlayerControls();syncPlayerControls();
  }
  function seekPlayer(value) {
    const duration=state.youtubeIframe?state.playerDuration:Number(($("xt-video")||{}).duration)||0;
    if(!(duration>0))return;
    const position=Math.max(0,Math.min(1000,Number(value)||0))/1000*duration;
    if(state.youtubeIframe)sendYouTubeCommand("seekTo",[position,true]);
    else {const video=$("xt-video");if(video)video.currentTime=position;}
    state.playerCurrentTime=position;showPlayerControls();syncPlayerControls();
  }
  async function togglePlayerFullscreen() {
    const frame=$("xcat-player-frame");if(!frame)return;
    if(frame.classList.contains("is-player-expanded")){
      frame.classList.remove("is-player-expanded");
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}
      return;
    }
    if(document.fullscreenElement===frame){try{await document.exitFullscreen();}catch(_error){}return;}
    if(frame.requestFullscreen){
      try{
        try{await frame.requestFullscreen({navigationUI:"hide"});}catch(_error){await frame.requestFullscreen();}
        try{if(window.screen&&window.screen.orientation&&window.screen.orientation.lock)await window.screen.orientation.lock("landscape");}catch(_error){}
        return;
      }catch(_error){}
    }
    frame.classList.add("is-player-expanded");
    try{if(window.screen&&window.screen.orientation&&window.screen.orientation.lock)await window.screen.orientation.lock("landscape");}catch(_error){}
    setStatus("Video ampliado. Tocá el botón de ampliar o Atrás para volver a la interfaz.");
  }
  function mountYouTubePlayback(item,channel) {
    const slot=$("xcat-youtube-player-slot");if(!slot)return setStatus("No se pudo crear el reproductor.");
    const iframe=document.createElement("iframe");
    iframe.className="xcat-official-embed";
    iframe.title=item&&item.title||channel&&channel.title||"Señal oficial";
    const embed=channel
      ? new URL("https://www.youtube.com/embed/live_stream")
      : new URL("https://www.youtube.com/embed/"+encodeURIComponent(item.freeVideoId));
    if(channel)embed.searchParams.set("channel",channel.channelId);
    embed.searchParams.set("autoplay","1");embed.searchParams.set("playsinline","1");
    embed.searchParams.set("controls","0");embed.searchParams.set("disablekb","1");
    embed.searchParams.set("rel","0");embed.searchParams.set("fs","0");embed.searchParams.set("hl","es");
    embed.searchParams.set("enablejsapi","1");embed.searchParams.set("origin",location.origin);
    embed.searchParams.set("iv_load_policy","3");embed.searchParams.set("cc_lang_pref","es");
    iframe.src=embed.href;
    iframe.allow="autoplay; encrypted-media; picture-in-picture";
    iframe.allowFullscreen=true;iframe.referrerPolicy="strict-origin-when-cross-origin";iframe.loading="eager";
    slot.replaceWith(iframe);
    attachYouTubeIframe(iframe,true);
  }
  function renderPlayer() {
    const idle=state.playerVisible?"":'<div class="xcat-tv-idle"><div class="xcat-loading-orbit" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><strong>Esperando señal</strong><small>Canal 10 Córdoba · Elegí una señal del catálogo lateral</small></div>';
    const media=state.playerKind==="youtube"
      ? '<div id="xcat-youtube-player-slot" class="xcat-youtube-player-slot"></div>'
      : state.playerKind==="external-embed"
        ? '<div id="xcat-external-player-slot" class="xcat-external-player-slot"></div>'
        : '<video id="xt-video" playsinline webkit-playsinline preload="metadata" controlslist="nodownload noplaybackrate"></video>';
    const controls=state.playerKind==="external-embed"?""
      : '<button type="button" class="xcat-player-tap-surface" data-player-surface aria-label="Mostrar controles de MediaChafa"></button>'+
        '<div class="xcat-custom-controls" id="xcat-player-controls" aria-label="Controles de MediaChafa">'+
          '<button type="button" class="xcat-control-button" data-player-action="toggle" id="xcat-player-toggle" aria-label="Reproducir o pausar">▶</button>'+
          '<span class="xcat-control-time" id="xcat-player-current">00:00</span>'+
          '<input class="xcat-control-seek" id="xcat-player-seek" type="range" min="0" max="1000" value="0" step="1" aria-label="Posición del video" disabled>'+
          '<span class="xcat-control-time" id="xcat-player-duration">EN VIVO</span>'+
          '<button type="button" class="xcat-control-button" data-player-action="mute" id="xcat-player-mute" aria-label="Silenciar">🔊</button>'+
          '<input class="xcat-control-volume" id="xcat-player-volume" type="range" min="0" max="100" value="85" step="1" aria-label="Volumen">'+
          '<button type="button" class="xcat-control-button" data-player-fullscreen aria-label="Pantalla completa" title="Pantalla completa">⛶</button>'+
        '</div>';
    return '<section class="xcat-player'+(state.playerVisible?" is-playing":" is-idle")+'" id="xcat-player">'+
      '<div class="xcat-player-frame'+(state.playerVisible?" xcat-controls-visible":"")+'" id="xcat-player-frame">'+media+idle+controls+'</div>'+
      '<div class="xcat-player-heading"><div><span class="xcat-kicker">'+(state.playerIsLive?"EN VIVO":"XUPER TV")+'</span><strong id="xcat-player-title">'+esc(state.playerTitle||"Canal 10 Córdoba")+'</strong></div>'+
      '<div class="xcat-player-controls"><button class="xcat-icon-button xcat-player-fullscreen" type="button" data-player-fullscreen aria-label="Ampliar video" title="Ampliar video">⛶</button>'+
      '<button class="xcat-icon-button xcat-player-back" type="button" data-close-player '+(state.playerVisible?"":"hidden")+' aria-label="Volver al catálogo" title="Volver al catálogo">‹</button></div></div>'+
      '<div class="xcat-track-controls" id="xcat-track-controls" hidden></div>'+
      '<div class="xcat-player-status" id="xt-status" role="status">'+(state.playerVisible?"Preparando reproducción…":"Listo para reproducir")+'</div>'+
      '<div class="xcat-player-extra"><strong id="xt-now-title">'+esc(state.livePlaying&&state.livePlaying.title||"knmollpy")+'</strong><small id="xt-now-subtitle">'+esc(state.livePlaying&&state.livePlaying.group||"TV Argentina · Películas · Series · Anime")+'</small></div></section>';
  }
  function hiddenPlayerNodes() {
    return '<div class="xcat-hidden-player" aria-hidden="true"><span id="xt-source-name"></span><span id="xt-total-channels"></span><span id="xt-channel-count"></span>'+
      '<input id="xt-search"><select id="xt-category"></select><div id="xt-channel-list"></div></div>';
  }
  function sourceForm() {
    return '<div class="xcat-sheet-backdrop" data-close-source></div><div class="xcat-sheet-panel"><div class="xcat-sheet-head"><div><span class="xcat-kicker">TUS CONTENIDOS</span><h2>Conectar fuente</h2><p>Usá un servidor que tengas autorización para utilizar.</p></div><button type="button" class="xcat-icon-button" data-close-source>×</button></div>'+
      '<form id="xcat-xtream-form"><label>URL del servidor</label><input id="xcat-server" type="url" placeholder="https://servidor:puerto" autocomplete="url" required>'+
      '<label>Usuario</label><input id="xcat-user" type="text" autocomplete="username" required><label>Contraseña</label><input id="xcat-password" type="password" autocomplete="current-password" required>'+
      '<button class="xcat-primary xcat-full" id="xcat-connect-submit" type="submit">Conectar y cargar catálogo</button>'+
      '<p class="xcat-form-note">Las credenciales se mantienen solo en memoria durante esta sesión; no se guardan en MediaChafa. El servidor debe permitir solicitudes desde el navegador (CORS).</p>'+
      '<div class="xcat-source-error" id="xcat-source-error" role="status"></div></form><div class="xcat-source-divider"><span>O importá tu lista</span></div>'+
      '<div class="xcat-source-file"><label for="xcat-m3u-file">Importar archivo M3U / M3U8</label><input id="xcat-m3u-file" type="file" accept=".m3u,.m3u8,.txt"></div>'+
      '<form id="xcat-m3u-url-form"><label>URL de lista M3U / M3U8</label><input id="xcat-m3u-url" type="url" placeholder="https://servidor/lista.m3u"><button class="xcat-secondary xcat-full" type="submit">Cargar lista</button></form>'+
      (state.xtream?'<button class="xcat-disconnect" id="xcat-disconnect" type="button">Desconectar '+esc(state.sourceLabel)+'</button>':"")+'</div>';
  }
  function renderShell() {
    const tabs=[
      ["live","▣","TV"],
      ["home","★","DESTACADOS"],
      ["movies","▰","PELÍCULA"],
      ["series","▤","SERIES"],
      ["kids","▧","KIDS"],
      ["anime","✦","ANIME"],
      ["cloudstream","⌕","EXPLORAR"]
    ];
    root.innerHTML='<div class="xcat-tv-layout'+(state.playerVisible?" is-playing":"")+'"><aside class="xcat-sidebar">'+
      '<div class="xcat-brand-tv"><div class="xcat-brand-mark xcat-xuper-mark">X</div><div><strong>UPER</strong><small>TV</small></div></div>'+
      '<nav class="xcat-side-nav" aria-label="Secciones">'+tabs.map(t=>'<button type="button" data-go-screen="'+t[0]+'" class="'+(state.screen===t[0]?"active":"")+'"><span>'+t[1]+'</span><strong>'+t[2]+'</strong></button>').join("")+'</nav>'+
      '</aside>'+
      '<section class="xcat-main-column"><header class="xcat-topbar"><div class="xcat-topbar-title"><span class="xcat-kicker">KNMOLLPY</span><strong>'+({live:"TV",home:"DESTACADOS",movies:"PELÍCULA",series:"SERIES",kids:"KIDS",anime:"ANIME",cloudstream:"EXPLORAR",mylist:"MI LISTA"}[state.screen]||"KNMOLLPY")+'</strong></div>'+
      '<label class="xcat-search-wrap"><span>⌕</span><input id="xcat-search" type="search" placeholder="Buscar películas y series…" autocomplete="off"></label>'+
      '<button class="xcat-secondary xcat-fullscreen-button" id="xcat-fullscreen-button" type="button" data-player-fullscreen aria-pressed="false">⛶ Pantalla completa</button>'+
      '<span class="xcat-owner-pill">knmollpy</span>'+systemStatusMarkup()+'<div class="xcat-system-toast" id="xcat-system-toast" role="status" aria-live="polite"></div></header>'+
      '<main class="xcat-main-scroll"><div class="xcat-status" id="xcat-status-top"></div>'+renderPlayer()+
      '<div id="xcat-content">'+renderContent()+'</div><footer class="xcat-footer">knmollpy · Televisión y contenidos multimedia.</footer></main></section>'+
      renderArgentinaChannels()+'<div class="xcat-rotate-hint"><div><span>↻</span><strong>Gir&aacute; el tel&eacute;fono</strong><small>knmollpy está diseñado para verse en horizontal.</small><button class="xcat-primary xcat-rotate-action" type="button" data-player-fullscreen>Activar pantalla horizontal</button></div></div></div><button class="xcat-immersive-exit" type="button" data-system-action="exit" aria-label="Salir de Xuper TV">‹ Volver a MediaChafa</button><section class="xcat-detail hidden" id="xcat-detail" aria-modal="true" role="dialog"></section>'+
      '<section class="xcat-sheet hidden" id="xcat-source-sheet" aria-modal="true" role="dialog">'+sourceForm()+'</section>'+hiddenPlayerNodes();
    bindInputs();
    bindPlayerUi();
    syncFullscreenButton();
    updateSystemStatus();
    if(!state.catalogReady&&!state.catalogBusy)void loadCatalogs();
    if(state.screen==="cloudstream"&&!state.cloudStreamReady)void loadCloudStreamPage(true);
    if(state.detail)renderDetail();
  }
  function render() { renderShell(); if(state.detail)renderDetail(); }
  function updatePlaybackShellClass() {
    const layout=root.querySelector(".xcat-tv-layout");
    if(layout)layout.classList.toggle("is-playing",Boolean(state.playerVisible));
  }
  function updateChannelSelection() {
    root.querySelectorAll("[data-tv-channel]").forEach(button=>{
      const selected=Boolean(state.livePlaying&&String(button.dataset.tvChannel)===String(state.livePlaying.id));
      button.classList.toggle("active",selected);
      button.setAttribute("aria-pressed",String(selected));
    });
  }
  function renderPlayerOnly() {
    const current=root.querySelector("#xcat-player");
    if(!current){render();return;}
    const holder=document.createElement("div");
    holder.innerHTML=renderPlayer();
    const next=holder.firstElementChild;
    if(!next){setStatus("No se pudo actualizar el reproductor.");return;}
    current.replaceWith(next);
    updatePlaybackShellClass();
    bindPlayerUi();
    syncPlayerControls();
    updateChannelSelection();
  }
  function beginPlaybackHistory() {
    if(state.playbackHistoryActive)return;
    try{history.pushState({mediaChafaXuperPlayback:true},"",location.href);state.playbackHistoryActive=true;}catch(_error){}
  }
  function stopCurrentPlayback() {
    const frame=$("xcat-player-frame");
    if(document.fullscreenElement===frame)void document.exitFullscreen().catch(()=>{});
    if(frame)frame.classList.remove("is-player-expanded");
    disposeYouTubePlayer();
    state.playerKind="";state.playerVisible=false;state.playerIsLive=false;
    state.playerTitle="";state.playerGroup="";state.livePlaying=null;
    state.detail=null;state.detailBusy=false;state.detailError="";
    state.playbackHistoryActive=false;
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)void window.mediaChafaTV.stop();
    if(state.screen==="live")state.defaultChannelStarted=false;
    renderPlayerOnly();
    setStatus("Reproducción detenida. Seguís dentro de Xuper TV.");
  }
  function renderContentOnly() {
    const content=$("xcat-content");
    if(content)content.innerHTML=renderContent();
    if(state.detail)renderDetail();
    const status=$("xcat-source-status");
    if(status)status.textContent=state.xtream?state.sourceLabel:(state.m3uMovies.length+state.m3uSeries.length+state.m3uLive.length?"Lista importada":"Catálogo");
    bindContentInputs();
  }
  function bindInputs() {
    const search=$("xcat-search");
    if(search) {
      search.value=state.query;
      search.addEventListener("input",()=>{
        state.query=search.value;
        clearTimeout(state.searchTimer);
        if(state.query.trim().length>=2) {
          state.screen="search";state.searchMovies=[];state.searchSeries=[];
          renderContentOnly();
          state.searchTimer=setTimeout(()=>void runSearch(state.query.trim()),400);
        } else {
          state.searchMovies=[];state.searchSeries=[];state.screen="home";
          renderContentOnly();
        }
      });
    }
    bindContentInputs();
  }
  function bindContentInputs() {
    const genre=$("xcat-genre");
    if(genre)genre.onchange=()=>{state.genre=genre.value;renderContentOnly();};
  }
  function showSource() {
    const sheet=$("xcat-source-sheet");
    if(sheet){sheet.classList.remove("hidden");bindSourceForms();}
  }
  function closeSource() { const sheet=$("xcat-source-sheet");if(sheet)sheet.classList.add("hidden"); }
  function sourceError(message) {
    const node=$("xcat-source-error");if(node)node.textContent=message;setStatus(message);
  }
  function bindSourceForms() {
    const xtForm=$("xcat-xtream-form");
    if(xtForm&&!xtForm.dataset.bound){xtForm.dataset.bound="1";xtForm.addEventListener("submit",async e=>{e.preventDefault();await connectXtream();});}
    const m3uForm=$("xcat-m3u-url-form");
    if(m3uForm&&!m3uForm.dataset.bound){m3uForm.dataset.bound="1";m3uForm.addEventListener("submit",async e=>{
      e.preventDefault();const url=safeHttp($("xcat-m3u-url").value.trim());if(!url)return sourceError("Ingresá una URL HTTP o HTTPS válida.");
      try{const r=await fetch(url,{mode:"cors",credentials:"omit",cache:"no-store"});if(!r.ok)throw new Error("El servidor respondió HTTP "+r.status+".");
        const text=await r.text();if(text.length>8*1024*1024)throw new Error("La lista supera el límite de 8 MB.");
        importM3U(text,new URL(url).hostname,url);closeSource();
      }catch(error){sourceError((error.message||"No se pudo cargar la lista.")+" El servidor debe permitir CORS.");}
    });}
    const file=$("xcat-m3u-file");
    if(file&&!file.dataset.bound){file.dataset.bound="1";file.addEventListener("change",async e=>{
      const f=e.target.files&&e.target.files[0];e.target.value="";if(!f)return;
      if(f.size>8*1024*1024)return sourceError("El archivo supera el límite de 8 MB.");
      try{importM3U(await f.text(),f.name,null);closeSource();}catch(error){sourceError(error.message||"No se pudo leer la lista.");}
    });}
    const disconnect=$("xcat-disconnect");
    if(disconnect&&!disconnect.dataset.bound){disconnect.dataset.bound="1";disconnect.addEventListener("click",()=>{
      state.xtream=null;state.providerMovies=[];state.providerSeries=[];state.providerLive=[];state.sourceLabel="";closeSource();render();
    });}
    root.querySelectorAll("[data-close-source]").forEach(button=>{if(button.dataset.bound)return;button.dataset.bound="1";button.addEventListener("click",closeSource);});
  }
  function serverBase(value) {
    let raw=String(value||"").trim();if(!raw)throw new Error("Ingresá la URL del servidor.");
    if(!/^https?:\/\//i.test(raw))raw="https://"+raw;
    const u=new URL(raw);if(u.protocol!=="http:"&&u.protocol!=="https:")throw new Error("Solo se admiten URL HTTP o HTTPS.");
    u.search="";u.hash="";u.pathname=u.pathname.replace(/\/(player_api\.php|get\.php)$/i,"").replace(/\/+$/,"");
    return u.origin+u.pathname;
  }
  function xtreamUrl(action,extra) {
    if(!state.xtream)throw new Error("No hay un servidor conectado.");
    const url=new URL("player_api.php",state.xtream.server.replace(/\/+$/,"")+"/");
    url.searchParams.set("username",state.xtream.username);url.searchParams.set("password",state.xtream.password);
    if(action)url.searchParams.set("action",action);
    Object.entries(extra||{}).forEach(([k,v])=>{if(v!==null&&v!==undefined&&v!=="")url.searchParams.set(k,String(v));});
    return url.href;
  }
  function xtreamGet(action,extra) { return fetchJson(xtreamUrl(action,extra)); }
  async function connectXtream() {
    const button=$("xcat-connect-submit");const box=$("xcat-source-error");if(box)box.textContent="";
    try {
      const server=serverBase($("xcat-server").value),username=$("xcat-user").value.trim(),password=$("xcat-password").value;
      if(!username||!password)throw new Error("Completá el usuario y la contraseña.");
      button.disabled=true;button.textContent="Verificando servidor…";
      const url=new URL("player_api.php",server.replace(/\/+$/,"")+"/");url.searchParams.set("username",username);url.searchParams.set("password",password);
      const auth=await fetchJson(url.href);
      if(auth&&auth.user_info&&Number(auth.user_info.auth)===0)throw new Error("El servidor rechazó las credenciales.");
      state.xtream={server,username,password};state.sourceLabel=new URL(server).hostname;
      button.textContent="Cargando películas y series…";
      await loadXtreamCatalog();closeSource();render();
      setStatus("Fuente conectada: "+state.sourceLabel+".");
    } catch(error) {
      sourceError((error.message||"No se pudo conectar.")+" Si aparece un error de CORS, el proveedor debe habilitar acceso desde el navegador.");
      state.xtream=null;button.disabled=false;button.textContent="Conectar y cargar catálogo";
    }
  }
  async function loadXtreamCatalog() {
    const results=await Promise.all([xtreamGet("get_vod_streams"),xtreamGet("get_series"),xtreamGet("get_live_streams").catch(()=>[])]);
    state.providerMovies=(Array.isArray(results[0])?results[0]:[]).slice(0,5000).map(x=>fromXtream(x,"movie")).filter(Boolean);
    state.providerSeries=(Array.isArray(results[1])?results[1]:[]).slice(0,3000).map(x=>fromXtream(x,"series")).filter(Boolean);
    state.providerLive=(Array.isArray(results[2])?results[2]:[]).slice(0,2000).map(item=>({
      title:String(item.name||"Canal"),poster:safeHttp(item.stream_icon),group:String(item.category_name||"TV en vivo"),
      providerData:item,sourceType:"xtream"
    }));
  }
  function importM3U(text,name,baseUrl) {
    if(!window.mediaChafaTV||!window.mediaChafaTV.loadPlaylist)throw new Error("El reproductor todavía no está listo.");
    window.mediaChafaTV.loadPlaylist(text,name,baseUrl);
    const channels=window.mediaChafaTV.getChannels();
    state.sourceLabel=name||"Lista M3U";
    const movies=[],series=[],live=[];
    channels.forEach(channel=>{
      const group=norm(channel.group);
      const item=fromM3u(channel,/series|serie|episodio|temporada/.test(group)?"series":"movie");
      if(/series|serie|episodio|temporada/.test(group))series.push(item);
      else if(/movie|movies|pelicula|peliculas|cine|film/.test(group))movies.push(item);
      else live.push({title:channel.name,poster:safeHttp(channel.logo),group:channel.group,providerData:{url:channel.url,sourceName:name},sourceType:"m3u"});
    });
    state.m3uMovies=movies;state.m3uSeries=series;state.m3uLive=live;
    renderContentOnly();refreshArgentinaChannelRail();setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
  }
  async function runSearch(query) {
    try {
      const result=await Promise.all([loadCinemeta("movie",query),loadCinemeta("series",query)]);
      if(norm(query)!==norm(state.query))return;
      state.searchMovies=result[0];state.searchSeries=result[1];renderContentOnly();
    } catch(error) {setStatus("No se completó la búsqueda: "+(error.message||error));}
  }
  function findItem(key) {
    return cloudCatalogItems().concat(mergeItems("movie"),mergeItems("series"),mergeItems("movie",state.searchMovies),mergeItems("series",state.searchSeries)).find(item=>itemKey(item)===key);
  }
  async function openDetail(item) {
    state.detail=item;state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";renderDetail();
    try {
      if(item.pelisflixSlug) {
        const url=new URL("/api/xupertv/peliculasflix",location.origin);
        url.searchParams.set("action","detail");url.searchParams.set("slug",item.pelisflixSlug);
        const data=await fetchJson(url.href);
        if(!data||!data.slug)throw new Error("No se encontró la ficha en PeliculasFlix.");
        state.detail=Object.assign({},item,data,{type:"movie",pelisflixSlug:item.pelisflixSlug});
      } else if(item.source==="Tu servidor"&&state.xtream&&item.providerData) {
        if(item.type==="series") {
          const data=await xtreamGet("get_series_info",{series_id:item.providerData.providerId});
          state.seriesInfo=data||null;state.detail=enrichDetail(item,data&&data.info||{});
        } else {
          const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
          state.detail=enrichDetail(item,Object.assign({},data&&data.info||{},data&&data.movie_data||{}));
          state.detail.movieData=data&&data.movie_data||item.providerData;
        }
      } else if(item.imdbId) {
        const data=await fetchJson(CINEMETA+"/meta/"+item.type+"/"+encodeURIComponent(item.imdbId)+".json");
        if(data&&data.meta)state.detail=Object.assign({},item,fromMeta(data.meta,item.type));
      }
      state.detailBusy=false;renderDetail();
    } catch(error){state.detailBusy=false;state.detailError=error.message||"No se pudo cargar la ficha.";renderDetail();}
  }
  function enrichDetail(item,info) {
    const backdrop=safeHttp(Array.isArray(info.backdrop_path)?info.backdrop_path[0]:info.backdrop_path);
    const cast=Array.isArray(info.cast)?info.cast:String(info.cast||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean);
    const genres=Array.isArray(info.genres)?info.genres.map(x=>typeof x==="string"?x:x.name).filter(Boolean):String(info.genre||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean);
    return Object.assign({},item,{synopsis:String(info.plot||info.description||item.synopsis||""),
      year:String(info.releaseDate||info.releasedate||info.year||item.year||""),rating:String(info.rating||item.rating||""),
      runtime:String(info.duration||info.duration_secs||item.runtime||""),poster:safeHttp(info.movie_image||info.cover_big)||item.poster,
      backdrop:backdrop||item.backdrop,director:info.director?[String(info.director)]:item.director,cast,genres});
  }
  function fact(label,value){return value?'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>':"";}
  function renderDetail() {
    const panel=$("xcat-detail");if(!panel)return;
    if(!state.detail){panel.classList.add("hidden");panel.innerHTML="";return;}
    const item=state.detail,bg=item.backdrop||item.poster,fav=state.favorites.has(itemKey(item));
    const pelisflixDirect=Boolean(item.pelisflixSlug&&(item.servers||[]).some(server=>server.direct));
    const available=Boolean(item.providerData||item.freeVideoId||pelisflixDirect);
    let episodesHtml="";
    if(item.type==="series"&&state.seriesInfo) {
      const episodes=state.seriesInfo.episodes||{},seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodesHtml='<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3><select id="xcat-season" class="xcat-select">'+
        seasons.map(season=>'<option value="'+esc(season)+'"'+(String(season)===String(state.season)?" selected":"")+'>'+ 'Temporada '+esc(season)+'</option>').join("")+
        '</select></div><div class="xcat-episode-list">'+list.map(ep=>'<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||"")))+'</strong><small>'+esc(ep.info&&(ep.info.plot||ep.info.duration)||"")+'</small></div>'+
        '<button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Ver</button></article>').join("")+'</div></section>';
    }
    const play=available
      ? '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>'
      : (item.pelisflixSlug?'<button class="xcat-secondary" type="button" disabled>Servidor no compatible en web</button>':'<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>');
    const kicker=item.pelisflixSlug?"PELÍCULA · PELICULASFLIX":(item.type==="series"?"SERIE":"PELÍCULA")+(item.freeVideoId?" · GRATIS EN CANAL OFICIAL":(item.providerData?" · DISPONIBLE EN TU FUENTE":" · CATÁLOGO"));
    const note=item.pelisflixSlug
      ? (pelisflixDirect?"PeliculasFlix · enlace directo compatible con knmollpy.":"PeliculasFlix · este título usa servidores de terceros que requieren Kino Resolver en la app nativa.")
      : (item.freeVideoId?"Reproducción desde el canal oficial "+esc(item.sourceName)+". Idioma: "+esc(item.language||"Español")+".":(available?"Fuente conectada: "+esc(state.sourceLabel):"Ficha informativa. Conectá una fuente para reproducir."));
    panel.innerHTML='<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver al catálogo</button><button class="xcat-icon-button" type="button" data-detail-close>×</button></div>'+
      '<div class="xcat-detail-hero">'+(bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+kicker+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.runtime?'<span>'+esc(item.runtime)+'</span>':"")+(item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,4).join(" · "))+'</span>':"")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando sinopsis y detalles…":"No hay una sinopsis disponible para este título."))+'</p><div class="xcat-detail-actions">'+play+
      '<button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></div>'+
      (state.detailBusy?'<div class="xcat-detail-loading">Cargando información…</div>':"")+(state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      '<div class="xcat-detail-facts">'+fact("Dirección",(item.director||[]).join(", "))+fact("Reparto",(item.cast||[]).slice(0,8).join(", "))+fact("Géneros",(item.genres||[]).join(", "))+'</div>'+
      episodesHtml+'<div class="xcat-detail-foot">'+esc(note)+'</div>';
    panel.classList.remove("hidden");
  }
  async function startOfficialPlayback(item) {
    if(!item||!/^[-_a-zA-Z0-9]{11}$/.test(String(item.freeVideoId||"")))return setStatus("Este video oficial no tiene un identificador válido.");
    disposeYouTubePlayer();
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();
    state.playerKind="youtube";state.defaultChannelStarted=true;state.playerIsLive=false;
    state.playerTitle=item.title;state.playerGroup=(item.language||"Español")+" · "+item.sourceName;
    state.detail=null;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";state.livePlaying=null;
    state.playerVisible=true;beginPlaybackHistory();
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    renderPlayerOnly();
    const controls=$("xcat-track-controls");
    if(controls){controls.hidden=false;controls.innerHTML='<span class="xcat-track-label">Audio: '+esc(item.language||"Español")+'. Las pistas disponibles dependen del video oficial.</span>';}
    mountYouTubePlayback(item,null);
    setStatus("Reproducción integrada en Xuper TV.");
  }
  function renderTrackControls(tracks) {
    const panel=$("xcat-track-controls");
    if(!panel)return;
    tracks=tracks||((window.mediaChafaTV&&window.mediaChafaTV.getTracks)?window.mediaChafaTV.getTracks():{audio:[],subtitles:[]});
    const audio=Array.isArray(tracks.audio)?tracks.audio:[];
    const subtitles=Array.isArray(tracks.subtitles)?tracks.subtitles:[];
    if(!audio.length&&!subtitles.length){panel.hidden=true;panel.innerHTML="";return;}
    const audioHtml=audio.length>1
      ? '<label>Audio<select id="xcat-audio-track">'+audio.map(t=>'<option value="'+t.index+'"'+(t.selected?' selected':'')+'>'+esc(t.label)+'</option>').join("")+'</select></label>'
      : (audio.length===1?'<span class="xcat-track-label">Audio: '+esc(audio[0].label)+'</span>':"");
    const subtitleHtml=subtitles.length
      ? '<label>Subtítulos<select id="xcat-subtitle-track"><option value="-1">Desactivados</option>'+subtitles.map(t=>'<option value="'+t.index+'"'+(t.selected?' selected':'')+'>'+esc(t.label)+'</option>').join("")+'</select></label>'
      : '<span class="xcat-track-label">Subtítulos: no disponibles</span>';
    panel.innerHTML=audioHtml+subtitleHtml;
    panel.hidden=false;
  }
  function syncFullscreenButton() {
    const active=document.fullscreenElement===root;
    root.classList.toggle("is-fullscreen",active);
    if(!active&&!state.playbackImmersive)root.classList.remove("is-video-fullscreen");
    const button=$("xcat-fullscreen-button");
    if(button){button.textContent=active?"⤢ Salir":"⛶ Horizontal";button.setAttribute("aria-pressed",String(active));}
  }
  function enterPlaybackFullscreen() { return false; }
  function exitToMediaChafa(event) {
    if(event){event.preventDefault();event.stopPropagation();if(event.stopImmediatePropagation)event.stopImmediatePropagation();}
    state.playbackImmersive=false;
    state.immersiveHistoryGuard=false;
    disposeYouTubePlayer();
    state.playerKind="";
    state.playerVisible=false;
    state.livePlaying=null;
    root.classList.remove("is-video-fullscreen","is-fullscreen");
    document.documentElement.classList.remove("xcat-video-lock");
    document.body.classList.remove("xcat-video-lock");
    try {
      if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();
    } catch(_error) {}
    let stop=Promise.resolve();
    try{if(window.mediaChafaTV&&window.mediaChafaTV.stop)stop=window.mediaChafaTV.stop();}catch(_error){}
    if(rootHomeMarker.parentNode)rootHomeMarker.parentNode.insertBefore(root,rootHomeMarker.nextSibling);
    render();
    Promise.resolve(stop).catch(()=>{}).finally(()=>{
      const tab=$("files-tab");
      if(tab)tab.click();
    });
  }
  async function toggleXuperFullscreen() {
    if(state.playbackImmersive){
      setStatus("Para salir del modo de reproducción usá «Volver a MediaChafa».");
      return;
    }
    if(root.classList.contains("is-video-fullscreen")&&document.fullscreenElement!==root) {
      root.classList.remove("is-video-fullscreen");
      return;
    }
    if(document.fullscreenElement===root){
      try{await document.exitFullscreen();}catch(error){setStatus("No se pudo cerrar la pantalla completa.");}
      return;
    }
    if(!root.requestFullscreen){setStatus("Este navegador no permite pantalla completa. Girá el teléfono para usar knmollpy en horizontal.");return;}
    try{
      try{await root.requestFullscreen({navigationUI:"hide"});}
      catch(_error){await root.requestFullscreen();}
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.lock)await window.screen.orientation.lock("landscape");}catch(_error){}
    }catch(error){setStatus("No se pudo activar pantalla completa. Girá el teléfono para ver el catálogo en horizontal.");}
    syncFullscreenButton();
  }
  async function playDetail(item) {
    if(item&&item.pelisflixSlug)return playPeliculasFlix(item);
    if(item&&item.freeVideoId)return startOfficialPlayback(item);
    state.livePlaying=null;
    if(!item.providerData){item=findSourceMatch(item);if(!item)return setStatus("Este título no aparece en las fuentes conectadas.");}
    if(item.providerData.url)return startPlayback(item.providerData.url,item.title,"Lista M3U");
    if(item.providerData.providerType==="movie") {
      const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
      const info=Object.assign({},data&&data.movie_data||{},data&&data.info||{});
      const id=info.stream_id||item.providerData.providerId;
      const ext=String(info.container_extension||item.providerData.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const url=state.xtream.server+"/movie/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext;
      return startPlayback(url,item.title,"Película");
    }
  }
  function findSourceMatch(item) {
    const list=item.type==="series"?mergeItems("series"):mergeItems("movie");
    return list.find(x=>x.providerData&&norm(x.title)===norm(item.title))||null;
  }
  async function playEpisode(series,episode) {
    if(!state.xtream||!episode||!episode.id)return;
    state.livePlaying=null;
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    const url=state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext;
    return startPlayback(url,series.title+" · "+(episode.title||"Episodio"),"Serie");
  }
  async function startYoutubeChannelPlayback(channel) {
    if(!channel||!channel.channelId)return setStatus("Este canal no tiene una señal de YouTube válida.");
    disposeYouTubePlayer();
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();
    state.livePlaying=channel;state.detail=null;state.playerKind="youtube";state.playerVisible=true;state.playerIsLive=true;
    state.playerTitle=channel.title;state.playerGroup=(channel.group||"Televisión en vivo")+" · Señal oficial";state.defaultChannelStarted=true;
    state.detailBusy=false;state.detailError="";
    beginPlaybackHistory();
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    renderPlayerOnly();
    mountYouTubePlayback(null,channel);
    setStatus("Señal en vivo dentro de Xuper TV.");
  }
  async function playLive(channel) {
    if(channel.channelId)return startYoutubeChannelPlayback(channel);
    if(channel.sourceType==="xtream"&&state.xtream) {
      const id=channel.providerData.stream_id;
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      state.livePlaying=channel;state.playerVisible=true;render();
      return startPlayback(state.xtream.server+"/live/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext,channel.title,channel.group);
    }
    const direct=channel.url||channel.providerData&&channel.providerData.url;
    if(direct) {
      state.livePlaying=channel;state.playerVisible=true;state.sourceLabel=channel.sourceLabel||"TV Argentina";render();
      return startPlayback(direct,channel.title,channel.group||"TV Argentina");
    }
  }
  async function startPlayback(url,title,group,playerOptions) {
    state.detail=null;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";
    state.playerVisible=true;render();
    const titleNode=$("xcat-player-title");if(titleNode)titleNode.textContent=title;
    const now=$("xt-now-title");if(now)now.textContent=title;
    const subtitle=$("xt-now-subtitle");if(subtitle)subtitle.textContent=group+" · "+state.sourceLabel;
    const player=window.mediaChafaTV;
    if(!player||!player.playUrl)return setStatus("El reproductor todavía no está disponible.");
    try{await player.playUrl(url,title,group,playerOptions);}
    catch(error){setStatus(error.message||"No se pudo iniciar la reproducción.");}
    if($("xcat-player"))$("xcat-player").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function bindRoot() {
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");if(!button)return;
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.tvChannel){
        const channel=argentinaChannels().find(item=>String(item.id)===String(button.dataset.tvChannel));
        if(channel)void playLive(channel);return;
      }
      if(button.dataset.loadArgentina){void loadArgentinaPlaylist(button.dataset.loadArgentina);return;}
      if(button.dataset.userMediaPlay) {
        const item=state.userMedia.find(entry=>entry.id===button.dataset.userMediaPlay);
        if(item)void playUserMedia(item);
        return;
      }
      if(button.dataset.userMediaRemove) {
        state.userMedia=state.userMedia.filter(entry=>entry.id!==button.dataset.userMediaRemove);
        saveUserMedia();renderContentOnly();setStatus("Enlace eliminado de tu biblioteca local.");return;
      }
      if(button.dataset.cloudOpen){const item=findCloudCatalogItem(button.dataset.cloudOpen);if(item)void openDetail(item);return;}
      if(button.dataset.cloudPlay){const item=findCloudCatalogItem(button.dataset.cloudPlay);if(item&&item.freeVideoId)startOfficialPlayback(item);else if(item)void openDetail(item);return;}
      if(button.dataset.xcsSource){state.cloudStreamSource=button.dataset.xcsSource;renderContentOnly();return;}
      if(button.dataset.cloudTab){state.cloudStreamTab=button.dataset.cloudTab;state.cloudStreamSource="pelisflix";void loadCloudStreamPage(true);return;}
      if(button.dataset.cloudPage){state.cloudStreamPage=button.dataset.cloudPage==="next"?state.cloudStreamPage+1:Math.max(1,state.cloudStreamPage-1);void loadCloudStreamPage(false);return;}
      if(button.hasAttribute("data-cloud-retry")){void loadCloudStreamPage(true);return;}
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleXuperFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){
        disposeYouTubePlayer();state.playerKind="";state.playerVisible=false;state.livePlaying=null;
        if(window.mediaChafaTV)void window.mediaChafaTV.stop();
        render();return;
      }
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const list=state.providerLive.concat(state.m3uLive);const item=list[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
      if(button.hasAttribute("data-detail-back")||button.hasAttribute("data-detail-close")){state.detail=null;const p=$("xcat-detail");if(p)p.classList.add("hidden");return;}
      if(button.hasAttribute("data-detail-fav")){
        const key=itemKey(state.detail);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderDetail();return;
      }
      if(button.hasAttribute("data-play-detail")){void playDetail(state.detail);return;}
      if(button.dataset.playEpisode){
        const ep=Object.values(state.seriesInfo&&state.seriesInfo.episodes||{}).flat().find(x=>String(x.id)===String(button.dataset.playEpisode));
        if(ep)void playEpisode(state.detail,ep);return;
      }
      if(button.hasAttribute("data-reload")){void loadCatalogs(true);return;}
    });
    root.addEventListener("submit",event=>{
      if(event.target.id==="xcat-user-media-form"){event.preventDefault();addUserMedia(event.target);}
      if(event.target.id==="xcat-xtream-form"){event.preventDefault();void connectXtream();}
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void bindM3uUrl();}
      if(event.target.id==="xcat-cloudstream-search-form"){
        event.preventDefault();
        state.cloudStreamQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamPage(true);
      }
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-m3u-file")void bindM3uFile(event.target);
      if(event.target.id==="xcat-season"){state.season=event.target.value;renderDetail();}
    });
  }
  async function bindM3uUrl(form) {
    const url=safeHttp($("xcat-m3u-url").value.trim());if(!url)return sourceError("Ingresá una URL HTTP o HTTPS válida.");
    try{const response=await fetch(url,{mode:"cors",credentials:"omit",cache:"no-store"});if(!response.ok)throw new Error("El servidor respondió HTTP "+response.status+".");
      const text=await response.text();if(text.length>8*1024*1024)throw new Error("La lista supera el límite de 8 MB.");
      importM3U(text,new URL(url).hostname,url);closeSource();
    }catch(error){sourceError((error.message||"No se pudo cargar la lista.")+" El proveedor debe habilitar CORS.");}
  }
  async function bindM3uFile(input) {
    const file=input.files&&input.files[0];input.value="";if(!file)return;
    if(file.size>8*1024*1024)return sourceError("El archivo supera el límite de 8 MB.");
    try{importM3U(await file.text(),file.name,null);closeSource();}catch(error){sourceError(error.message||"No se pudo leer la lista.");}
  }
  function bindInputs() {
    const search=$("xcat-search");
    if(search)search.addEventListener("input",()=>{
      state.query=search.value;clearTimeout(state.searchTimer);
      if(state.query.trim().length>=2){
        state.screen="search";state.searchMovies=[];state.searchSeries=[];renderContentOnly();
        state.searchTimer=setTimeout(()=>void runSearch(state.query.trim()),400);
      } else {state.searchMovies=[];state.searchSeries=[];state.screen="home";renderContentOnly();}
    });
    bindGenre();
  }
  function bindGenre() {
    const select=$("xcat-genre");
    if(select)select.addEventListener("change",()=>{state.genre=select.value;renderContentOnly();});
  }
  function showSource() {
    const sheet=$("xcat-source-sheet");
    if(sheet){sheet.classList.remove("hidden");bindSourceForms();}
  }
  function closeSource() {const sheet=$("xcat-source-sheet");if(sheet)sheet.classList.add("hidden");}
  function sourceError(message) {const node=$("xcat-source-error");if(node)node.textContent=message;setStatus(message);}
  function bindSourceForms() {
    const file=$("xcat-m3u-file");
    if(file&&!file.dataset.bound){file.dataset.bound="1";file.addEventListener("change",e=>void bindM3uFile(e.target));}
    root.querySelectorAll("[data-close-source]").forEach(node=>{if(!node.dataset.bound){node.dataset.bound="1";node.addEventListener("click",closeSource);}});
  }
  function serverBase(value) {
    let text=String(value||"").trim();if(!text)throw new Error("Ingresá la URL del servidor.");
    if(!/^https?:\/\//i.test(text))text="https://"+text;
    const u=new URL(text);if(u.protocol!=="http:"&&u.protocol!=="https:")throw new Error("Solo se admiten URL HTTP o HTTPS.");
    u.search="";u.hash="";u.pathname=u.pathname.replace(/\/(player_api\.php|get\.php)$/i,"").replace(/\/+$/,"");
    return u.origin+u.pathname;
  }
  function xtreamUrl(action,extra) {
    if(!state.xtream)throw new Error("No hay un servidor conectado.");
    const u=new URL("player_api.php",state.xtream.server.replace(/\/+$/,"")+"/");
    u.searchParams.set("username",state.xtream.username);u.searchParams.set("password",state.xtream.password);
    if(action)u.searchParams.set("action",action);
    Object.entries(extra||{}).forEach(([k,v])=>{if(v!==null&&v!==undefined&&v!=="")u.searchParams.set(k,String(v));});
    return u.href;
  }
  function xtreamGet(action,extra){return fetchJson(xtreamUrl(action,extra));}
  async function connectXtream() {
    const button=$("xcat-connect-submit"),box=$("xcat-source-error");if(box)box.textContent="";
    try{
      const server=serverBase($("xcat-server").value),username=$("xcat-user").value.trim(),password=$("xcat-password").value;
      if(!username||!password)throw new Error("Completá el usuario y la contraseña.");
      button.disabled=true;button.textContent="Verificando servidor…";
      const u=new URL("player_api.php",server.replace(/\/+$/,"")+"/");u.searchParams.set("username",username);u.searchParams.set("password",password);
      const auth=await fetchJson(u.href);if(auth&&auth.user_info&&Number(auth.user_info.auth)===0)throw new Error("El servidor rechazó las credenciales.");
      state.xtream={server,username,password};state.sourceLabel=new URL(server).hostname;button.textContent="Cargando catálogo…";
      await loadXtreamCatalog();closeSource();render();setStatus("Fuente conectada: "+state.sourceLabel+".");
    }catch(error){sourceError((error.message||"No se pudo conectar.")+" El servidor debe habilitar CORS para el navegador.");state.xtream=null;button.disabled=false;button.textContent="Conectar y cargar catálogo";}
  }
  async function loadXtreamCatalog() {
    const r=await Promise.all([xtreamGet("get_vod_streams"),xtreamGet("get_series"),xtreamGet("get_live_streams").catch(()=>[])]);
    state.providerMovies=(Array.isArray(r[0])?r[0]:[]).slice(0,5000).map(x=>fromXtream(x,"movie")).filter(Boolean);
    state.providerSeries=(Array.isArray(r[1])?r[1]:[]).slice(0,3000).map(x=>fromXtream(x,"series")).filter(Boolean);
    state.providerLive=(Array.isArray(r[2])?r[2]:[]).slice(0,2000).map(x=>({title:String(x.name||"Canal"),poster:safeHttp(x.stream_icon),
      group:String(x.category_name||"TV en vivo"),providerData:x,sourceType:"xtream"}));
  }
  function importM3U(text,name,baseUrl) {
    if(!window.mediaChafaTV||!window.mediaChafaTV.loadPlaylist)throw new Error("El reproductor todavía no está listo.");
    window.mediaChafaTV.loadPlaylist(text,name,baseUrl);
    const channels=window.mediaChafaTV.getChannels();state.sourceLabel=name||"Lista M3U";
    const movies=[],series=[],live=[];
    channels.forEach(channel=>{
      const group=norm(channel.group);
      const item=fromM3u(channel,/series|serie|episodio|temporada/.test(group)?"series":"movie");
      if(/series|serie|episodio|temporada/.test(group))series.push(item);
      else if(/movie|movies|pelicula|peliculas|cine|film/.test(group))movies.push(item);
      else live.push({title:channel.name,poster:safeHttp(channel.logo),group:channel.group,providerData:{url:channel.url},sourceType:"m3u"});
    });
    state.m3uMovies=movies;state.m3uSeries=series;state.m3uLive=live;
    renderContentOnly();refreshArgentinaChannelRail();setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
  }
  async function runSearch(query) {
    try{
      const r=await Promise.all([loadCinemeta("movie",query),loadCinemeta("series",query)]);
      if(norm(query)!==norm(state.query))return;
      state.searchMovies=r[0];state.searchSeries=r[1];renderContentOnly();
    }catch(error){setStatus("No se completó la búsqueda: "+(error.message||error));}
  }
  function findItem(key) {
    return FREE_CATALOG.concat(mergeItems("movie"),mergeItems("series"),mergeItems("movie",state.searchMovies),mergeItems("series",state.searchSeries)).find(x=>itemKey(x)===key);
  }
  async function openDetail(item) {
    state.detail=item;state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";
    state.detailPrefs={audio:"auto",subtitles:"auto",buffer:"balanced"};
    renderDetail();
    try {
      if(item.pelisflixSlug) {
        const url=new URL("/api/xupertv/peliculasflix",location.origin);
        url.searchParams.set("action","detail");url.searchParams.set("slug",item.pelisflixSlug);
        const data=await fetchJson(url.href);
        if(!data||!data.slug)throw new Error("No se encontró la ficha en PeliculasFlix.");
        state.detail=Object.assign({},item,data,{type:"movie",pelisflixSlug:item.pelisflixSlug});
      } else if(item.source==="Tu servidor"&&state.xtream&&item.providerData) {
        if(item.type==="series") {
          const data=await xtreamGet("get_series_info",{series_id:item.providerData.providerId});
          state.seriesInfo=data||null;state.detail=enrichDetail(item,data&&data.info||{});
        } else {
          const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
          state.detail=enrichDetail(item,Object.assign({},data&&data.info||{},data&&data.movie_data||{}));
          state.detail.movieData=data&&data.movie_data||item.providerData;
        }
      } else if(item.imdbId) {
        const data=await fetchJson(CINEMETA+"/meta/"+item.type+"/"+encodeURIComponent(item.imdbId)+".json");
        if(data&&data.meta)state.detail=Object.assign({},item,fromMeta(data.meta,item.type));
      }
      state.detailBusy=false;renderDetail();
    } catch(error){state.detailBusy=false;state.detailError=error.message||"No se pudo cargar la ficha.";renderDetail();}
  }
  function enrichDetail(item,info) {
    const back=safeHttp(Array.isArray(info.backdrop_path)?info.backdrop_path[0]:info.backdrop_path);
    const cast=Array.isArray(info.cast)?info.cast:String(info.cast||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean);
    const genres=Array.isArray(info.genres)?info.genres.map(x=>typeof x==="string"?x:x.name).filter(Boolean):String(info.genre||"").split(/[,|]/).map(x=>x.trim()).filter(Boolean);
    return Object.assign({},item,{synopsis:String(info.plot||info.description||item.synopsis||""),year:String(info.releaseDate||info.releasedate||info.year||item.year||""),
      rating:String(info.rating||item.rating||""),runtime:String(info.duration||info.duration_secs||item.runtime||""),
      poster:safeHttp(info.movie_image||info.cover_big)||item.poster,backdrop:back||item.backdrop,
      director:info.director?[String(info.director)]:item.director,cast,genres});
  }
  function fact(label,value){return value?'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>':"";}
  function renderDetail() {
    const panel=$("xcat-detail");if(!panel)return;
    if(!state.detail){panel.classList.add("hidden");panel.innerHTML="";return;}
    const item=state.detail,bg=item.backdrop||item.poster,fav=state.favorites.has(itemKey(item));
    const pelisflixDirect=Boolean(item.pelisflixSlug&&(item.servers||[]).some(server=>server.direct));
    const available=Boolean(item.providerData||item.freeVideoId||pelisflixDirect);
    let episodesHtml="";
    if(item.type==="series"&&state.seriesInfo) {
      const episodes=state.seriesInfo.episodes||{},seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodesHtml='<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3><select id="xcat-season" class="xcat-select">'+
        seasons.map(season=>'<option value="'+esc(season)+'"'+(String(season)===String(state.season)?" selected":"")+'>'+ 'Temporada '+esc(season)+'</option>').join("")+
        '</select></div><div class="xcat-episode-list">'+list.map(ep=>'<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||"")))+'</strong><small>'+esc(ep.info&&(ep.info.plot||ep.info.duration)||"")+'</small></div>'+
        '<button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Ver</button></article>').join("")+'</div></section>';
    }
    const play=available
      ? '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>'
      : (item.pelisflixSlug?'<button class="xcat-secondary" type="button" disabled>Servidor no compatible en web</button>':'<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>');
    const kicker=item.pelisflixSlug?"PELÍCULA · PELICULASFLIX":(item.type==="series"?"SERIE":"PELÍCULA")+(item.freeVideoId?" · GRATIS EN CANAL OFICIAL":(item.providerData?" · DISPONIBLE EN TU FUENTE":" · CATÁLOGO"));
    const note=item.pelisflixSlug
      ? (pelisflixDirect?"PeliculasFlix · enlace directo compatible con knmollpy.":"PeliculasFlix · este título usa servidores de terceros que requieren Kino Resolver en la app nativa.")
      : (item.freeVideoId?"Reproducción desde el canal oficial "+esc(item.sourceName)+". Idioma: "+esc(item.language||"Español")+".":(available?"Fuente conectada: "+esc(state.sourceLabel):"Ficha informativa. Conectá una fuente para reproducir."));
    panel.innerHTML='<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver al catálogo</button><button class="xcat-icon-button" type="button" data-detail-close>×</button></div>'+
      '<div class="xcat-detail-hero">'+(bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+kicker+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.runtime?'<span>'+esc(item.runtime)+'</span>':"")+(item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,4).join(" · "))+'</span>':"")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando sinopsis y detalles…":"No hay una sinopsis disponible para este título."))+'</p><div class="xcat-detail-actions">'+play+
      '<button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></div>'+
      (state.detailBusy?'<div class="xcat-detail-loading">Cargando información…</div>':"")+(state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      '<div class="xcat-detail-facts">'+fact("Dirección",(item.director||[]).join(", "))+fact("Reparto",(item.cast||[]).slice(0,8).join(", "))+fact("Géneros",(item.genres||[]).join(", "))+'</div>'+
      episodesHtml+'<div class="xcat-detail-foot">'+esc(note)+'</div>';
    panel.classList.remove("hidden");
  }
  function currentPlaybackOptions() {
    const prefs=state.detailPrefs||{audio:"auto",subtitles:"auto",buffer:"balanced"};
    return {preferredAudio:prefs.audio||"auto",preferredSubtitles:prefs.subtitles||"auto",bufferProfile:prefs.buffer||"balanced"};
  }
  async function playDetail(item) {
    if(item&&item.pelisflixSlug)return playPeliculasFlix(item);
    if(item&&item.freeVideoId)return startOfficialPlayback(item);
    if(item&&item.type==="series")return setStatus("Elegí una temporada y un episodio de la ficha.");
    state.livePlaying=null;
    if(!item.providerData){item=findSourceMatch(item);if(!item)return setStatus("Este título no aparece en las fuentes conectadas.");}
    if(item.providerData.url)return startPlayback(item.providerData.url,item.title,"Lista M3U",currentPlaybackOptions());
    if(item.providerData.providerType==="movie") {
      const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
      const info=Object.assign({},data&&data.movie_data||{},data&&data.info||{});
      const id=info.stream_id||item.providerData.providerId;
      const ext=String(info.container_extension||item.providerData.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const url=state.xtream.server+"/movie/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext;
      return startPlayback(url,item.title,"Película",currentPlaybackOptions());
    }
  }
  function findSourceMatch(item) {
    const list=item.type==="series"?mergeItems("series"):mergeItems("movie");
    return list.find(x=>x.providerData&&norm(x.title)===norm(item.title))||null;
  }
  async function playEpisode(series,episode) {
    if(!state.xtream||!episode||!episode.id)return;
    state.livePlaying=null;
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    return startPlayback(state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext,
      series.title+" · "+(episode.title||"Episodio"),"Serie",currentPlaybackOptions());
  }
  async function playLive(channel) {
    if(!channel)return;
    state.defaultChannelStarted=true;
    if(channel.channelId)return startYoutubeChannelPlayback(channel);
    if(channel.sourceType==="xtream"&&state.xtream) {
      const id=channel.providerData.stream_id;
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      state.livePlaying=channel;state.playerIsLive=true;state.sourceLabel=state.sourceLabel||"Tu servidor";
      state.playerTitle=channel.title;state.playerGroup=channel.group||"En vivo";
      return startPlayback(state.xtream.server+"/live/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext,
        channel.title,channel.group||"En vivo");
    }
    const direct=channel.url||channel.providerData&&channel.providerData.url;
    if(direct) {
      state.livePlaying=channel;state.playerIsLive=true;state.sourceLabel=channel.sourceLabel||"TV Argentina";
      state.playerTitle=channel.title;state.playerGroup=channel.group||"TV Argentina";
      return startPlayback(direct,channel.title,channel.group||"TV Argentina");
    }
    setStatus("Esta señal no tiene una dirección de reproducción disponible.");
  }
  async function startPlayback(url,title,group,playerOptions) {
    disposeYouTubePlayer();
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();
    state.playerKind="direct";state.playerVisible=true;state.playerTitle=title;state.playerGroup=group||"";
    if(!state.livePlaying)state.playerIsLive=false;
    state.detail=null;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";
    beginPlaybackHistory();
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    renderPlayerOnly();
    const subtitle=$("xt-now-subtitle");if(subtitle)subtitle.textContent=(group||"Contenido")+" · "+(state.sourceLabel||"MediaChafa");
    if(!window.mediaChafaTV||!window.mediaChafaTV.playUrl)return setStatus("El reproductor todavía no está disponible.");
    try{
      if(window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
      await window.mediaChafaTV.playUrl(url,title,group,playerOptions);
      renderTrackControls();syncPlayerControls();
    }catch(error){setStatus(error.message||"No se pudo iniciar la reproducción.");}
  }

  function bindRoot() {
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");if(!button)return;
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.tvChannel){
        const channel=argentinaChannels().find(item=>String(item.id)===String(button.dataset.tvChannel));
        if(channel)void playLive(channel);return;
      }
      if(button.dataset.loadArgentina){void loadArgentinaPlaylist(button.dataset.loadArgentina);return;}
      if(button.dataset.cloudOpen){const item=findCloudCatalogItem(button.dataset.cloudOpen);if(item)void openDetail(item);return;}
      if(button.dataset.cloudPlay){const item=findCloudCatalogItem(button.dataset.cloudPlay);if(item&&item.freeVideoId)startOfficialPlayback(item);else if(item)void openDetail(item);return;}
      if(button.dataset.xcsSource){state.cloudStreamSource=button.dataset.xcsSource;renderContentOnly();return;}
      if(button.dataset.cloudTab){state.cloudStreamTab=button.dataset.cloudTab;state.cloudStreamSource="pelisflix";void loadCloudStreamPage(true);return;}
      if(button.dataset.cloudPage){state.cloudStreamPage=button.dataset.cloudPage==="next"?state.cloudStreamPage+1:Math.max(1,state.cloudStreamPage-1);void loadCloudStreamPage(false);return;}
      if(button.hasAttribute("data-cloud-retry")){void loadCloudStreamPage(true);return;}
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleXuperFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){
        disposeYouTubePlayer();state.playerKind="";state.playerVisible=false;state.livePlaying=null;
        if(window.mediaChafaTV)void window.mediaChafaTV.stop();
        render();return;
      }
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const list=state.providerLive.concat(state.m3uLive);const item=list[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
      if(button.hasAttribute("data-detail-back")||button.hasAttribute("data-detail-close")){state.detail=null;const p=$("xcat-detail");if(p)p.classList.add("hidden");return;}
      if(button.hasAttribute("data-detail-fav")){
        const key=itemKey(state.detail);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderDetail();return;
      }
      if(button.hasAttribute("data-play-detail")){void playDetail(state.detail);return;}
      if(button.dataset.playEpisode){
        const ep=Object.values(state.seriesInfo&&state.seriesInfo.episodes||{}).flat().find(x=>String(x.id)===String(button.dataset.playEpisode));
        if(ep)void playEpisode(state.detail,ep);return;
      }
      if(button.hasAttribute("data-reload")){void loadCatalogs(true);return;}
    });
    root.addEventListener("submit",event=>{
      if(event.target.id==="xcat-xtream-form"){event.preventDefault();void connectXtream();}
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void bindM3uUrl();}
      if(event.target.id==="xcat-cloudstream-search-form"){
        event.preventDefault();
        state.cloudStreamQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamPage(true);
      }
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-m3u-file")void bindM3uFile(event.target);
      if(event.target.id==="xcat-season"){state.season=event.target.value;renderDetail();}
    });
  }
  async function bindM3uUrl() {
    const url=safeHttp($("xcat-m3u-url").value.trim());if(!url)return sourceError("Ingresá una URL HTTP o HTTPS válida.");
    try{
      const response=await fetch(url,{mode:"cors",credentials:"omit",cache:"no-store"});
      if(!response.ok)throw new Error("El servidor respondió HTTP "+response.status+".");
      const text=await response.text();if(text.length>8*1024*1024)throw new Error("La lista supera el límite de 8 MB.");
      importM3U(text,new URL(url).hostname,url);closeSource();
    }catch(error){sourceError((error.message||"No se pudo cargar la lista.")+" El proveedor debe habilitar CORS.");}
  }
  async function bindM3uFile(input) {
    const file=input.files&&input.files[0];input.value="";if(!file)return;
    if(file.size>8*1024*1024)return sourceError("El archivo supera el límite de 8 MB.");
    try{importM3U(await file.text(),file.name,null);closeSource();}catch(error){sourceError(error.message||"No se pudo leer la lista.");}
  }
  function bindInputs() {
    const search=$("xcat-search");
    if(search)search.addEventListener("input",()=>{
      state.query=search.value;clearTimeout(state.searchTimer);
      if(state.query.trim().length>=2){
        state.screen="search";state.searchMovies=[];state.searchSeries=[];renderContentOnly();
        state.searchTimer=setTimeout(()=>void runSearch(state.query.trim()),400);
      }else{state.searchMovies=[];state.searchSeries=[];state.screen="home";renderContentOnly();}
    });
    const genre=$("xcat-genre");
    if(genre)genre.addEventListener("change",()=>{state.genre=genre.value;renderContentOnly();});
  }
  function showSource() {
    const sheet=$("xcat-source-sheet");if(sheet){sheet.classList.remove("hidden");bindSourceForms();}
  }
  function closeSource(){const sheet=$("xcat-source-sheet");if(sheet)sheet.classList.add("hidden");}
  function sourceError(message){const node=$("xcat-source-error");if(node)node.textContent=message;setStatus(message);}
  function bindSourceForms(){
    root.querySelectorAll("[data-close-source]").forEach(node=>{if(!node.dataset.bound){node.dataset.bound="1";node.addEventListener("click",closeSource);}});
  }
  function bindRoot() {
    root.addEventListener("click",event=>{
      event.stopPropagation();
      const button=event.target.closest("button");if(!button)return;
      if(button.hasAttribute("data-player-surface")) {
        const frame=$("xcat-player-frame");
        if(frame&&!frame.classList.contains("xcat-controls-visible"))showPlayerControls();
        else if(state.playerPaused)togglePlayerPlayback();
        else showPlayerControls();
        return;
      }
      if(button.dataset.playerAction==="toggle"){togglePlayerPlayback();return;}
      if(button.dataset.playerAction==="mute"){togglePlayerMute();return;}
      if(button.hasAttribute("data-player-fullscreen")){void togglePlayerFullscreen();return;}
      if(button.dataset.systemAction){
        const action=button.dataset.systemAction;
        if(action==="clock"){setStatus(new Intl.DateTimeFormat("es-AR",{dateStyle:"full"}).format(new Date()));return;}
        if(action==="profile"){setStatus("Sesión local de knmollpy.");return;}
        if(action==="notifications"){setStatus("No hay notificaciones nuevas.");return;}
        if(action==="accessibility"){
          const enabled=root.classList.toggle("xcat-accessibility");
          button.setAttribute("aria-pressed",String(enabled));
          setStatus(enabled?"Accesibilidad activada: controles y textos ampliados.":"Accesibilidad desactivada.");
          return;
        }
        if(action==="exit"){
          exitToMediaChafa(event);
          return;
        }
      }
      if(button.dataset.userMediaPlay) {
        const item=state.userMedia.find(entry=>entry.id===button.dataset.userMediaPlay);
        if(item)void playUserMedia(item);
        return;
      }
      if(button.dataset.userMediaRemove) {
        state.userMedia=state.userMedia.filter(entry=>entry.id!==button.dataset.userMediaRemove);
        saveUserMedia();renderContentOnly();setStatus("Enlace eliminado de tu biblioteca local.");return;
      }
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.tvChannel){
        const channel=argentinaChannels().find(item=>String(item.id)===String(button.dataset.tvChannel));
        if(channel)void playLive(channel);return;
      }
      if(button.dataset.loadArgentina){void loadArgentinaPlaylist(button.dataset.loadArgentina);return;}
      if(button.dataset.cloudOpen){const item=findCloudCatalogItem(button.dataset.cloudOpen);if(item)void openDetail(item);return;}
      if(button.dataset.cloudPlay){const item=findCloudCatalogItem(button.dataset.cloudPlay);if(item&&item.freeVideoId){if(item.type==="movie")enterPlaybackFullscreen();startOfficialPlayback(item);}else if(item)void openDetail(item);return;}
      if(button.dataset.xcsSource){state.cloudStreamSource=button.dataset.xcsSource;renderContentOnly();return;}
      if(button.dataset.cloudTab){state.cloudStreamTab=button.dataset.cloudTab;state.cloudStreamSource="pelisflix";void loadCloudStreamPage(true);return;}
      if(button.dataset.cloudPage){state.cloudStreamPage=button.dataset.cloudPage==="next"?state.cloudStreamPage+1:Math.max(1,state.cloudStreamPage-1);void loadCloudStreamPage(false);return;}
      if(button.hasAttribute("data-cloud-retry")){void loadCloudStreamPage(true);return;}
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleXuperFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){stopCurrentPlayback();return;}
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const list=state.providerLive.concat(state.m3uLive);const item=list[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
      if(button.hasAttribute("data-detail-back")||button.hasAttribute("data-detail-close")){state.detail=null;const p=$("xcat-detail");if(p)p.classList.add("hidden");return;}
      if(button.hasAttribute("data-detail-fav")){
        const key=itemKey(state.detail);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderDetail();return;
      }
      if(button.hasAttribute("data-play-detail")){
        if(state.detail&&state.detail.type!=="series")enterPlaybackFullscreen();
        void playDetail(state.detail);return;
      }
      if(button.dataset.playEpisode){
        const ep=Object.values(state.seriesInfo&&state.seriesInfo.episodes||{}).flat().find(x=>String(x.id)===String(button.dataset.playEpisode));
        if(ep){enterPlaybackFullscreen();void playEpisode(state.detail,ep);}return;
      }
      if(button.hasAttribute("data-reload")){void loadCatalogs(true);return;}
    });
    root.addEventListener("submit",event=>{
      if(event.target.id==="xcat-user-media-form"){event.preventDefault();addUserMedia(event.target);return;}
      if(event.target.id==="xcat-xtream-form"){event.preventDefault();void connectXtream();}
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void bindM3uUrl();}
      if(event.target.id==="xcat-cloudstream-search-form"){
        event.preventDefault();
        state.cloudStreamQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamPage(true);
      }
    });
    root.addEventListener("input",event=>{
      if(event.target.id==="xcat-player-seek"){seekPlayer(event.target.value);return;}
      if(event.target.id==="xcat-player-volume"){setPlayerVolume(event.target.value);return;}
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-m3u-file")void bindM3uFile(event.target);
      if(event.target.id==="xcat-season"){state.season=event.target.value;renderDetail();return;}
      if(event.target.id==="xcat-detail-audio"){state.detailPrefs.audio=event.target.value;return;}
      if(event.target.id==="xcat-detail-subtitles"){state.detailPrefs.subtitles=event.target.value;return;}
      if(event.target.id==="xcat-detail-buffer"){state.detailPrefs.buffer=event.target.value;return;}
    });
  }
  function renderDetail() {
    const panel=$("xcat-detail");if(!panel)return;
    if(!state.detail){panel.classList.add("hidden");panel.innerHTML="";return;}
    const item=state.detail,bg=item.backdrop||item.poster,fav=state.favorites.has(itemKey(item));
    const pelisflixDirect=Boolean(item.pelisflixSlug&&(item.servers||[]).some(server=>server.direct));
    const available=Boolean(item.providerData||item.freeVideoId||pelisflixDirect);
    const prefs=state.detailPrefs||{audio:"auto",subtitles:"auto",buffer:"balanced"};
    const kicker=item.pelisflixSlug?"PELÍCULA · PELICULASFLIX":(item.type==="series"?"SERIE":"PELÍCULA")+
      (item.freeVideoId?" · CANAL OFICIAL":(item.providerData?" · EN TU FUENTE":" · FICHA"));
    const meta=[item.year,item.rating?"★ "+item.rating:"",item.runtime,item.language].filter(Boolean);
    const play=(item.type==="series"&&!item.freeVideoId)
      ? '<span class="xcat-detail-hint">Elegí una temporada y un episodio para reproducir.</span>'
      : (available
        ? '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>'
        : (item.pelisflixSlug
          ? '<button class="xcat-secondary" type="button" disabled>Servidor no disponible en navegador</button>'
          : '<button class="xcat-secondary" type="button" disabled>Conectá una fuente con este contenido</button>'));
    let episodesHtml="";
    if(item.type==="series"&&!item.freeVideoId) {
      const episodes=state.seriesInfo&&state.seriesInfo.episodes||{};
      const seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodesHtml=seasons.length
        ? '<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Temporada y episodios</h3><select id="xcat-season" class="xcat-select" aria-label="Elegir temporada">'+
          seasons.map(season=>'<option value="'+esc(season)+'"'+(String(season)===String(state.season)?" selected":"")+'>'+'Temporada '+esc(season)+'</option>').join("")+
          '</select></div><div class="xcat-episode-list">'+list.map((ep,index)=>
            '<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||index+1)))+'</strong><small>'+
            esc(ep.info&&(ep.info.plot||ep.info.duration)||ep.duration||"Episodio disponible en la fuente")+
            '</small></div><button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Reproducir</button></article>'
          ).join("")+'</div></section>'
        : '<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3></div><p class="xcat-detail-muted">'+
          (state.detailBusy?"Cargando temporadas y episodios…":"La fuente no entregó temporadas para esta serie.")+
          '</p></section>';
    }
    const audioValue=["auto","es","es-419","original"].includes(prefs.audio)?prefs.audio:"auto";
    const subtitleValue=["auto","es","off"].includes(prefs.subtitles)?prefs.subtitles:"auto";
    const bufferValue=["balanced","compatibility","light"].includes(prefs.buffer)?prefs.buffer:"balanced";
    const optionsHtml='<section class="xcat-playback-settings"><div class="xcat-settings-head"><h3>Opciones de reproducción</h3><small>Preferencias para este título</small></div>'+
      '<div class="xcat-settings-grid">'+
      '<label>Audio<select id="xcat-detail-audio"><option value="auto"'+(audioValue==="auto"?" selected":"")+'>Automático</option><option value="es"'+(audioValue==="es"?" selected":"")+'>Español</option><option value="es-419"'+(audioValue==="es-419"?" selected":"")+'>Español latino</option><option value="original"'+(audioValue==="original"?" selected":"")+'>Audio original</option></select></label>'+
      '<label>Subtítulos<select id="xcat-detail-subtitles"><option value="auto"'+(subtitleValue==="auto"?" selected":"")+'>Automáticos</option><option value="es"'+(subtitleValue==="es"?" selected":"")+'>Español</option><option value="off"'+(subtitleValue==="off"?" selected":"")+'>Desactivados</option></select></label>'+
      '<label>Buffer<select id="xcat-detail-buffer"><option value="balanced"'+(bufferValue==="balanced"?" selected":"")+'>Equilibrado</option><option value="compatibility"'+(bufferValue==="compatibility"?" selected":"")+'>Más estabilidad</option><option value="light"'+(bufferValue==="light"?" selected":"")+'>Modo ligero</option></select></label>'+
      '</div><small class="xcat-settings-note">El audio y los subtítulos solo se pueden cambiar si la fuente publica esas pistas. En videos oficiales, los controles propios del reproductor manejan el idioma y la carga.</small></section>';
    const facts='<div class="xcat-detail-facts">'+
      fact("Año",item.year)+fact("Duración",item.runtime)+fact("Calificación",item.rating)+
      fact("Idioma informado",item.language)+fact("Géneros",(item.genres||[]).join(", "))+
      fact("Fuente",item.sourceName||item.source||state.sourceLabel)+'</div>';
    const note=item.pelisflixSlug
      ? (pelisflixDirect?"Esta ficha ofrece una fuente directa compatible.":"La ficha usa un servidor externo; solo se reproducirá si devuelve un enlace compatible con el navegador.")
      : (item.freeVideoId
        ? "Reproducción desde el canal oficial "+(item.sourceName||"YouTube")+". Las pistas disponibles dependen del video."
        : (available?"Fuente conectada: "+state.sourceLabel:"Ficha informativa. Necesitás una fuente con permiso de reproducción."));
    panel.innerHTML=
      '<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver</button><button class="xcat-icon-button" type="button" data-detail-close aria-label="Cerrar ficha">×</button></div>'+
      '<section class="xcat-detail-hero">'+
      (bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+kicker+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+meta.map(value=>'<span>'+esc(value)+'</span>').join("")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando información…":"No hay una sinopsis disponible."))+'</p>'+
      '<div class="xcat-detail-actions"><button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></section>'+
      '<section class="xcat-detail-side">'+(state.detailBusy?'<div class="xcat-detail-loading">Cargando ficha y datos de reproducción…</div>':"")+
      (state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      facts+optionsHtml+'<div class="xcat-detail-play">'+play+'</div>'+episodesHtml+'<div class="xcat-detail-foot">'+esc(note)+'</div></section>';
    panel.classList.remove("hidden");
  }
  function init() {
    window.mediaChafaXuperTV = {
      setActive(active) {
        state.active=Boolean(active);
        if(!state.active) {
          if(state.youtubeIframe)sendYouTubeCommand("pauseVideo",[]);
          const video=$("xt-video");if(video&&!video.paused)video.pause();
          return;
        }
        if(!state.defaultChannelStarted&&state.screen==="live") {
          state.defaultChannelStarted=true;
          void playLive(ARGENTINA_CHANNELS[0]);
          return;
        }
        if(state.youtubeIframe)sendYouTubeCommand("playVideo",[]);
        else {
          const video=$("xt-video");
          if(video)void video.play().catch(()=>{});
        }
      },
      getDefaultChannel() { return ARGENTINA_CHANNELS[0]; }
    };
    bindYouTubeMessages();
    renderShell();
    startSystemStatus();
    bindRoot();
    document.addEventListener("fullscreenchange",()=>{syncFullscreenButton();if(document.fullscreenElement!==root&&!state.playbackImmersive){try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}}});
    document.addEventListener("keydown",event=>{
      if(event.key!=="Escape"&&event.key!=="Backspace")return;
      if(event.target&&/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName))return;
      const frame=$("xcat-player-frame");
      if(frame&&frame.classList.contains("is-player-expanded")){
        event.preventDefault();event.stopImmediatePropagation();frame.classList.remove("is-player-expanded");return;
      }
      if(document.fullscreenElement)return;
      if(state.playerVisible){event.preventDefault();event.stopImmediatePropagation();stopCurrentPlayback();}
    },true);
    window.addEventListener("popstate",()=>{
      const frame=$("xcat-player-frame");
      if(frame&&frame.classList.contains("is-player-expanded")){
        frame.classList.remove("is-player-expanded");
        try{history.pushState({mediaChafaXuperPlayback:true},"",location.href);state.playbackHistoryActive=true;}catch(_error){}
        return;
      }
      if(state.playbackHistoryActive){state.playbackHistoryActive=false;stopCurrentPlayback();return;}
      if(state.playbackImmersive)setStatus("La reproducción sigue dentro de Xuper TV.");
    });
    bindSourceForms();
    if(window.mediaChafaTV&&window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
    if(!state.catalogReady)void loadCatalogs();
    // La lista argentina se carga sola al abrir XuperTV; el selector permite cambiar de región/categoría.
    if(!state.m3uLive.length&&!state.iptvLoading)void loadArgentinaPlaylist("argentina");
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();