(() => {
  "use strict";
  const root = document.getElementById("xupertv-root");
  if (!root) return;
  const $ = (id) => document.getElementById(id);
  const CINEMETA = "https://v3-cinemeta.strem.io";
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
  const state = {
    screen:"home", movies:[], series:[], searchMovies:[], searchSeries:[],
    providerMovies:[], providerSeries:[], providerLive:[], m3uMovies:[], m3uSeries:[], m3uLive:[],
    favorites:new Set(readFavorites()), query:"", genre:"all", detail:null, detailBusy:false,
    detailError:"", seriesInfo:null, season:"", xtream:null, sourceLabel:"",
    catalogReady:false, catalogBusy:false, catalogError:"", playerVisible:false,
    livePlaying:null, searchTimer:null,
    cloudPlugins:[],cloudPluginsReady:false,cloudPluginsBusy:false,cloudPluginsError:"",
    cloudArchiveItems:[],cloudArchiveQuery:"",cloudArchiveLanguage:"es",cloudArchivePage:1,
    cloudArchiveTotal:0,cloudArchiveBusy:false,cloudArchiveReady:false,cloudArchiveError:""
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
  function setStatus(message) {const node=$("xcat-status-top");if(node)node.textContent=message||"";}
  function setScreen(screen) {
    state.screen=screen;state.detail=null;state.genre="all";render();
    if(screen==="cloudstream"){
      void loadCloudStreamPlugins();
      if(!state.cloudArchiveReady)void loadCloudStreamArchive(true);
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
  function renderLive() {
    const items=state.providerLive.concat(state.m3uLive);
    if(!items.length)return '<div class="xcat-empty"><strong>TV en vivo</strong><p>Conectá un servidor o importá una lista M3U para ver canales.</p><button class="xcat-primary" type="button" data-open-source>Conectar fuente</button></div>';
    return '<div class="xcat-page-head"><div><span class="xcat-kicker">TELEVISIÓN EN VIVO</span><h2>Canales</h2><p>'+items.length+' canales de tus fuentes</p></div></div>'+
      '<div class="xcat-live-grid">'+items.map((c,i)=>'<button class="xcat-live-card" type="button" data-live-index="'+i+'">'+
      (c.poster?'<img src="'+esc(c.poster)+'" alt="" loading="lazy">':'<span>TV</span>')+'<strong>'+esc(c.title)+'</strong><small>'+esc(c.group||"En vivo")+'</small></button>').join("")+'</div>';
  }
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
  const CLOUDSTREAM_REPO_MANIFEST="https://raw.githubusercontent.com/recloudstream/extensions/master/repo.json";
  const CLOUDSTREAM_OFFICIAL_REPO="https://github.com/recloudstream/extensions";

  function csFirst(value) {
    return Array.isArray(value)?(value[0]||""):String(value||"");
  }
  function cloudStreamPluginTitle(plugin) {
    const names={DailymotionProvider:"Dailymotion",InternetArchiveProvider:"Internet Archive",InvidiousProvider:"Invidious",TwitchProvider:"Twitch",YoutubeProvider:"YouTube"};
    return names[plugin&&plugin.internalName]||String(plugin&&plugin.name||plugin&&plugin.internalName||"Extensión oficial");
  }
  function cloudStreamPluginCard(plugin) {
    const name=cloudStreamPluginTitle(plugin);
    const version=plugin&&plugin.version?" · v"+esc(plugin.version):"";
    const description=String(plugin&&plugin.description||"Extensión del repositorio oficial de CloudStream.");
    return '<article class="xcs-plugin-card"><div class="xcs-plugin-top"><span class="xcs-plugin-mark">CS</span><div><strong>'+esc(name)+'</strong><small>Repositorio oficial'+version+'</small></div></div>'+
      '<p>'+esc(description)+'</p><a href="'+esc(CLOUDSTREAM_OFFICIAL_REPO)+'" target="_blank" rel="noopener noreferrer">Ver proyecto oficial ↗</a></article>';
  }
  async function loadCloudStreamPlugins(force) {
    if(state.cloudPluginsBusy||(state.cloudPluginsReady&&!force))return;
    state.cloudPluginsBusy=true;state.cloudPluginsError="";
    try {
      const manifest=await fetchJson(CLOUDSTREAM_REPO_MANIFEST);
      const lists=Array.isArray(manifest.pluginLists)?manifest.pluginLists:[];
      if(!lists.length)throw new Error("El manifiesto oficial no incluye listas de extensiones.");
      const outputs=await Promise.all(lists.map(url=>fetchJson(url)));
      state.cloudPlugins=outputs.flatMap(x=>Array.isArray(x)?x:[]).filter(plugin=>plugin&&plugin.internalName);
      state.cloudPluginsReady=true;
      if(!state.cloudPlugins.length)throw new Error("El repositorio oficial no devolvió extensiones.");
    } catch(error) {
      state.cloudPluginsError=error&&error.message?error.message:"No se pudo consultar el repositorio oficial.";
    } finally {
      state.cloudPluginsBusy=false;
      if(state.screen==="cloudstream")renderContentOnly();
    }
  }
  function cloudStreamLicenseUrl(value) {
    const url=csFirst(value).trim();
    return /^https?:\/\//i.test(url)?url:"";
  }
  function isCloudStreamOpenLicense(value) {
    const url=cloudStreamLicenseUrl(value).toLowerCase();
    return /creativecommons\.org\/licenses\/(by|by-sa|by-nc|by-nc-sa|by-nd|by-nc-nd)\//.test(url)||
      /creativecommons\.org\/publicdomain\/(zero|mark)\//.test(url);
  }
  function cloudStreamLicenseLabel(value) {
    const url=cloudStreamLicenseUrl(value).toLowerCase();
    if(url.includes("/publicdomain/zero/"))return "CC0 · Dominio público";
    if(url.includes("/publicdomain/mark/"))return "Public Domain Mark";
    const match=url.match(/\/licenses\/(by(?:-nc)?(?:-sa|-nd)?)(?:\/|$)([^/?#]*)/);
    if(match)return "CC "+match[1].toUpperCase()+(match[2]?" "+match[2]:"");
    return "Licencia abierta declarada";
  }
  function cloudStreamArchiveCard(item) {
    const image=item.poster?'<img src="'+esc(item.poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<div class="xcs-poster-placeholder">▶</div>';
    const meta=[item.year,item.language].filter(Boolean).join(" · ");
    return '<article class="xcs-archive-card"><div class="xcs-archive-poster">'+image+'</div><div class="xcs-archive-copy"><strong>'+esc(item.title)+'</strong>'+
      '<small>'+esc(meta||"Película · Internet Archive")+'</small><span class="xcs-license">'+esc(item.licenseLabel)+'</span>'+
      '<button class="xcat-primary" type="button" data-ia-play="'+esc(item.id)+'" data-ia-title="'+esc(item.title)+'">▶ Reproducir</button>'+
      '<a href="'+esc(item.pageUrl)+'" target="_blank" rel="noopener noreferrer">Ficha y licencia ↗</a></div></article>';
  }
  function renderCloudStreamPage() {
    const pluginLoading=state.cloudPluginsBusy?'<div class="xcs-muted">Consultando el repositorio oficial…</div>':"";
    const pluginError=state.cloudPluginsError?'<div class="xcs-warning">'+esc(state.cloudPluginsError)+'</div>':"";
    const pluginCards=state.cloudPlugins.length?state.cloudPlugins.map(cloudStreamPluginCard).join(""):pluginLoading||pluginError||
      '<div class="xcs-muted">Cargando las extensiones del repositorio oficial…</div>';
    const items=state.cloudArchiveItems;
    const archiveBody=state.cloudArchiveBusy?'<div class="xcat-loading"><span class="xcat-spinner"></span><strong>Buscando en Internet Archive…</strong><small>Filtrando películas con licencias Creative Commons o de dominio público.</small></div>':
      state.cloudArchiveError?'<div class="xcat-empty"><strong>No pudimos consultar Internet Archive.</strong><p>'+esc(state.cloudArchiveError)+'</p><button class="xcat-secondary" type="button" data-cloudstream-reload>Reintentar</button></div>':
      items.length?'<div class="xcs-archive-grid">'+items.map(cloudStreamArchiveCard).join("")+'</div>':
      '<div class="xcat-empty"><strong>No encontramos películas con esos filtros.</strong><p>Probá otro título o cambiá el idioma a “Todos”. El archivo depende de los metadatos y licencias declarados por cada publicación.</p></div>';
    const pages=Math.max(1,Math.ceil(state.cloudArchiveTotal/20));
    const pagination=items.length?'<div class="xcs-pagination"><button class="xcat-secondary" type="button" data-ia-page="prev" '+(state.cloudArchivePage<=1?"disabled":"")+'>← Anterior</button><span>Página '+state.cloudArchivePage+' de '+pages+'</span><button class="xcat-secondary" type="button" data-ia-page="next" '+(state.cloudArchivePage>=pages?"disabled":"")+'>Siguiente →</button></div>':"";
    return '<section class="xcs-page"><header class="xcs-heading"><div><span class="xcat-kicker">FUENTES DEL PROYECTO</span><h2>CloudStream oficial</h2>'+
      '<p>Extensiones oficiales del equipo reCloudStream, consultadas desde su manifiesto público.</p></div><a href="'+CLOUDSTREAM_OFFICIAL_REPO+'" target="_blank" rel="noopener noreferrer">Repositorio oficial ↗</a></header>'+
      '<div class="xcs-note"><strong>Qué se integra:</strong> CloudStream distribuye extensiones, no una lista propia de películas. Sus complementos son para la app Android y no se pueden ejecutar como archivos de extensión dentro del navegador. Esta pantalla muestra las fuentes oficiales y adapta la biblioteca pública de Internet Archive.</div>'+
      '<div class="xcs-section-head"><div><h3>Extensiones del repositorio oficial</h3><small>'+state.cloudPlugins.length+' extensiones encontradas</small></div><button class="xcat-link-button" type="button" data-cloudstream-refresh>Actualizar</button></div>'+
      (pluginError?pluginError:"")+'<div class="xcs-plugin-grid">'+pluginCards+'</div>'+
      '<div class="xcs-section-head xcs-archive-head"><div><span class="xcat-kicker">INTERNET ARCHIVE · FUENTE OFICIAL</span><h3>Películas con licencia abierta</h3><small>Resultados de archive.org · solo Creative Commons y dominio público</small></div></div>'+
      '<form class="xcs-search" id="xcat-cloudstream-search-form"><input id="xcat-cloudstream-query" type="search" value="'+esc(state.cloudArchiveQuery)+'" placeholder="Buscar película, director o tema…">'+
      '<select id="xcat-cloudstream-language" class="xcat-select"><option value="es"'+(state.cloudArchiveLanguage==="es"?" selected":"")+'>Español</option><option value="all"'+(state.cloudArchiveLanguage==="all"?" selected":"")+'>Todos los idiomas</option></select>'+
      '<button class="xcat-primary" type="submit">Buscar</button></form>'+
      '<div class="xcs-results-meta">'+(state.cloudArchiveBusy?"Buscando…":(items.length+" películas encontradas en esta página · "+state.cloudArchiveTotal+" resultados indexados"))+'</div>'+
      archiveBody+pagination+
      '<p class="xcs-legal-foot">La licencia se muestra según los metadatos del publicador en Internet Archive; MediaChafa no certifica la titularidad de cada carga. Revisá la ficha y las condiciones antes de reutilizar o compartir un video.</p></section>';
  }
  async function loadCloudStreamArchive(resetPage) {
    if(state.cloudArchiveBusy)return;
    if(resetPage)state.cloudArchivePage=1;
    state.cloudArchiveBusy=true;state.cloudArchiveError="";
    if(state.screen==="cloudstream")renderContentOnly();
    try {
      const queryParts=["mediatype:movies","licenseurl:http*creativecommons.org*"];
      if(state.cloudArchiveLanguage==="es")queryParts.push("(language:Spanish OR language:spa OR language:es)");
      const term=String(state.cloudArchiveQuery||"").trim().replace(/[\x00-\x1F"\\]/g," ").replace(/\s+/g," ").slice(0,100);
      if(term)queryParts.push('title:"'+term+'"');
      const url=new URL("https://archive.org/advancedsearch.php");
      url.searchParams.set("q",queryParts.join(" AND "));
      ["identifier","title","year","date","language","licenseurl","description","creator","runtime"].forEach(field=>url.searchParams.append("fl[]",field));
      url.searchParams.append("sort[]","downloads desc");
      url.searchParams.set("rows","20");
      url.searchParams.set("page",String(state.cloudArchivePage));
      url.searchParams.set("output","json");
      const data=await fetchJson(url.href);
      const response=data&&data.response||{};
      const docs=Array.isArray(response.docs)?response.docs:[];
      state.cloudArchiveTotal=Number(response.numFound||0);
      state.cloudArchiveItems=docs.filter(item=>item&&item.identifier&&isCloudStreamOpenLicense(item.licenseurl)).map(item=>({
        id:String(item.identifier),title:String(csFirst(item.title)||item.identifier),
        year:String(csFirst(item.year||item.date)||""),
        language:String(csFirst(item.language)||""),
        description:String(csFirst(item.description)||""),
        licenseUrl:cloudStreamLicenseUrl(item.licenseurl),
        licenseLabel:cloudStreamLicenseLabel(item.licenseurl),
        poster:"https://archive.org/services/img/"+encodeURIComponent(item.identifier),
        pageUrl:"https://archive.org/details/"+encodeURIComponent(item.identifier)
      }));
      state.cloudArchiveReady=true;
    } catch(error) {
      state.cloudArchiveError=error&&error.message?error.message:"Internet Archive no respondió.";
    } finally {
      state.cloudArchiveBusy=false;
      if(state.screen==="cloudstream")renderContentOnly();
    }
  }
  async function playCloudStreamArchive(id,title) {
    try {
      setStatus("Comprobando la licencia y buscando el archivo de video…");
      const data=await fetchJson("https://archive.org/metadata/"+encodeURIComponent(id));
      const metadata=data&&data.metadata||{};
      if(!isCloudStreamOpenLicense(metadata.licenseurl))throw new Error("Este elemento no declara una licencia Creative Commons reconocida o dominio público.");
      const files=Array.isArray(data.files)?data.files:[];
      const playable=files.filter(file=>{
        const name=String(file.name||"");
        return /\.(mp4|m4v|webm|ogv|ogg|mov)$/i.test(name)&&!file.private&&String(file.source||"").toLowerCase()!=="metadata";
      }).sort((a,b)=>{
        const rank=file=>/\.mp4$/i.test(file.name)?0:/\.webm$/i.test(file.name)?1:/\.m4v$/i.test(file.name)?2:3;
        return rank(a)-rank(b);
      });
      if(!playable.length)throw new Error("La publicación no contiene un MP4/WebM reproducible directamente.");
      const filename=String(playable[0].name).split("/").map(encodeURIComponent).join("/");
      const url="https://archive.org/download/"+encodeURIComponent(id)+"/"+filename;
      state.sourceLabel="CloudStream · Internet Archive";
      await startPlayback(url,title||String(metadata.title||id),"Internet Archive · "+cloudStreamLicenseLabel(metadata.licenseurl));
    } catch(error) {
      setStatus(error&&error.message?error.message:"No se pudo preparar este video desde Internet Archive.");
    }
  }

  function renderPlayer() {
    return '<section class="xcat-player'+(state.playerVisible?"":" hidden")+'" id="xcat-player"><div class="xcat-player-heading"><div><span class="xcat-kicker">REPRODUCIENDO</span><strong id="xcat-player-title">Contenido</strong></div>'+
      '<button class="xcat-icon-button" type="button" data-close-player>×</button></div><div class="xcat-player-frame"><video id="xt-video" controls playsinline preload="none" controlslist="nodownload"></video></div>'+
      '<div class="xcat-track-controls" id="xcat-track-controls" hidden></div>'+
      '<div class="xcat-player-status" id="xt-status">Preparando reproducción…</div><div class="xcat-player-extra"><strong id="xt-now-title">Contenido</strong><small id="xt-now-subtitle">Fuente conectada</small></div></section>';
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
    const tabs=[["home","⌂","Inicio"],["movies","▣","Películas"],["series","▤","Series"],["mylist","♡","Mi lista"],["live","◉","TV"]];
    root.innerHTML='<div class="xcat-app"><header class="xcat-header"><div class="xcat-brand"><span class="xcat-brand-mark">XT</span><div><strong>XuperTV</strong><small>Películas · Series · TV</small></div></div>'+
      '<div class="xcat-header-actions"><label class="xcat-search-wrap"><span>⌕</span><input id="xcat-search" type="search" placeholder="Buscar películas y series…" autocomplete="off"></label>'+
      '<button class="xcat-secondary xcat-connect-button" type="button" data-open-source>＋ Fuente</button><button class="xcat-secondary xcat-fullscreen-button" id="xcat-fullscreen-button" type="button" data-toggle-fullscreen aria-pressed="false">⛶ Horizontal</button></div></header>'+
      '<div class="xcat-subnav"><button type="button" data-go-screen="anime" class="'+(state.screen==="anime"?"active":"")+'">Anime</button><button type="button" data-go-screen="kids" class="'+(state.screen==="kids"?"active":"")+'">Infantil</button><button type="button" data-go-screen="free" class="'+(state.screen==="free"?"active":"")+'">Gratis</button><button type="button" data-go-screen="cloudstream" class="'+(state.screen==="cloudstream"?"active":"")+'">CloudStream</button>'+
      '<span class="xcat-source-status" id="xcat-source-status">'+esc(state.xtream?state.sourceLabel:"Catálogo")+'</span></div>'+
      renderPlayer()+'<main class="xcat-main"><div class="xcat-status" id="xcat-status-top"></div><div id="xcat-content">'+renderContent()+'</div>'+
      '<footer class="xcat-footer">Catálogo gratuito integrado desde canales oficiales · También podés usar tus propias fuentes autorizadas.</footer></main>'+
      '<nav class="xcat-bottom-nav" aria-label="Navegación">'+tabs.map(t=>'<button type="button" data-go-screen="'+t[0]+'" class="'+(state.screen===t[0]?"active":"")+'"><span>'+t[1]+'</span><small>'+t[2]+'</small></button>').join("")+
      '</nav></div><section class="xcat-detail hidden" id="xcat-detail" aria-modal="true" role="dialog"></section>'+
      '<section class="xcat-sheet hidden" id="xcat-source-sheet" aria-modal="true" role="dialog">'+sourceForm()+'</section>'+hiddenPlayerNodes();
    bindInputs();
    syncFullscreenButton();
    if(!state.catalogReady&&!state.catalogBusy)void loadCatalogs();
    if(state.detail)renderDetail();
  }
  function render() { renderShell(); if(state.detail)renderDetail(); }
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
    render();setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
  }
  async function runSearch(query) {
    try {
      const result=await Promise.all([loadCinemeta("movie",query),loadCinemeta("series",query)]);
      if(norm(query)!==norm(state.query))return;
      state.searchMovies=result[0];state.searchSeries=result[1];renderContentOnly();
    } catch(error) {setStatus("No se completó la búsqueda: "+(error.message||error));}
  }
  function findItem(key) {
    return FREE_CATALOG.concat(mergeItems("movie"),mergeItems("series"),mergeItems("movie",state.searchMovies),mergeItems("series",state.searchSeries)).find(item=>itemKey(item)===key);
  }
  async function openDetail(item) {
    state.detail=item;state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";renderDetail();
    try {
      if(item.source==="Tu servidor"&&state.xtream&&item.providerData) {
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
    const hasSource=Boolean(item.providerData);
    let episodesHtml="";
    if(item.type==="series"&&state.seriesInfo) {
      const episodes=state.seriesInfo.episodes||{},seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodesHtml='<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3><select id="xcat-season" class="xcat-select">'+
        seasons.map(s=>'<option value="'+esc(s)+'"'+(String(s)===String(state.season)?" selected":"")+'>Temporada '+esc(s)+'</option>').join("")+
        '</select></div><div class="xcat-episode-list">'+list.map(ep=>'<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||"")))+'</strong><small>'+esc(ep.info&&(ep.info.plot||ep.info.duration)||"")+'</small></div>'+
        '<button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Ver</button></article>').join("")+'</div></section>';
    }
    const playButton=hasSource?'<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>':
      '<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>';
    panel.innerHTML='<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver al catálogo</button><button class="xcat-icon-button" type="button" data-detail-close>×</button></div>'+
      '<div class="xcat-detail-hero">'+(bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+(item.type==="series"?"SERIE":"PELÍCULA")+(hasSource?" · DISPONIBLE EN TU FUENTE":" · CATÁLOGO")+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.runtime?'<span>'+esc(item.runtime)+'</span>':"")+(item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,4).join(" · "))+'</span>':"")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando sinopsis y detalles…":"No hay una sinopsis disponible para este título."))+'</p><div class="xcat-detail-actions">'+playButton+
      '<button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></div>'+
      (state.detailBusy?'<div class="xcat-detail-loading">Cargando información…</div>':"")+(state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      '<div class="xcat-detail-facts">'+fact("Dirección",(item.director||[]).join(", "))+fact("Reparto",(item.cast||[]).slice(0,8).join(", "))+fact("Géneros",(item.genres||[]).join(", "))+'</div>'+
      episodesHtml+'<div class="xcat-detail-foot">'+(hasSource?"Fuente conectada: "+esc(state.sourceLabel):"Ficha informativa. Para reproducir, conectá tu servidor o importá una lista que incluya este contenido.")+'</div>';
    panel.classList.remove("hidden");
  }
  function startOfficialPlayback(item) {
    if(!item||!/^[-_a-zA-Z0-9]{11}$/.test(String(item.freeVideoId||"")))return setStatus("Este video oficial no tiene un identificador válido.");
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)void window.mediaChafaTV.stop();
    // Cerrar la ficha antes de reconstruir la interfaz; si queda activa tapa al reproductor.
    state.detail=null;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";
    state.playerVisible=true;render();
    const frame=root.querySelector(".xcat-player-frame");
    if(!frame)return setStatus("No se pudo abrir el reproductor.");
    const iframe=document.createElement("iframe");
    iframe.title=item.title;
    const embed=new URL("https://www.youtube.com/embed/"+encodeURIComponent(item.freeVideoId));
    embed.searchParams.set("autoplay","1");embed.searchParams.set("playsinline","1");embed.searchParams.set("controls","1");
    embed.searchParams.set("rel","0");embed.searchParams.set("hl","es");embed.searchParams.set("cc_lang_pref","es");
    embed.searchParams.set("enablejsapi","1");embed.searchParams.set("origin",location.origin);
    iframe.src=embed.href;
    iframe.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.allowFullscreen=true;
    iframe.referrerPolicy="strict-origin-when-cross-origin";
    iframe.loading="eager";
    iframe.className="xcat-official-embed";
    frame.replaceChildren(iframe);
    const heading=$("xcat-player-title");if(heading)heading.textContent=item.title;
    const now=$("xt-now-title");if(now)now.textContent=item.title;
    const sub=$("xt-now-subtitle");if(sub)sub.textContent=(item.language||"Español")+" · "+item.sourceName;
    const controls=$("xcat-track-controls");if(controls){controls.hidden=false;controls.innerHTML='<span class="xcat-track-label">Audio: '+esc(item.language||"Español")+'. Si el canal ofrece otros audios o subtítulos, elegilos desde ⚙ / CC dentro del reproductor.</span>';}
    const status=$("xt-status");if(status)status.textContent="Reproductor oficial cargado. Si no comienza solo, tocá ▶ dentro del video. Si el canal bloquea la inserción, no se puede forzar desde MediaChafa.";
    const player=$("xcat-player");if(player)player.scrollIntoView({behavior:"smooth",block:"start"});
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
    const button=$("xcat-fullscreen-button");
    if(button){button.textContent=active?"⤢ Salir":"⛶ Horizontal";button.setAttribute("aria-pressed",String(active));}
  }
  async function toggleXuperFullscreen() {
    if(document.fullscreenElement===root){
      try{await document.exitFullscreen();}catch(error){setStatus("No se pudo cerrar la pantalla completa.");}
      return;
    }
    if(!root.requestFullscreen){setStatus("Este navegador no permite pantalla completa. Girá el teléfono para usar XuperTV en horizontal.");return;}
    try{
      try{await root.requestFullscreen({navigationUI:"hide"});}
      catch(_error){await root.requestFullscreen();}
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.lock)await window.screen.orientation.lock("landscape");}catch(_error){}
    }catch(error){setStatus("No se pudo activar pantalla completa. Girá el teléfono para ver el catálogo en horizontal.");}
    syncFullscreenButton();
  }
  async function playDetail(item) {
    if(item&&item.freeVideoId)return startOfficialPlayback(item);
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
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    const url=state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext;
    return startPlayback(url,series.title+" · "+(episode.title||"Episodio"),"Serie");
  }
  async function playLive(channel) {
    if(channel.sourceType==="xtream"&&state.xtream) {
      const id=channel.providerData.stream_id;
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      const url=state.xtream.server+"/live/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext;
      state.livePlaying=channel;state.playerVisible=true;render();
      return startPlayback(url,channel.title,channel.group);
    }
    if(channel.providerData&&channel.providerData.url) {
      state.livePlaying=channel;state.playerVisible=true;render();
      return startPlayback(channel.providerData.url,channel.title,channel.group);
    }
  }
  async function startPlayback(url,title,group) {
    state.playerVisible=true;render();
    const titleNode=$("xcat-player-title");if(titleNode)titleNode.textContent=title;
    const subtitle=$("xt-now-subtitle");if(subtitle)subtitle.textContent=group+" · "+state.sourceLabel;
    const player=window.mediaChafaTV;
    if(!player||!player.playUrl)return setStatus("El reproductor todavía no está disponible.");
    try{await player.playUrl(url,title,group);}
    catch(error){setStatus(error.message||"No se pudo iniciar la reproducción.");}
    if($("xcat-player"))$("xcat-player").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function bindRoot() {
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");
      if(!button)return;
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleXuperFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){state.playerVisible=false;if(window.mediaChafaTV)void window.mediaChafaTV.stop();render();return;}
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const list=state.providerLive.concat(state.m3uLive);const item=list[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
      if(button.hasAttribute("data-detail-back")||button.hasAttribute("data-detail-close")){state.detail=null;const panel=$("xcat-detail");if(panel)panel.classList.add("hidden");return;}
      if(button.hasAttribute("data-detail-fav")){
        const key=itemKey(state.detail);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderDetail();return;
      }
      if(button.hasAttribute("data-play-detail")){void playDetail(state.detail);return;}
      if(button.dataset.playEpisode){
        const episodes=state.seriesInfo&&state.seriesInfo.episodes||{};
        const ep=Object.values(episodes).flat().find(x=>String(x.id)===String(button.dataset.playEpisode));
        if(ep)void playEpisode(state.detail,ep);return;
      }
      if(button.hasAttribute("data-reload")){void loadCatalogs(true);return;}
    });
    root.addEventListener("submit",event=>{
      if(event.target.id==="xcat-xtream-form"){event.preventDefault();void connectXtream();}
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void bindM3uUrl(event.target);}
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-m3u-file")void bindM3uFile(event.target);
      if(event.target.id==="xcat-cloudstream-language"){
        state.cloudArchiveLanguage=event.target.value;void loadCloudStreamArchive(true);
      }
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
    render();setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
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
    state.detail=item;state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";renderDetail();
    try{
      if(item.source==="Tu servidor"&&state.xtream&&item.providerData){
        if(item.type==="series"){
          const data=await xtreamGet("get_series_info",{series_id:item.providerData.providerId});
          state.seriesInfo=data||null;state.detail=enrichDetail(item,data&&data.info||{});
        }else{
          const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
          state.detail=enrichDetail(item,Object.assign({},data&&data.info||{},data&&data.movie_data||{}));
          state.detail.movieData=data&&data.movie_data||item.providerData;
        }
      }else if(item.imdbId){
        const data=await fetchJson(CINEMETA+"/meta/"+item.type+"/"+encodeURIComponent(item.imdbId)+".json");
        if(data&&data.meta)state.detail=Object.assign({},item,fromMeta(data.meta,item.type));
      }
      state.detailBusy=false;renderDetail();
    }catch(error){state.detailBusy=false;state.detailError=error.message||"No se pudo cargar la ficha.";renderDetail();}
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
    const item=state.detail,bg=item.backdrop||item.poster,fav=state.favorites.has(itemKey(item)),available=Boolean(item.providerData||item.freeVideoId);
    let episodeHtml="";
    if(item.type==="series"&&state.seriesInfo){
      const episodes=state.seriesInfo.episodes||{},seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodeHtml='<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3><select id="xcat-season" class="xcat-select">'+
        seasons.map(s=>'<option value="'+esc(s)+'"'+(String(s)===String(state.season)?" selected":"")+'>Temporada '+esc(s)+'</option>').join("")+
        '</select></div><div class="xcat-episode-list">'+list.map(ep=>'<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||"")))+'</strong><small>'+esc(ep.info&&(ep.info.plot||ep.info.duration)||"")+'</small></div>'+
        '<button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Ver</button></article>').join("")+'</div></section>';
    }
    const play=available?'<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>':'<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>';
    panel.innerHTML='<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver al catálogo</button><button class="xcat-icon-button" type="button" data-detail-close>×</button></div>'+
      '<div class="xcat-detail-hero">'+(bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+(item.type==="series"?"SERIE":"PELÍCULA")+(item.freeVideoId?" · GRATIS EN CANAL OFICIAL":(available?" · DISPONIBLE EN TU FUENTE":" · CATÁLOGO"))+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.runtime?'<span>'+esc(item.runtime)+'</span>':"")+(item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,4).join(" · "))+'</span>':"")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando sinopsis y detalles…":"No hay una sinopsis disponible para este título."))+'</p><div class="xcat-detail-actions">'+play+
      '<button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></div>'+
      (state.detailBusy?'<div class="xcat-detail-loading">Cargando información…</div>':"")+(state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      '<div class="xcat-detail-facts">'+fact("Dirección",(item.director||[]).join(", "))+fact("Reparto",(item.cast||[]).slice(0,8).join(", "))+fact("Géneros",(item.genres||[]).join(", "))+'</div>'+
      episodeHtml+'<div class="xcat-detail-foot">'+(item.freeVideoId?"Reproducción integrada desde el canal oficial "+esc(item.sourceName)+". Idioma: "+esc(item.language||"Español")+".":(available?"Fuente conectada: "+esc(state.sourceLabel):"Sin fuente de reproducción."))+'</div>';
    panel.classList.remove("hidden");
  }
  async function playDetail(item) {
    if(item&&item.freeVideoId)return startOfficialPlayback(item);
    if(!item.providerData){item=findSourceMatch(item);if(!item)return setStatus("Este título no aparece en las fuentes conectadas.");}
    if(item.providerData.url)return startPlayback(item.providerData.url,item.title,"Lista M3U");
    if(item.providerData.providerType==="movie"){
      const data=await xtreamGet("get_vod_info",{vod_id:item.providerData.providerId});
      const info=Object.assign({},data&&data.movie_data||{},data&&data.info||{});
      const id=info.stream_id||item.providerData.providerId,ext=String(info.container_extension||item.providerData.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      return startPlayback(state.xtream.server+"/movie/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext,item.title,"Película");
    }
  }
  function findSourceMatch(item) {
    const list=item.type==="series"?mergeItems("series"):mergeItems("movie");
    return list.find(x=>x.providerData&&norm(x.title)===norm(item.title))||null;
  }
  async function playEpisode(series,episode) {
    if(!state.xtream||!episode||!episode.id)return;
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    return startPlayback(state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext,
      series.title+" · "+(episode.title||"Episodio"),"Serie");
  }
  async function playLive(channel) {
    if(channel.sourceType==="xtream"&&state.xtream){
      const id=channel.providerData.stream_id,ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      state.livePlaying=channel;state.playerVisible=true;render();
      return startPlayback(state.xtream.server+"/live/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext,channel.title,channel.group);
    }
    if(channel.providerData&&channel.providerData.url){
      state.livePlaying=channel;state.playerVisible=true;render();return startPlayback(channel.providerData.url,channel.title,channel.group);
    }
  }
  async function startPlayback(url,title,group) {
    // La ficha es un modal de pantalla completa: cerrarla evita que cubra el video.
    state.detail=null;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";
    state.playerVisible=true;render();
    const heading=$("xcat-player-title");if(heading)heading.textContent=title;
    const sub=$("xt-now-subtitle");if(sub)sub.textContent=group+" · "+state.sourceLabel;
    if(!window.mediaChafaTV||!window.mediaChafaTV.playUrl)return setStatus("El reproductor todavía no está disponible.");
    try{
      if(window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
      await window.mediaChafaTV.playUrl(url,title,group);
      renderTrackControls();
    }catch(error){setStatus(error.message||"No se pudo iniciar la reproducción.");}
    if($("xcat-player"))$("xcat-player").scrollIntoView({behavior:"smooth",block:"start"});
  }
  function bindRoot() {
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");if(!button)return;
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.iaPlay){void playCloudStreamArchive(button.dataset.iaPlay,button.dataset.iaTitle||"Internet Archive");return;}
      if(button.dataset.iaPage){
        const maxPage=Math.max(1,Math.ceil(state.cloudArchiveTotal/20));
        state.cloudArchivePage=button.dataset.iaPage==="next"?Math.min(maxPage,state.cloudArchivePage+1):Math.max(1,state.cloudArchivePage-1);
        void loadCloudStreamArchive(false);return;
      }
      if(button.hasAttribute("data-cloudstream-reload")){void loadCloudStreamArchive(false);return;}
      if(button.hasAttribute("data-cloudstream-refresh")){state.cloudPluginsReady=false;void loadCloudStreamPlugins(true);return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){state.playerVisible=false;if(window.mediaChafaTV)void window.mediaChafaTV.stop();render();return;}
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const item=state.providerLive.concat(state.m3uLive)[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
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
        state.cloudArchiveQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamArchive(true);
      }
    });
    root.addEventListener("change",event=>{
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
  function bindRoot(){
    root.addEventListener("click",event=>{
      const button=event.target.closest("button");if(!button)return;
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.iaPlay){void playCloudStreamArchive(button.dataset.iaPlay,button.dataset.iaTitle||"Internet Archive");return;}
      if(button.dataset.iaPage){
        const maxPage=Math.max(1,Math.ceil(state.cloudArchiveTotal/20));
        state.cloudArchivePage=button.dataset.iaPage==="next"?Math.min(maxPage,state.cloudArchivePage+1):Math.max(1,state.cloudArchivePage-1);
        void loadCloudStreamArchive(false);return;
      }
      if(button.hasAttribute("data-cloudstream-reload")){void loadCloudStreamArchive(false);return;}
      if(button.hasAttribute("data-cloudstream-refresh")){state.cloudPluginsReady=false;void loadCloudStreamPlugins(true);return;}
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleXuperFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){state.playerVisible=false;if(window.mediaChafaTV)void window.mediaChafaTV.stop();render();return;}
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const item=state.providerLive.concat(state.m3uLive)[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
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
        state.cloudArchiveQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamArchive(true);
      }
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-m3u-file")void bindM3uFile(event.target);
      if(event.target.id==="xcat-cloudstream-language"){
        state.cloudArchiveLanguage=event.target.value;void loadCloudStreamArchive(true);
      }
      if(event.target.id==="xcat-season"){state.season=event.target.value;renderDetail();}
    });
  }
  function renderDetail() {
    const panel=$("xcat-detail");if(!panel)return;
    if(!state.detail){panel.classList.add("hidden");panel.innerHTML="";return;}
    const item=state.detail,bg=item.backdrop||item.poster,fav=state.favorites.has(itemKey(item)),available=Boolean(item.providerData||item.freeVideoId);
    let episodeHtml="";
    if(item.type==="series"&&state.seriesInfo){
      const episodes=state.seriesInfo.episodes||{},seasons=Object.keys(episodes).sort((a,b)=>Number(a)-Number(b));
      if(!state.season&&seasons.length)state.season=seasons[0];
      const list=Array.isArray(episodes[state.season])?episodes[state.season]:[];
      episodeHtml='<section class="xcat-episodes"><div class="xcat-episodes-head"><h3>Episodios</h3><select id="xcat-season" class="xcat-select">'+
        seasons.map(s=>'<option value="'+esc(s)+'"'+(String(s)===String(state.season)?" selected":"")+'>Temporada '+esc(s)+'</option>').join("")+
        '</select></div><div class="xcat-episode-list">'+list.map(ep=>'<article class="xcat-episode"><div><strong>'+esc(ep.title||ep.name||("Episodio "+(ep.episode_num||"")))+'</strong><small>'+esc(ep.info&&(ep.info.plot||ep.info.duration)||"")+'</small></div>'+
        '<button type="button" class="xcat-primary" data-play-episode="'+esc(ep.id)+'">▶ Ver</button></article>').join("")+'</div></section>';
    }
    const play=available?'<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>':'<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>';
    panel.innerHTML='<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Volver al catálogo</button><button class="xcat-icon-button" type="button" data-detail-close>×</button></div>'+
      '<div class="xcat-detail-hero">'+(bg?'<img class="xcat-detail-backdrop" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-detail-gradient"></div><div class="xcat-detail-info"><span class="xcat-kicker">'+(item.type==="series"?"SERIE":"PELÍCULA")+(item.freeVideoId?" · GRATIS EN CANAL OFICIAL":(available?" · DISPONIBLE EN TU FUENTE":" · CATÁLOGO"))+'</span>'+
      '<h2>'+esc(item.title)+'</h2><div class="xcat-detail-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.runtime?'<span>'+esc(item.runtime)+'</span>':"")+(item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,4).join(" · "))+'</span>':"")+'</div>'+
      '<p>'+esc(item.synopsis||(state.detailBusy?"Cargando sinopsis y detalles…":"No hay una sinopsis disponible para este título."))+'</p><div class="xcat-detail-actions">'+play+
      '<button class="xcat-secondary" type="button" data-detail-fav>'+(fav?"♥ En Mi lista":"＋ Mi lista")+'</button></div></div></div>'+
      (state.detailBusy?'<div class="xcat-detail-loading">Cargando información…</div>':"")+(state.detailError?'<div class="xcat-detail-loading">'+esc(state.detailError)+'</div>':"")+
      '<div class="xcat-detail-facts">'+fact("Dirección",(item.director||[]).join(", "))+fact("Reparto",(item.cast||[]).slice(0,8).join(", "))+fact("Géneros",(item.genres||[]).join(", "))+'</div>'+
      episodeHtml+'<div class="xcat-detail-foot">'+(item.freeVideoId?"Reproducción integrada desde el canal oficial "+esc(item.sourceName)+". Idioma: "+esc(item.language||"Español")+".":(available?"Fuente conectada: "+esc(state.sourceLabel):"Sin fuente de reproducción."))+'</div>';
    panel.classList.remove("hidden");
  }
  function init() {
    renderShell();
    bindRoot();
    document.addEventListener("fullscreenchange",()=>{syncFullscreenButton();if(document.fullscreenElement!==root){try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}}});
    bindSourceForms();
    if(window.mediaChafaTV&&window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
    if(!state.catalogReady)void loadCatalogs();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();