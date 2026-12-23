(() => {
  "use strict";
  const root = document.getElementById("xupertv-root");
  if (!root) return;
  const rootHomeMarker = document.createComment("xupertv-root-home");
  if (root.parentNode) root.parentNode.insertBefore(rootHomeMarker, root);
  const $ = (id) => document.getElementById(id);
  const systemClockFormatter = new Intl.DateTimeFormat("es-AR", {hour:"2-digit",minute:"2-digit",hour12:false});
  const CINEMETA = "https://v3-cinemeta.strem.io";
  const ACCOUNT_NOTES_API = "https://mediachafa-storage.nxmollpy.workers.dev/accounts";
  const GLOBAL_M3U_API = "/api/xupertv/zenplay-m3u";
  const XUPER_IPTV_API = "https://mediachafa-storage.nxmollpy.workers.dev/xupertv";
  const M3U_SOURCE_STORAGE_KEY = "mediachafa-zenplay-m3u-source";
  // Señales oficiales de emisión pública. Se reproducen dentro del mismo panel de ZenPlay.
  const ARGENTINA_CHANNELS = [
    {id:"tv-publica",title:"Televisión Pública",group:"Aire · YouTube oficial",channelId:"UCs231K71Bnu5295_x0MB5Pg",poster:"https://www.google.com/s2/favicons?domain=tvpublica.com.ar&sz=128",code:"TVP"},
    {id:"canal26",title:"Canal 26",group:"Noticias · YouTube oficial",channelId:"UCrpMfcQNog595v5gAS-oUsQ",poster:"https://www.google.com/s2/favicons?domain=canal26.com&sz=128",code:"26"},
    {id:"tn",title:"TN",group:"Noticias · YouTube oficial",channelId:"UCj6PcyLvpnIRT_2W_mwa9Aw",poster:"https://www.google.com/s2/favicons?domain=tn.com.ar&sz=128",code:"TN"},
    {id:"c5n",title:"C5N",group:"Noticias · YouTube oficial",channelId:"UCFgk2Q2mVO1BklRQhSv6p0w",poster:"https://www.google.com/s2/favicons?domain=c5n.com&sz=128",code:"C5N"},
    {id:"a24",title:"A24",group:"Noticias · YouTube oficial",channelId:"UCR9120YBAqMfntqgRTKmkjQ",poster:"https://www.google.com/s2/favicons?domain=a24.com&sz=128",code:"A24"},
    {id:"elnueve",title:"El Nueve",group:"Aire · YouTube oficial",channelId:"UCUT4NmGqjrVpKf2JyiS_bbA",poster:"https://www.google.com/s2/favicons?domain=elnueve.com.ar&sz=128",code:"9"},
    {id:"canal10cordoba",title:"Canal 10 Córdoba",group:"Córdoba · YouTube oficial",channelId:"UCUzonpa3XKurQVycdMY70XQ",poster:"https://www.google.com/s2/favicons?domain=unc.edu.ar&sz=128",code:"10"},
    {id:"unlp",title:"TV Universidad · UNLP",group:"La Plata · HLS con respaldo oficial",url:"https://stratus.stream.cespi.unlp.edu.ar/hls/tvunlp.m3u8",fallbackChannelId:"UCMcUSrZrK-n90EzjIpa9wxw",sourceLabel:"HLS · UNLP",poster:"https://www.google.com/s2/favicons?domain=unlp.edu.ar&sz=128",code:"UNLP"}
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
      id:"free-filmix-gorgo",type:"movie",category:"movie",title:"Gorgo (1961)",
      year:"1961",runtime:"1 h 16 min",genres:["Ciencia ficción","Terror","Aventura"],
      synopsis:"Película completa clásica publicada por el canal oficial FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"m2xmmRH1uIo"
    },
    {
      id:"free-filmix-al-sur-san-luis",type:"movie",category:"movie",title:"Al Sur de San Luis (1949)",
      year:"1949",runtime:"Película completa",genres:["Western","Drama"],
      synopsis:"Western clásico completo publicado por el canal oficial FILMIX en Español.",
      language:"Español",sourceName:"FILMIX en Español",freeVideoId:"LEoNFSCt3n4"
    },
    {
      id:"free-vespanol-last-gringos",type:"movie",category:"movie",title:"The Last Gringos (2021)",
      year:"2021",runtime:"1 h 15 min",genres:["Acción","Western"],
      synopsis:"Película completa doblada al español latino, publicada por el canal oficial V Español.",
      language:"Español latino",sourceName:"V Español",freeVideoId:"u0tLq5G3CTY"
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
  const hasPlayableSource = item => Boolean(item && (item.providerData || item.freeVideoId || item.animeProvider));
  const ANIME_PROVIDER_CACHE_KEY = "mediachafa-zenplay-anime-catalog-v1";
  const ANIME_PROVIDER_CACHE_MAX_AGE_MS = 30*24*60*60*1000;
  function readAnimeProviderCache() {
    try {
      const saved=JSON.parse(localStorage.getItem(ANIME_PROVIDER_CACHE_KEY)||"null");
      const savedAt=String(saved&&saved.savedAt||"");
      const age=Date.now()-Date.parse(savedAt);
      const allowed=new Set(["animeav1","henaojara","tioanime","latanime","porygonsubs"]);
      if(!saved||!Array.isArray(saved.items)||!Number.isFinite(age)||age<0||age>ANIME_PROVIDER_CACHE_MAX_AGE_MS)return {items:[],savedAt:""};
      return {items:saved.items.filter(item=>item&&allowed.has(String(item.animeProviderKey||""))&&item.id&&item.title&&item.animeProviderId),savedAt};
    } catch { return {items:[],savedAt:""}; }
  }
  function saveAnimeProviderCache(items) {
    const valid=(items||[]).filter(item=>item&&item.animeProvider&&item.animeProviderId&&item.title)
      .map(item=>({
        id:item.id,type:item.type,title:item.title,poster:item.poster||"",backdrop:item.backdrop||"",
        synopsis:item.synopsis||"",year:item.year||"",rating:item.rating||"",genres:Array.isArray(item.genres)?item.genres:[],
        runtime:item.runtime||"",director:[],cast:[],source:item.source||"",sourceName:item.sourceName||"",
        animeProvider:true,animeProviderId:item.animeProviderId,animeProviderKey:item.animeProviderKey,
        animeProviderLabel:item.animeProviderLabel,videos:[]
      }));
    if(!valid.length)return;
    try{localStorage.setItem(ANIME_PROVIDER_CACHE_KEY,JSON.stringify({savedAt:new Date().toISOString(),items:valid}));}catch{}
  }
  const savedAnimeProviderCatalog=readAnimeProviderCache();
  const ANIME_PROVIDER_BASE = "https://pigamer37.alwaysdata.net";
  const ANIME_PROVIDER_COMMON_GENRES = {
    "Acción":"accion","Aventura":"aventura","Comedia":"comedia","Drama":"drama",
    "Ciencia ficción":"ciencia-ficcion","Fantasía":"fantasia","Romance":"romance",
    "Terror":"terror","Misterio":"misterio","Deportes":"deportes","Magia":"magia",
    "Escolar":"escolares","Mecha":"mecha","Histórico":"historico","Militar":"militar",
    "Sobrenatural":"sobrenatural","Suspenso":"suspenso"
  };
  // PorygonSubs is enabled in the AnimES router; AnimeGratis is disabled there.
  const ANIME_PROVIDER_PORYGON_GENRES = {
    "Acción":"accion","Aventura":"aventura","Comedia":"comedia","Drama":"drama",
    "Ciencia ficción":"ciencia-ficcion","Fantasía":"fantasia","Romance":"romance",
    "Terror":"horror","Deportes":"deportes","Magia":"magia","Escolar":"escolares",
    "Mecha":"mecha","Militar":"militar","Misterio":"misterio","Sobrenatural":"sobrenatural"
  };
  const ANIME_PROVIDER_SOURCES = [
    {id:"animeav1",label:"AnimeAV1",pageSize:20,genreMap:ANIME_PROVIDER_COMMON_GENRES},
    {id:"henaojara",label:"Henaojara",pageSize:24,genreMap:ANIME_PROVIDER_COMMON_GENRES},
    {id:"tioanime",label:"TioAnime",pageSize:20,genreMap:ANIME_PROVIDER_COMMON_GENRES},
    {id:"latanime",label:"Latanime Latino",pageSize:30,genreMap:ANIME_PROVIDER_COMMON_GENRES},
    {id:"porygonsubs",label:"PorygonSubs",pageSize:24,genreMap:ANIME_PROVIDER_PORYGON_GENRES}
  ];
  const ANIME_PROVIDER_EXTERNAL_SITES = [
    {label:"JKAnime",url:"https://jkanime.net/"},
    {label:"AnimeJara Latino",url:"https://animejara.com/"},
    {label:"DoramasYT",url:"https://www.doramasyt.com/"}
  ];
  function animeProviderItem(meta,provider) {
    if(!meta||!meta.id||!meta.name)return null;
    const mediaType=String(meta.type||"series").toLowerCase();
    const type=mediaType==="movie"||mediaType==="film"?"movie":"series";
    return {
      id:"anime-provider:"+provider.id+":"+String(meta.id),
      type,title:String(meta.name),poster:safeHttp(meta.poster),
      backdrop:safeHttp(meta.poster),synopsis:String(meta.description||""),
      year:"",rating:"",genres:Array.isArray(meta.genres)?meta.genres:[],
      runtime:"",director:[],cast:[],source:provider.label,sourceName:provider.label,
      animeProvider:true,animeProviderId:String(meta.id),animeProviderKey:provider.id,
      animeProviderLabel:provider.label,videos:[]
    };
  }

  async function loadAnimeProviderCatalog(resetPage) {
    if(resetPage){
      state.animeProviderPage=1;
      const keepCached=!String(state.animeProviderQuery||"").trim()&&String(state.genre||"all")==="all"&&state.animeProviderItems.length>0;
      if(!keepCached)state.animeProviderItems=[];
      state.animeProviderHasMore=false;
      state.animeProviderReady=keepCached;
    }
    const requestId=++state.animeProviderRequestId;
    const syncKey="anime-providers-"+requestId;
    beginCatalogSync(syncKey,"Proveedores de anime");
    const query=String(state.animeProviderQuery||"").trim();
    const genre=String(state.genre||"all");
    const genreActive=genre!=="all";
    state.animeProviderGenreApplied=genreActive;
    state.animeProviderBusy=true;
    state.animeProviderError="";
    if(state.screen==="anime"||state.screen==="home")renderContentOnly();
    try{
      const tasks=ANIME_PROVIDER_SOURCES.map(provider=>async()=>{
        try{
          const providerGenre=genreActive?String((provider.genreMap||{})[genre]||""):"";
          if(genreActive&&!providerGenre)return {provider,items:[],count:0,skipped:true};
          const skip=(state.animeProviderPage-1)*provider.pageSize;
          const extras=[];
          if(query)extras.push("search="+encodeURIComponent(query));
          if(providerGenre)extras.push("genre="+encodeURIComponent(providerGenre));
          let endpoint;
          if(extras.length){
            extras.push("skip="+skip);
            endpoint="/catalog/series/"+provider.id+"/"+extras.join("&")+".json";
          }else{
            endpoint="/catalog/series/"+encodeURIComponent(provider.id+"|onair")+".json";
          }
          const data=await animeProviderRequest(endpoint);
          const metas=Array.isArray(data&&data.metas)?data.metas:[];
          const result={provider,items:metas.map(meta=>animeProviderItem(meta,provider)).filter(Boolean),count:metas.length};
          let newlyAdded=0;
          if(requestId===state.animeProviderRequestId){
            const accumulated=state.animeProviderItems.slice();
            const seen=new Set(accumulated.map(item=>item.id));
            for(const item of result.items){
              if(!seen.has(item.id)){accumulated.push(item);seen.add(item.id);newlyAdded++;}
            }
            state.animeProviderItems=accumulated;
            state.animeProviderReady=true;
            if(newlyAdded)addCatalogSyncItems(syncKey,newlyAdded);
            if(result.items.length&&!query&&!genreActive){
              saveAnimeProviderCache(state.animeProviderItems);
              state.animeProviderCacheAt=new Date().toISOString();
            }
            if(state.screen==="anime"||state.screen==="home")renderContentOnly();
          }
          result.addedCount=newlyAdded;
          return result;
        }catch(error){
          try{error.animeProviderLabel=provider.label;}catch(_error){}
          throw error;
        }
      });
      // AnimES is a shared, low-capacity upstream service: never hit all five scrapers at once.
      const settled=new Array(tasks.length);
      let nextTask=0;
      const concurrency=Math.min(2,tasks.length);
      await Promise.all(Array.from({length:concurrency},async()=>{
        while(nextTask<tasks.length){
          const index=nextTask++;
          try{
            settled[index]={status:"fulfilled",value:await tasks[index]()};
          }catch(reason){
            settled[index]={status:"rejected",reason};
          }
        }
      }));
      if(requestId!==state.animeProviderRequestId)return;
      const successful=settled.filter(result=>result.status==="fulfilled").map(result=>result.value).filter(result=>!result.skipped);
      const failures=settled.filter(result=>result.status==="rejected");
      state.animeProviderHasMore=Boolean((query||genreActive)&&successful.some(result=>result.count>=result.provider.pageSize));
      state.animeProviderReady=successful.length>0||state.animeProviderItems.length>0||state.animeProviderReady;
      if(!successful.length){
        const failed=failures.map(result=>{
          const reason=result.reason||{};
          const label=reason.animeProviderLabel||"Una fuente";
          const message=String(reason.message||"sin respuesta").replace(/\\s+/g," ").slice(0,96);
          return label+(message?": "+message:"");
        }).filter(Boolean);
        const failureText=failed.length?failed.join(" · "):"No hubo respuesta de los proveedores.";
        const cacheDate=state.animeProviderCacheAt?new Date(state.animeProviderCacheAt).toLocaleDateString("es-AR"):"";
        state.animeProviderError=state.animeProviderItems.length&&!query&&!genreActive
          ?"No se pudo actualizar el catálogo. Se muestran "+state.animeProviderItems.length+" títulos guardados"+(cacheDate?" del "+cacheDate:"")+". "+failureText
          :failureText;
      }else if(failures.length){
        const failed=failures.map(result=>result.reason&&result.reason.animeProviderLabel).filter(Boolean);
        state.animeProviderError="No respondió "+(failed.join(", ")||"una fuente")+". Se muestran los resultados de las demás.";
      }else{
        state.animeProviderError="";
      }
    }catch(error){
      if(requestId!==state.animeProviderRequestId)return;
      state.animeProviderError=error&&error.message?error.message:"No se pudieron cargar los catálogos de anime.";
    }finally{
      finishCatalogSync(syncKey);
      if(requestId===state.animeProviderRequestId){
        state.animeProviderBusy=false;
        if(state.screen==="anime"||state.screen==="home")renderContentOnly();
      }
    }
  }

  function renderAnimeProviderPanel() {
    const filters=[
      ["all","Todos"],
      ["animeav1","AnimeAV1"],
      ["henaojara","Henaojara"],
      ["tioanime","TioAnime"],
      ["latanime","Latanime Latino"],
      ["porygonsubs","PorygonSubs"]
    ];
    const filterHtml=filters.map(([id,label])=>'<button type="button" class="xcs-filter'+(state.animeProviderSource===id?" active":"")+'" data-anime-provider-source="'+id+'">'+label+'</button>').join("");
    const count=state.animeProviderItems.filter(item=>state.animeProviderSource==="all"||item.animeProviderKey===state.animeProviderSource).length;
    return '<section class="xcat-row-section xcat-anime-source-panel"><div class="xcat-row-head"><div><h3>Catálogos de anime integrados</h3><small>AnimeAV1 · Henaojara · TioAnime · Latanime Latino · PorygonSubs</small></div><small>'+count+' títulos de proveedores</small></div>'+
      '<form class="xcs-search" id="xcat-anime-provider-search-form"><input id="xcat-anime-provider-query" type="search" value="'+esc(state.animeProviderQuery)+'" placeholder="Buscar anime en los cinco catálogos…"><button class="xcat-primary" type="submit">Buscar</button></form>'+
      '<div class="xcs-filter-row">'+filterHtml+'</div></section>';
  }

  function animeProviderDetailCacheKey(kind,id) {
    return "mediachafa-zenplay-anime-"+kind+"-v1:"+String(id||"");
  }
  function readAnimeProviderDetailCache(kind,id) {
    try {
      const saved=JSON.parse(localStorage.getItem(animeProviderDetailCacheKey(kind,id))||"null");
      const age=Date.now()-Number(saved&&saved.savedAt||0);
      return saved&&saved.data&&age>=0&&age<=ANIME_PROVIDER_CACHE_MAX_AGE_MS?saved.data:null;
    } catch { return null; }
  }
  function saveAnimeProviderDetailCache(kind,id,data) {
    if(!data)return;
    try{localStorage.setItem(animeProviderDetailCacheKey(kind,id),JSON.stringify({savedAt:Date.now(),data}));}catch{}
  }
  async function openAnimeProviderDetail(item, requestId) {
    const path="/meta/"+encodeURIComponent(item.type)+"/"+encodeURIComponent(item.animeProviderId)+".json";
    let meta=null;
    try{
      const response=await animeProviderRequest(path);
      if(!response||!response.meta||!response.meta.id)throw new Error("La fuente no devolvió la ficha de este anime.");
      meta=response.meta;
      saveAnimeProviderDetailCache("meta",item.id,meta);
    }catch(error){
      meta=readAnimeProviderDetailCache("meta",item.id);
      if(!meta)throw error;
      setStatus("La fuente de anime está temporalmente fuera de servicio. Se abrió la última ficha guardada.");
    }
    if(requestId!==undefined&&(requestId!==state.detailRequestId||!state.detail||itemKey(state.detail)!==itemKey(item)))return;
    state.detail=Object.assign({},item,{
      title:String(meta.name||item.title),
      poster:safeHttp(meta.poster)||item.poster,
      backdrop:safeHttp(meta.background||meta.poster)||item.backdrop,
      synopsis:String(meta.description||item.synopsis||""),
      genres:Array.isArray(meta.genres)?meta.genres:item.genres,
      language:String(meta.language||""),
      year:String(meta.releaseInfo||meta.year||item.year||""),
      runtime:String(meta.runtime||item.runtime||""),
      videos:Array.isArray(meta.videos)?meta.videos:[],
      animeWebsite:safeHttp(meta.website),
      animeProvider:true
    });
    state.detailBusy=false;
    state.seriesInfo=null;
    const firstEpisode=(state.detail.videos||[]).find(video=>video&&video.id&&video.available!==false);
    state.animeStreamEpisodeId=firstEpisode?String(firstEpisode.id):"";
    state.animeStreamChoices=[];
    state.animeStreamSelectedIndex=-1;
    state.animeStreamBusy=false;
    state.animeStreamError="";
    renderDetail();
    // Mostrar servidores del primer capítulo por defecto; al cambiar el selector se consultan los del nuevo.
    if(firstEpisode)void playAnimeProviderEpisode(state.detail,firstEpisode);
  }

  function animeStreamMetadata(stream) {
    const fields = [
      stream && stream.name, stream && stream.description, stream && stream.title,
      stream && stream.language, stream && stream.lang, stream && stream.audio,
      stream && stream.audioLanguage, stream && stream.subtitleLanguage,
      stream && stream.subtitles, stream && stream.subtitle
    ].filter(value => typeof value === "string").join(" ").toLowerCase();
    const dubbed = /\bdub\b|dubbed|doblad[oa]|doblaje/.test(fields);
    const latino = fields.includes("🇲🇽") || /latino|mexican|es[-_]419/.test(fields);
    const spanish = fields.includes("🇪🇸") || /castellano|spanish|español|es[-_]es/.test(fields);
    const original = fields.includes("🇯🇵") || /\bjpn\b|japanese|japones|japonés|\boriginal\b|\bsub\b|subtit/.test(fields);
    const explicitSubtitles = /subtitle|subtit|\bsub\b/.test(fields);
    let audio = "unknown";
    if (dubbed) audio = latino ? "es-419" : "es";
    else if (original) audio = "original";
    else if (latino) audio = "es-419";
    else if (spanish) audio = "es";
    let subtitles = "unknown";
    if (dubbed) subtitles = "off";
    else if (original || explicitSubtitles) subtitles = latino ? "es-419" : spanish ? "es" : "unknown";
    else if (stream && (stream.subtitles === false || stream.subtitle === false)) subtitles = "off";
    return {audio, subtitles, dubbed, original, latino, spanish};
  }

  function animeStreamLanguage(stream) {
    const info = animeStreamMetadata(stream);
    if (info.audio === "es-419") return info.dubbed ? "Español latino · doblaje" : "Audio original · subtítulos latinos";
    if (info.audio === "es") return info.dubbed ? "Español (España) · doblaje" : "Audio en español";
    if (info.audio === "original") {
      if (info.subtitles === "es-419") return "Audio original · subtítulos latinos";
      if (info.subtitles === "es") return "Audio original · subtítulos en español";
      return "Audio original · subtítulos no indicados";
    }
    return "Idioma no indicado por el servidor";
  }

  function animeStreamMatchesPreferences(stream) {
    const prefs = state.detailPrefs || {audio:"auto",subtitles:"auto"};
    const info = animeStreamMetadata(stream);
    if (prefs.audio && prefs.audio !== "auto" && info.audio !== prefs.audio) return false;
    if (prefs.subtitles && prefs.subtitles !== "auto" && info.subtitles !== prefs.subtitles) return false;
    return true;
  }

  function rankedAnimeStreamChoices() {
    return state.animeStreamChoices
      .map((stream, index) => ({stream, index}))
      .filter(entry => animeStreamMatchesPreferences(entry.stream));
  }

  function bestAnimeStreamIndex() {
    const best = rankedAnimeStreamChoices()[0];
    return best ? best.index : -1;
  }

  function renderAnimeStreamPreferences() {
    const prefs = state.detailPrefs || (state.detailPrefs = {audio:"auto",subtitles:"auto",buffer:"balanced"});
    const all = Array.isArray(state.animeStreamChoices) ? state.animeStreamChoices : [];
    if (!all.length) {
      const message = state.animeStreamBusy
        ? "Consultando los idiomas reales de los servidores…"
        : "El idioma se determina por cada servidor disponible.";
      return '<section class="xcat-playback-settings xcat-anime-preferences" data-signature="loading">' +
        '<div class="xcat-settings-head"><h3>Idioma del servidor</h3><small>Según el capítulo</small></div>' +
        '<div class="xcat-anime-preferences-status">' + esc(message) + '</div></section>';
    }

    const audioValues = Array.from(new Set(all.map(stream => animeStreamMetadata(stream).audio).filter(value => value !== "unknown")));
    const subtitleValues = Array.from(new Set(all.map(stream => animeStreamMetadata(stream).subtitles).filter(value => value !== "unknown")));
    if (audioValues.length <= 1 || (prefs.audio !== "auto" && !audioValues.includes(prefs.audio))) prefs.audio = "auto";
    if (subtitleValues.length <= 1 || (prefs.subtitles !== "auto" && !subtitleValues.includes(prefs.subtitles))) prefs.subtitles = "auto";

    const audioLabels = {"es-419":"Latino","es":"Español (España)","original":"Original"};
    const subtitleLabels = {"es-419":"Español latino","es":"Español","off":"Sin subtítulos"};
    const audioSelect = audioValues.length > 1
      ? '<label>Audio<select id="xcat-detail-audio"><option value="auto"' + (prefs.audio === "auto" ? " selected" : "") + '>Todos</option>' +
        audioValues.map(value => '<option value="' + value + '"' + (prefs.audio === value ? " selected" : "") + '>' + audioLabels[value] + '</option>').join("") +
        '</select></label>'
      : "";
    const subtitleSelect = subtitleValues.length > 1
      ? '<label>Subtítulos<select id="xcat-detail-subtitles"><option value="auto"' + (prefs.subtitles === "auto" ? " selected" : "") + '>Todos</option>' +
        subtitleValues.map(value => '<option value="' + value + '"' + (prefs.subtitles === value ? " selected" : "") + '>' + subtitleLabels[value] + '</option>').join("") +
        '</select></label>'
      : "";
    const facts = [];
    if (audioValues.length === 1) facts.push("Audio: " + audioLabels[audioValues[0]]);
    if (subtitleValues.length === 1) facts.push("Subtítulos: " + subtitleLabels[subtitleValues[0]]);
    if (!audioValues.length && !subtitleValues.length) facts.push("Los servidores no informaron el idioma.");
    const signature = JSON.stringify({audio:audioValues,subtitles:subtitleValues});
    const controls = audioSelect + subtitleSelect;
    const note = controls
      ? "Estos filtros eligen el servidor que ofrece esa variante. No cambian pistas dentro de un reproductor externo."
      : (facts.join(" · ") || "El idioma se indica en cada servidor.");
    return '<section class="xcat-playback-settings xcat-anime-preferences" data-signature="' + esc(signature) + '">' +
      '<div class="xcat-settings-head"><h3>Idioma del servidor</h3><small>Solo opciones disponibles</small></div>' +
      (controls ? '<div class="xcat-settings-grid xcat-anime-preferences-grid">' + controls + '</div>' :
        '<div class="xcat-anime-preferences-status">' + esc(note) + '</div>') +
      (controls ? '<small class="xcat-settings-note">' + esc(note) + '</small>' : '') +
      '</section>';
  }

  function refreshAnimeStreamPreferencesInPlace() {
    if (!state.detail || !state.detail.animeProvider) return;
    const current = root.querySelector(".xcat-playback-settings");
    if (!current) return;
    const template = document.createElement("template");
    template.innerHTML = renderAnimeStreamPreferences();
    const fresh = template.content.firstElementChild;
    if (!fresh) return;
    if (current.dataset.signature === fresh.dataset.signature) {
      const currentStatus = current.querySelector(".xcat-anime-preferences-status");
      const freshStatus = fresh.querySelector(".xcat-anime-preferences-status");
      if (currentStatus && freshStatus) currentStatus.textContent = freshStatus.textContent;
      return;
    }
    current.replaceWith(fresh);
  }

  function syncAnimeStreamChoiceSelection() {
    const buttons = root.querySelectorAll(".xcat-anime-player-choice [data-anime-select-stream]");
    buttons.forEach(button => {
      const selected = Number(button.dataset.animeSelectStream) === state.animeStreamSelectedIndex;
      const card = button.closest(".xcat-anime-player-choice");
      if (card) card.classList.toggle("is-selected", selected);
      button.setAttribute("aria-pressed", String(selected));
      button.textContent = selected ? "Elegido" : "Elegir";
    });
    syncAnimePlayAction();
  }

  function renderAnimeStreamChoices(episodeId) {
    if (state.animeStreamEpisodeId !== String(episodeId)) return "";
    const choices = rankedAnimeStreamChoices();
    if (!choices.some(entry => entry.index === state.animeStreamSelectedIndex)) {
      state.animeStreamSelectedIndex = choices.length ? choices[0].index : -1;
    }
    const buttons = choices.map(entry => {
      const stream = entry.stream;
      const lines = String(stream.name || "").split(String.fromCharCode(10)).map(part => part.trim()).filter(Boolean);
      const label = lines.length > 1 ? lines.slice(0, 2).join(" · ") : (lines[0] || ("Reproductor " + (entry.index + 1)));
      const kind = safeHttp(stream.url) ? "Directo" : "Servidor web";
      const selected = entry.index === state.animeStreamSelectedIndex;
      return '<article class="xcat-anime-player-choice' + (selected ? ' is-selected' : '') + '"><div><strong>' + esc(label) +
        '</strong><small>' + esc(animeStreamLanguage(stream)) + ' · ' + kind + '</small></div>' +
        '<button type="button" class="xcat-secondary" data-anime-select-stream="' + entry.index + '" aria-pressed="' + String(selected) + '">' +
        (selected ? 'Elegido' : 'Elegir') + '</button></article>';
    }).join("");
    let status = "";
    if (state.animeStreamBusy) status = '<div class="xcat-anime-stream-status">Buscando reproductores para este capítulo…</div>';
    else if (state.animeStreamError) status = '<div class="xcat-anime-stream-error">' + esc(state.animeStreamError) + '</div>';
    else if (!choices.length && state.animeStreamChoices.length) status = '<div class="xcat-anime-stream-status">No hay servidores para el idioma o los subtítulos elegidos. Cambiá los filtros.</div>';
    else if (!choices.length) status = '<div class="xcat-anime-stream-status">Todavía no se encontraron reproductores para este capítulo.</div>';
    else status = '<div class="xcat-anime-stream-status">' + choices.length + ' servidores compatibles con los filtros seleccionados.</div>';
    return '<div class="xcat-anime-stream-choices">' + status +
      (buttons ? '<div class="xcat-anime-player-list">' + buttons + '</div>' : '') + '</div>';
  }

  function refreshAnimeStreamChoicesInPlace() {
    const section = root.querySelector(".xcat-anime-selection");
    if (!section) {
      syncAnimePlayAction();
      return;
    }
    const current = section.querySelector(".xcat-anime-stream-choices");
    const html = renderAnimeStreamChoices(state.animeStreamEpisodeId);
    if (!html) {
      if (current) current.remove();
      syncAnimePlayAction();
      return;
    }
    const template = document.createElement("template");
    template.innerHTML = html;
    const fresh = template.content.firstElementChild;
    if (!fresh) {
      syncAnimePlayAction();
      return;
    }
    if (current) current.innerHTML = fresh.innerHTML;
    else section.appendChild(fresh);
    syncAnimePlayAction();
  }

  function syncAnimePlayAction() {
    const controls = root.querySelector(".xcat-anime-play-controls");
    if (!controls) return;
    const button = controls.querySelector("[data-anime-play-selected-stream]");
    const retry = controls.querySelector("[data-anime-retry-stream]");
    const status = controls.querySelector(".xcat-anime-play-status");
    const stream = state.animeStreamChoices[state.animeStreamSelectedIndex];
    const ready = Boolean(stream && !state.animeStreamBusy);
    if (button) {
      button.disabled = !ready;
      button.textContent = state.animeStreamBusy
        ? "Buscando reproductores…"
        : ready ? "▶ Reproducir" : "Reproductor no disponible";
      button.setAttribute("aria-busy", String(state.animeStreamBusy));
    }
    if (retry) retry.hidden = !(state.animeStreamError && !state.animeStreamBusy);
    if (status) {
      if (state.animeStreamBusy) {
        status.textContent = "Buscando reproductores para el capítulo seleccionado…";
      } else if (state.animeStreamError) {
        status.textContent = state.animeStreamError;
      } else if (stream) {
        const lines = String(stream.name || "").split(String.fromCharCode(10)).map(part => part.trim()).filter(Boolean);
        const label = lines.length > 1 ? lines[1] : (lines[0] || "Servidor seleccionado");
        status.textContent = "Seleccionado: " + label + " · " + animeStreamLanguage(stream);
      } else {
        status.textContent = "Esperando las opciones de reproducción…";
      }
    }
  }

  function cancelAnimeStreamLookup() {
    if (state.animeStreamAbortController) {
      state.animeStreamAbortController.abort();
      state.animeStreamAbortController = null;
    }
    state.animeStreamRequestId++;
    state.animeStreamBusy = false;
  }

  async function playAnimeProviderEpisode(item, episode) {
    if (!item || !episode || !episode.id) return;
    cancelAnimeStreamLookup();
    const requestId = ++state.animeStreamRequestId;
    const detailKey = itemKey(item);
    const controller = new AbortController();
    state.animeStreamAbortController = controller;
    state.animeStreamEpisodeId = String(episode.id);
    state.animeStreamChoices = [];
    state.animeStreamSelectedIndex = -1;
    state.animeStreamBusy = true;
    state.animeStreamError = "";
    const currentEpisode = root.querySelector(".xcat-anime-current");
    if (currentEpisode) currentEpisode.textContent = episode.title || item.title;
    refreshAnimeStreamPreferencesInPlace();
    refreshAnimeStreamChoicesInPlace();
    try {
      const path = "/stream/" + encodeURIComponent(item.type) + "/" + encodeURIComponent(episode.id) + ".json";
      const data = await animeProviderRequest(path, {signal:controller.signal});
      if (requestId !== state.animeStreamRequestId || !state.detail || itemKey(state.detail) !== detailKey) return;
      const streams = Array.isArray(data && data.streams) ? data.streams : [];
      state.animeStreamChoices = streams.filter(stream => safeHttp(stream && stream.url) || safeHttp(stream && stream.externalUrl)).slice(0, 30);
      if(state.animeStreamChoices.length)saveAnimeProviderDetailCache("streams",episode.id,state.animeStreamChoices);
      state.animeStreamSelectedIndex = -1;
      if (!state.animeStreamChoices.length) {
        const cached=readAnimeProviderDetailCache("streams",episode.id);
        if(Array.isArray(cached)&&cached.length){
          state.animeStreamChoices=cached;
          state.animeStreamError="El servidor no devolvió reproductores nuevos. Se usan las opciones guardadas anteriormente.";
        }else{
          state.animeStreamError = data && data.message ? String(data.message) : "La fuente no devolvió reproductores para este capítulo. Probá otro capítulo o idioma.";
        }
      }
    } catch (error) {
      if (requestId === state.animeStreamRequestId && error && error.name !== "AbortError") {
        const cached=readAnimeProviderDetailCache("streams",episode.id);
        if(Array.isArray(cached)&&cached.length){
          state.animeStreamChoices=cached;
          state.animeStreamSelectedIndex=-1;
          state.animeStreamError="No se pudo contactar al proveedor. Se usan los reproductores guardados anteriormente.";
        }else{
          state.animeStreamError = error.message || "No se pudieron consultar los reproductores de este capítulo.";
        }
      }
    } finally {
      if (requestId === state.animeStreamRequestId) {
        state.animeStreamBusy = false;
        state.animeStreamAbortController = null;
        if (state.detail && itemKey(state.detail) === detailKey) {
          refreshAnimeStreamPreferencesInPlace();
          state.animeStreamSelectedIndex = bestAnimeStreamIndex();
          refreshAnimeStreamChoicesInPlace();
        }
      }
    }
  }

  async function playAnimeEmbed(stream, item, episode) {
    const embedUrl = safeHttp(stream && stream.externalUrl);
    if (!embedUrl) return false;
    try {
      if (window.mediaChafaTV && typeof window.mediaChafaTV.stop === "function") await window.mediaChafaTV.stop();
      const frame = root.querySelector(".xcat-player-frame");
      if (!frame) throw new Error("No se encontró el reproductor central de ZenPlay.");
      const title = (episode && episode.title) || item.title;
      const lines = String(stream.name || "").split(String.fromCharCode(10)).map(part => part.trim()).filter(Boolean);
      const serverName = lines.length > 1 ? lines[1] : (lines[0] || "Servidor anime");
      state.livePlaying = null;
      updatePlayerPresentation(title, (item.animeProviderLabel || "Anime") + " · " + serverName, false);
      const iframe = document.createElement("iframe");
      iframe.className = "xcat-anime-embed";
      iframe.title = title + " · " + serverName;
      iframe.src = embedUrl;
      iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
      iframe.allowFullscreen = true;
      iframe.referrerPolicy = "origin";
      iframe.loading = "eager";
      const fullscreenButton = getFullscreenOverlayButton(frame);
      frame.replaceChildren(iframe, fullscreenButton);
      syncFullscreenButton();
      setStatus("Abriendo " + serverName + " dentro del reproductor de ZenPlay.");
      return true;
    } catch (error) {
      setStatus(error && error.message ? error.message : "No se pudo abrir el reproductor integrado.");
      return false;
    }
  }

  async function playAnimeStream(stream, item, episode) {
    if (!stream || !item) return;
    const directUrl = safeHttp(stream.url);
    const embedUrl = safeHttp(stream.externalUrl);
    const requestHeaders = stream.behaviorHints && stream.behaviorHints.proxyHeaders && stream.behaviorHints.proxyHeaders.request || {};
    const headers = {
      userAgent: String(requestHeaders["User-Agent"] || requestHeaders["user-agent"] || ""),
      referrer: String(requestHeaders.Referer || requestHeaders.referer || "")
    };
    const lines = String(stream.name || "").split(String.fromCharCode(10)).map(part => part.trim()).filter(Boolean);
    const label = lines.length > 1 ? lines[1] : (lines[0] || item.animeProviderLabel || "Anime");
    const title = (episode && episode.title) || item.title;
    if (directUrl) {
      const proxiedUrl = streamProxyUrl(directUrl, headers) || directUrl;
      const options = Object.assign({}, currentPlaybackOptions(), {headers, fallbackUrl:directUrl});
      const started = await startPlayback(proxiedUrl, title, (item.animeProviderLabel || "Anime") + " · " + label, options);
      if (started === true) return true;
      if (embedUrl) {
        state.detail = item;
        state.detailBusy = false;
        return playAnimeEmbed(stream, item, episode);
      }
      state.detail = item;
      state.detailBusy = false;
      state.animeStreamEpisodeId = String(episode && episode.id || state.animeStreamEpisodeId);
      state.animeStreamError = "Este servidor entregó un archivo que el navegador no pudo abrir. Probá otra opción del mismo capítulo.";
      renderDetail();
      return false;
    }
    if (embedUrl) return playAnimeEmbed(stream, item, episode);
    return false;
  }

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
    screen:"home", movies:[], series:[], searchMovies:[], searchSeries:[],
    providerMovies:[], providerSeries:[], providerLive:[], m3uMovies:[], m3uSeries:[], m3uLive:[],
    favorites:new Set(readFavorites()), query:"", genre:"all", detail:null, detailBusy:false,
    detailError:"", detailRequestId:0, seriesInfo:null, season:"", seriesEpisodeId:"", detailTab:"episodes", detailFullscreenOwned:false, xtream:null, sourceLabel:"",

    catalogReady:false, catalogBusy:false, catalogError:"", playerVisible:false,
    licensedMovieItems:[],licensedMoviesBusy:false,licensedMoviesReady:false,licensedMoviesError:"",
    livePlaying:null, searchTimer:null, iptvPlaylist:"argentina", iptvLoading:false, iptvInitialized:false, iptvRequestId:0, channelsCollapsed:false, playbackImmersive:false, immersiveHistoryGuard:false, videoFullscreenRedirect:false,
    videoFullscreen:false, wasAppFullscreenBeforeVideo:false, wasLandscapeFallbackBeforeVideo:false,
    cloudStreamItems:[],cloudStreamQuery:"",cloudStreamPage:1,cloudStreamTab:"latest",
    cloudStreamBusy:false,cloudStreamReady:false,cloudStreamError:"",cloudStreamSource:"all",
    cloudStreamProviders:[],cloudStreamProvidersReady:false,
    epgChannels:[],epgProgrammes:{},epgByName:{},epgReady:false,epgBusy:false,epgError:"",epgUpdatedAt:"",
    accountNotes:{},accountSelectedProvider:"crunchyroll",accountsBusy:false,accountsReady:false,accountsError:"",accountsCanEdit:false,
    globalM3UUrl:"",globalM3UConfigured:false,globalM3UUpdatedAt:null,globalM3USettingsLoading:false,globalM3USaving:false,globalM3UPlaylistBusy:false,globalM3UError:"",globalM3USources:[],globalM3UCanEdit:false,globalM3UAdminChecked:false,globalM3UStatus:"idle",globalM3UStatusMessage:"Todavía no se consultó el catálogo compartido.",globalM3USourceStats:[],globalM3UErrors:[],globalM3URawCount:0,globalM3ULastFetchedAt:null,m3uPendingPlayback:null,
    savedIptvOwner:false,savedIptvAccounts:[],savedIptvVisible:false,savedIptvBusy:false,savedIptvConnecting:false,savedIptvImporting:false,savedIptvManualBusy:false,savedIptvSelected:"",savedIptvSelectedLabel:"",savedIptvGroup:"all",savedIptvStatus:"",savedIptvCatalogBusy:false,savedIptvCatalogReady:false,
    userMedia:readUserMedia(),    catalogSyncJobs:{},animeProviderItems:savedAnimeProviderCatalog.items,animeProviderCacheAt:savedAnimeProviderCatalog.savedAt,animeProviderQuery:"",animeProviderPage:1,animeProviderBusy:false,
    animeProviderReady:false,animeProviderError:"",animeProviderHasMore:false,animeProviderSource:"all",animeProviderRequestId:0,animeProviderGenreApplied:false,
    animeStreamEpisodeId:"",animeStreamChoices:[],animeStreamSelectedIndex:-1,animeStreamAbortController:null,animeStreamBusy:false,animeStreamError:"",animeStreamRequestId:0,

    detailPrefs:{audio:"auto",subtitles:"auto",buffer:"balanced"}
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
    const byKey=new Map(),out=[];
    const mergeEpisodes=(target,incoming)=>{
      const merged=Object.assign({},target||{});
      for(const [season,episodes] of Object.entries(incoming||{})){
        const list=Array.isArray(merged[season])?merged[season].slice():[];
        const seen=new Set(list.map(ep=>String(ep.id||"")+":"+String(ep.episode_num||"")+":"+norm(ep.title||ep.name)));
        for(const episode of Array.isArray(episodes)?episodes:[]){
          const key=String(episode.id||"")+":"+String(episode.episode_num||"")+":"+norm(episode.title||episode.name);
          if(!seen.has(key)){list.push(episode);seen.add(key);}
        }
        list.sort((a,b)=>Number(a.episode_num)-Number(b.episode_num));
        merged[season]=list;
      }
      return merged;
    };
    const mergeOptions=(target,incoming)=>{
      const combined=(target||[]).concat(incoming||[]),seen=new Set();
      return combined.filter(option=>{
        if(!option||!option.url)return false;
        const key=String(option.sourceId||option.id||option.sourceLabel)+":"+String(option.url);
        if(seen.has(key))return false;seen.add(key);return true;
      });
    };
    for(const item of provider){
      if(!item||!item.title)continue;
      const titleKey=norm(item.title),yearKey=String(item.year||"").slice(0,4),dedupeKey=titleKey+"|"+yearKey;
      if(byKey.has(dedupeKey)){
        const existing=out[byKey.get(dedupeKey)];
        existing.m3uSources=mergeOptions(existing.m3uSources,item.m3uSources);
        const incomingEpisodes=item.m3uEpisodes||item.providerData&&item.providerData.m3uEpisodes;
        if(incomingEpisodes&&Object.keys(incomingEpisodes).length){
          existing.m3uEpisodes=mergeEpisodes(existing.m3uEpisodes,incomingEpisodes);
          existing.providerData=Object.assign({},existing.providerData||item.providerData||{},{
            m3uEpisodes:existing.m3uEpisodes
          });
        }else if(!existing.providerData&&item.providerData)existing.providerData=item.providerData;
        if(!existing.poster&&item.poster)existing.poster=item.poster;
        continue;
      }
      const match=byName.get(titleKey);
      const copy=match?Object.assign({},match,item,{
        poster:item.poster||match.poster,backdrop:item.backdrop||match.backdrop,
        synopsis:item.synopsis||match.synopsis,year:item.year||match.year,
        rating:item.rating||match.rating,genres:item.genres&&item.genres.length?item.genres:match.genres,
        director:item.director&&item.director.length?item.director:match.director,
        cast:item.cast&&item.cast.length?item.cast:match.cast,imdbId:match.imdbId,metadataOnly:false
      }):Object.assign({},item,{metadataOnly:false});
      copy.m3uSources=mergeOptions([],item.m3uSources);
      byKey.set(dedupeKey,out.length);out.push(copy);
    }
    return out;
  }
  function fetchJson(url,options) {
    return fetch(url,Object.assign({method:"GET",mode:"cors",credentials:"omit",cache:"no-store"},options||{}))
      .then(response=>{if(!response.ok)throw new Error("El catálogo respondió HTTP "+response.status+".");return response.json();});
  }

  async function animeProviderRequest(path, options) {
    const endpoint = new URL("/api/xupertv/anime", location.origin);
    const providerPath = String(path || "");
    const isStreamRequest = providerPath.startsWith("/stream/");
    const directProviderPath = isStreamRequest
      ? "/externalStreams=true" + providerPath
      : providerPath;
    endpoint.searchParams.set("path", isStreamRequest ? directProviderPath : providerPath);
    const requestOptions = Object.assign({
      method:"GET", mode:"cors", credentials:"omit", cache:"no-store"
    }, options || {});

    // Episode lookups go directly to the source first. The provider returns CORS headers
    // and its direct route includes externalStreams=true (MP4Upload/Uqload/YourUpload).
    // A short deadline prevents a stalled source from freezing the episode screen.
    if(isStreamRequest){
      let directError=null;
      try{
        let signal=requestOptions.signal||undefined;
        if(typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"){
          const timeoutSignal=AbortSignal.timeout(7000);
          signal=requestOptions.signal&&typeof AbortSignal.any==="function"
            ?AbortSignal.any([requestOptions.signal,timeoutSignal])
            :(requestOptions.signal||timeoutSignal);
        }
        const directUrl=new URL(directProviderPath,ANIME_PROVIDER_BASE);
        const directResponse=await fetch(directUrl.href,Object.assign({},requestOptions,{signal}));
        const directData=await directResponse.json().catch(()=>null);
        if(directResponse.ok&&directData&&!directData.error&&
           Array.isArray(directData.streams)&&directData.streams.length){
          return directData;
        }
        directError=new Error(directData&&directData.error
          ?directData.error
          :"La fuente directa no devolvió reproductores para este capítulo.");
      }catch(error){
        if(requestOptions.signal&&requestOptions.signal.aborted)throw error;
        directError=error;
      }

      let proxyError=null;
      try{
        let signal=requestOptions.signal||undefined;
        if(typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"){
          const timeoutSignal=AbortSignal.timeout(8500);
          signal=requestOptions.signal&&typeof AbortSignal.any==="function"
            ?AbortSignal.any([requestOptions.signal,timeoutSignal])
            :(requestOptions.signal||timeoutSignal);
        }
        const response=await fetch(endpoint.href,Object.assign({},requestOptions,{signal}));
        const data=await response.json().catch(()=>null);
        if(!response.ok)throw new Error(data&&data.error?data.error:
          "La fuente de anime respondió HTTP "+response.status+".");
        if(data&&data.error)throw new Error(data.error);
        if(Array.isArray(data&&data.streams)&&data.streams.length)return data;
        throw new Error(data&&data.message?String(data.message):
          "El proveedor no devolvió reproductores para este capítulo.");
      }catch(error){
        if(requestOptions.signal&&requestOptions.signal.aborted)throw error;
        proxyError=error;
      }

      throw new Error("No se pudieron obtener los reproductores. Fuente directa: "+
        String(directError&&directError.message||directError||"sin respuesta")+
        ". Respaldo: "+String(proxyError&&proxyError.message||proxyError||"sin respuesta")+
        ". Probá nuevamente o seleccioná otro capítulo.");
    }

    // Metadata/catalog calls continue through the cacheable Pages proxy first.
    let proxyError=null;
    try{
      const response=await fetch(endpoint.href,requestOptions);
      const data=await response.json().catch(()=>null);
      if(!response.ok)throw new Error(data&&data.error?data.error:
        "La fuente de anime respondió HTTP "+response.status+".");
      if(data&&data.error)throw new Error(data.error);
      return data;
    }catch(error){
      proxyError=error;
      if(requestOptions.signal&&requestOptions.signal.aborted)throw error;
      const message=String(error&&error.message||"");
      const retryable=(error&&error.name==="TypeError")||
        /HTTP\s+(?:408|425|429|5\d{2})|temporalmente|no se pudo conectar|tardó demasiado/i.test(message);
      if(!retryable)throw error;
    }

    let directError=null;
    try{
      const directUrl=new URL(providerPath,ANIME_PROVIDER_BASE);
      let signal=requestOptions.signal||undefined;
      if(typeof AbortSignal!=="undefined"&&typeof AbortSignal.timeout==="function"){
        const timeoutSignal=AbortSignal.timeout(9000);
        signal=requestOptions.signal&&typeof AbortSignal.any==="function"
          ?AbortSignal.any([requestOptions.signal,timeoutSignal])
          :(requestOptions.signal||timeoutSignal);
      }
      const directResponse=await fetch(directUrl.href,Object.assign({},requestOptions,{signal}));
      const directData=await directResponse.json().catch(()=>null);
      if(!directResponse.ok)throw new Error("El origen Anime respondió HTTP "+directResponse.status+".");
      if(directData&&directData.error)throw new Error(String(directData.error));
      if(directData&&typeof directData==="object")return directData;
      throw new Error("El origen Anime no devolvió un catálogo JSON válido.");
    }catch(error){
      directError=error;
      if(requestOptions.signal&&requestOptions.signal.aborted)throw error;
    }
    const proxyMessage=String(proxyError&&proxyError.message||proxyError||"sin respuesta");
    const directMessage=String(directError&&directError.message||directError||"sin respuesta");
    throw new Error("El catálogo de anime no respondió por el proxy ("+proxyMessage+") ni por la conexión directa ("+directMessage+").");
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
  function licensedMovieGenres(title) {
    const value=norm(title);
    const genres=[];
    if(/accion|action|jackie chan|jet li|artes marciales|venganza|western|oeste/.test(value))genres.push("Acción");
    if(/terror|horror|slasher|pesadilla|fantasma|amityville|miedo|zombie/.test(value))genres.push("Terror");
    if(/ciencia ficcion|sci fi|scifi|alien|monstruo|asteroid/.test(value))genres.push("Ciencia ficción");
    if(/suspenso|thriller|misterio|crimen|policial/.test(value))genres.push("Suspenso");
    if(/comedia|comedy|humor/.test(value))genres.push("Comedia");
    if(/romance|romantica|romantico/.test(value))genres.push("Romance");
    return genres.length?genres:["Drama"];
  }
  async function loadLicensedMovieCatalog(force) {
    if(state.licensedMoviesBusy||(state.licensedMoviesReady&&!force))return;
    state.licensedMoviesBusy=true;state.licensedMoviesError="";
    if(state.screen==="movies")renderContentOnly();
    try {
      const data=await fetchJson(new URL("/api/xupertv/licensed-films",location.origin).href);
      const existing=new Set(FREE_CATALOG.map(item=>String(item.freeVideoId||"")));
      const received=Array.isArray(data&&data.items)?data.items:[];
      const feedErrors=Array.isArray(data&&data.errors)?data.errors:[];
      state.licensedMovieItems=received.filter(item=>item&&/^[\\w-]{11}$/.test(String(item.videoId||""))&&!existing.has(String(item.videoId)))
        .map(item=>{
          const videoId=String(item.videoId);
          const title=String(item.title||"Película completa").slice(0,180);
          const poster=safeHttp(item.thumbnail)||"https://i.ytimg.com/vi/"+videoId+"/hqdefault.jpg";
          return {
            id:"licensed-youtube:"+videoId,type:"movie",category:"movie",title,
            year:"",runtime:"Película completa",genres:licensedMovieGenres(title),
            synopsis:String(item.description||("Película completa publicada por "+String(item.sourceName||"el canal oficial")+"." )).slice(0,650),
            language:"Español",sourceName:String(item.sourceName||"Canal oficial"),
            sourceUrl:safeHttp(item.sourceUrl),publishedAt:String(item.publishedAt||""),
            freeVideoId:videoId,poster,backdrop:poster,source:"Canal oficial licenciado"
          };
        });
      state.licensedMoviesReady=true;
      state.licensedMoviesError=state.licensedMovieItems.length?"":(feedErrors.length
        ?"El catálogo automático no respondió: "+feedErrors.join(" · ")+". Las películas disponibles siguen visibles."
        :"No llegaron películas nuevas en esta sincronización. Las películas ya agregadas siguen visibles.");
      if(state.screen==="movies"){
        const total=FREE_CATALOG.filter(item=>item.type==="movie").length+state.licensedMovieItems.length;
        setStatus(state.licensedMovieItems.length
          ?"Se sincronizaron "+state.licensedMovieItems.length+" películas nuevas. Total: "+total+"."
          :"Sin novedades del feed. Se mantienen "+total+" películas disponibles.");
      }
    } catch(error) {
      state.licensedMoviesError=error&&error.message?error.message:"No se pudo cargar el catálogo de películas licenciadas.";
      if(state.screen==="movies")setStatus(state.licensedMoviesError);
    } finally {
      state.licensedMoviesBusy=false;
      if(state.screen==="movies"||state.screen==="home"||state.screen==="featured"||state.screen==="new"||state.screen==="all")renderContentOnly();
    }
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
  function updateCatalogSyncCounter() {
    const node=$("xcat-sync-counter");
    if(!node)return;
    const jobs=Object.values(state.catalogSyncJobs||{});
    if(!jobs.length){
      node.hidden=true;node.replaceChildren();node.removeAttribute("title");return;
    }
    const m3uJobs=jobs.filter(job=>/m3u/i.test(String(job&&job.label||"")));
    const labels=Array.from(new Set((m3uJobs.length?m3uJobs:jobs)
      .map(job=>String(job&&job.label||"Catálogos")).filter(Boolean)));
    const label=m3uJobs.length?"Cargando listas M3U":"Sincronizando catálogos";
    node.hidden=false;
    node.title=label+(labels.length?" · "+labels.join(" · "):"");
    node.setAttribute("aria-label",label);
    node.innerHTML='<span class="xcat-sync-spinner" aria-hidden="true"></span><span class="xcat-sync-label">'+label+'</span>';
  }
  function beginCatalogSync(key,label) {
    if(!key)return;
    state.catalogSyncJobs=state.catalogSyncJobs||{};
    state.catalogSyncJobs[key]={label:String(label||"Catálogos"),added:0};
    updateCatalogSyncCounter();
  }
  function addCatalogSyncItems(key,count) {
    if(!key)return;
    const amount=Math.max(0,Number(count)||0);
    if(!amount)return;
    state.catalogSyncJobs=state.catalogSyncJobs||{};
    if(!state.catalogSyncJobs[key])state.catalogSyncJobs[key]={label:"Catálogos",added:0};
    state.catalogSyncJobs[key].added+=amount;
    updateCatalogSyncCounter();
  }
  function finishCatalogSync(key) {
    if(!key||!state.catalogSyncJobs)return;
    delete state.catalogSyncJobs[key];
    updateCatalogSyncCounter();
  }
  function setScreen(screen) {
    const resetAnime=screen==="anime"&&(state.screen!=="anime"||state.genre!=="all"||Boolean(state.animeProviderQuery));
    const keepAnimeCache=resetAnime&&!String(state.animeProviderQuery||"").trim()&&state.genre==="all"&&state.animeProviderItems.length>0&&Boolean(state.animeProviderCacheAt);
    state.screen=screen;const tvLayout=root.querySelector(".xcat-tv-layout");if(tvLayout)tvLayout.dataset.screen=screen;state.detailRequestId++;cancelAnimeStreamLookup();state.detail=null;state.detailBusy=false;state.detailError="";state.genre="all";
    if(resetAnime){
      state.query="";state.animeProviderQuery="";
      if(!keepAnimeCache)state.animeProviderItems=[];
      state.animeProviderSource="all";state.animeProviderReady=keepAnimeCache;state.animeProviderHasMore=false;state.animeProviderGenreApplied=false;
    }
    // La reproducción oculta el catálogo para priorizar el video. Al elegir
    // cualquier sección, volver a mostrar el contenido sin detener la señal.
    const content=$("xcat-content");if(content)content.hidden=false;
    const panel=$("xcat-detail");if(panel)panel.classList.add("hidden");
    const titles={live:"TV EN VIVO",home:"INICIO",featured:"DESTACADOS",new:"NOVEDADES",ranking:"RANKING",all:"TODO EL CATÁLOGO",movies:"PELÍCULAS",series:"SERIES",kids:"INFANTIL",anime:"ANIME",documentary:"DOCUMENTALES",sports:"DEPORTES",news:"NOTICIAS",specials:"ESPECIALES",free:"GRATIS",mylist:"MI LISTA",cloudstream:"EXPLORAR",accounts:"CUENTAS",catalog:"CATÁLOGO",search:"RESULTADOS"};
    const title=root.querySelector(".xcat-topbar-title strong");if(title)title.textContent=titles[screen]||"CATÁLOGO";
    renderContentOnly();
    if(screen==="movies"&&!state.licensedMoviesReady&&!state.licensedMoviesBusy)void loadLicensedMovieCatalog();
    const scroll=root.querySelector(".xcat-main-scroll");if(scroll)scroll.scrollTop=0;
    root.querySelectorAll("[data-go-screen]").forEach(button=>{
      button.classList.toggle("active",button.dataset.goScreen===screen);
    });
    if(screen==="cloudstream"){
      if(!state.cloudStreamReady)void loadCloudStreamPage(true);
      void loadCloudStreamProviders();
    }
    if(screen==="accounts")void loadAccountNotes();
    if(screen==="catalog")void loadGlobalM3UPlaylist(true);
    if(screen==="anime"&&(!state.animeProviderReady||keepAnimeCache)&&!state.animeProviderBusy)void loadAnimeProviderCatalog(true);
  }
  function favButton(item) {
    const active=state.favorites.has(itemKey(item));
    return '<button class="xcat-fav'+(active?" active":"")+'" type="button" data-favorite="'+esc(itemKey(item))+'" aria-label="'+(active?"Quitar de Mi lista":"Agregar a Mi lista")+'">'+(active?"♥":"＋")+'</button>';
  }
  function posterCard(item) {
    const poster=item.poster?'<img src="'+esc(item.poster)+'" alt="" loading="lazy" decoding="async" fetchpriority="low" referrerpolicy="no-referrer">':'<div class="xcat-poster-fallback">▶</div>';
    const isLive=Boolean(item.liveChannelId);
    const openAction=isLive
      ?(item.catalogLiveM3U===true?'data-tv-channel="'+esc(item.liveChannelId)+'"':'data-live-program="'+esc(item.liveChannelId)+'"')
      :'data-open-item="'+esc(itemKey(item))+'"';
    const liveBadge=isLive?'<i class="xcat-live-program-badge">EN VIVO</i>':"";
    const sourceDot=(hasPlayableSource(item)||item.pelisflixSlug)?'<i class="xcat-source-dot" title="'+esc(item.freeVideoId?"Reproducción gratuita integrada":(item.pelisflixSlug?"Catálogo PeliculasFlix":"Disponible en tu fuente"))+'"></i>':"";
    const meta=isLive?["EN VIVO",item.stationName,item.liveCategoryLabel].filter(Boolean).join(" · "):[item.year,item.language,item.animeProviderLabel].filter(Boolean).join(" · ");
    return '<article class="xcat-card"><button class="xcat-card-open" type="button" '+openAction+'><span class="xcat-poster">'+poster+liveBadge+sourceDot+'</span><span class="xcat-card-title">'+esc(item.title)+'</span>'+
      '<span class="xcat-card-meta">'+esc(meta)+(item.rating?" · ★ "+esc(item.rating):"")+'</span></button>'+favButton(item)+'</article>';
  }
  function cardRow(title,items,view) {
    if(!items.length)return "";
    return '<section class="xcat-row-section"><div class="xcat-row-head"><div><h3>'+esc(title)+'</h3><small>'+items.length+' títulos</small></div>'+
      '<button type="button" class="xcat-link-button" data-go-screen="'+esc(view)+'">Ver todo →</button></div><div class="xcat-horizontal">'+
      items.slice(0,18).map(posterCard).join("")+'</div></section>';
  }
  function renderHero() {
    const item=getItems("featured")[0]||FREE_CATALOG[0]||mergeItems("series")[0];
    if(!item)return '<section class="xcat-hero xcat-hero-empty"><div><span class="xcat-kicker">TU CINE EN MEDIA CHAFA</span><h2>Películas y series</h2><p>Explorá el catálogo y conectá tu fuente para reproducir tus títulos.</p><button class="xcat-primary" type="button" data-open-source>Conectar mi servidor</button></div></section>';
    const bg=item.backdrop||item.poster;
    const heroSource=item.freeVideoId?"GRATIS · REPRODUCCIÓN INTEGRADA":
      (item.pelisflixSlug?"PELÍCULASFLIX · CATÁLOGO":(hasPlayableSource(item)?"DISPONIBLE EN TU FUENTE":"FICHA DE CATÁLOGO"));
    return '<section class="xcat-hero">'+(bg?'<img class="xcat-hero-image" src="'+esc(bg)+'" alt="" referrerpolicy="no-referrer">':"")+
      '<div class="xcat-hero-scrim"></div><div class="xcat-hero-content"><span class="xcat-kicker">'+heroSource+'</span><h2>'+esc(item.title)+'</h2>'+
      '<div class="xcat-hero-meta">'+(item.year?'<span>'+esc(item.year)+'</span>':"")+(item.rating?'<span>★ '+esc(item.rating)+'</span>':"")+
      (item.genres&&item.genres.length?'<span>'+esc(item.genres.slice(0,2).join(" · "))+'</span>':"")+'</div><p>'+esc((item.synopsis||"Consultá la ficha para conocer más detalles.").slice(0,190))+'</p>'+
      '<div class="xcat-hero-actions"><button class="xcat-primary" type="button" data-open-item="'+esc(itemKey(item))+'">Ver información</button>'+favButton(item)+'</div></div></section>';
  }
  function emptyOrLoading() {
    if(state.catalogBusy)return '<div class="xcat-loading"><span class="xcat-spinner"></span><strong>Preparando tu catálogo</strong><small>Buscando portadas, películas y series.</small></div>';
    if(state.catalogError)return '<div class="xcat-empty"><strong>No pudimos obtener el catálogo.</strong><p>'+esc(state.catalogError)+'</p><button class="xcat-secondary" type="button" data-reload>Reintentar</button></div>';
    return "";
  }
  function catalogItemYear(item) {
    const match=String(item&&item.year||"").match(/(?:19|20)\d{2}/);
    return match?Number(match[0]):0;
  }
  function catalogItemRating(item) {
    const rating=Number(String(item&&item.rating||"").replace(",","."));
    return Number.isFinite(rating)?rating:0;
  }
  function catalogItemText(item) {
    return norm([item&&item.title,item&&item.synopsis,item&&item.category,
      Array.isArray(item&&item.genres)?item.genres.join(" "):item&&item.genres].filter(Boolean).join(" "));
  }
  function getItems(screen) {
    const pelisflixItems=cloudCatalogItems().filter(item=>item.pelisflixSlug);
    const movies=mergeItems("movie").concat(state.licensedMovieItems,pelisflixItems);
    const series=mergeItems("series");
    const sourceItems=movies.concat(series);
    const animeItems=sourceItems.filter(x=>(x.genres||[]).some(g=>/animation|animacion|anime/.test(norm(g)))||/anime/.test(norm(x.title)));
    const animeProviderItems=state.animeProviderItems.filter(item=>state.animeProviderSource==="all"||item.animeProviderKey===state.animeProviderSource);
    const liveItems=liveProgrammeItems(false);
    const allCatalogItems=sourceItems.concat(state.animeProviderItems,FREE_CATALOG);
    const allItems=allCatalogItems.concat(liveItems);
    let items;
    if(screen==="movies")items=movies.concat(FREE_CATALOG.filter(x=>x.type==="movie"),liveItems.filter(x=>x.liveCategory==="movies"));
    else if(screen==="series")items=series.concat(FREE_CATALOG.filter(x=>x.type==="series"),liveItems.filter(x=>x.liveCategory==="series"));
    else if(screen==="anime")items=animeItems.concat(animeProviderItems,FREE_CATALOG.filter(x=>x.category==="anime"),liveItems.filter(x=>x.liveCategory==="anime"));
    else if(screen==="kids")items=sourceItems.filter(x=>/(family|animation|familia|infantil|kids|dibujos|children)/i.test(catalogItemText(x))).concat(FREE_CATALOG.filter(x=>x.category==="kids"),liveItems.filter(x=>x.liveCategory==="kids"));
    else if(screen==="documentary")items=allCatalogItems.filter(x=>/(documentary|documental|docuserie|naturaleza|biografia|historia real)/i.test(catalogItemText(x))).concat(liveItems.filter(x=>x.liveCategory==="documentary"));
    else if(screen==="sports")items=allCatalogItems.filter(x=>/(sports?|deportes?|futbol|football|basket|tenis|formula 1|motogp|olimpiad)/i.test(catalogItemText(x))).concat(liveItems.filter(x=>x.liveCategory==="sports"));
    else if(screen==="news")items=allCatalogItems.filter(x=>/(news|noticias|informativo|actualidad)/i.test(catalogItemText(x))).concat(liveItems.filter(x=>x.liveCategory==="news"));
    else if(screen==="specials")items=allCatalogItems.filter(x=>/(special|especial|coleccion especial|edicion especial|bonus|detras de camaras)/i.test(catalogItemText(x)));
    else if(screen==="featured"||screen==="new"||screen==="ranking"||screen==="all")items=allItems.slice();
    else if(screen==="free")items=FREE_CATALOG.concat(state.licensedMovieItems);
    else if(screen==="mylist")items=allItems.filter(x=>state.favorites.has(itemKey(x)));
    else if(screen==="search")items=mergeItems("movie",state.searchMovies).concat(mergeItems("series",state.searchSeries),state.licensedMovieItems,pelisflixItems,FREE_CATALOG,liveItems);
    else items=[];
    if(screen==="new")items.sort((a,b)=>(Date.parse(b.publishedAt||"")||0)-(Date.parse(a.publishedAt||"")||0)||catalogItemYear(b)-catalogItemYear(a)||catalogItemRating(b)-catalogItemRating(a));
    else if(screen==="ranking")items.sort((a,b)=>catalogItemRating(b)-catalogItemRating(a)||catalogItemYear(b)-catalogItemYear(a));
    else if(screen==="featured")items.sort((a,b)=>(Number(Boolean(b.poster))-Number(Boolean(a.poster)))||catalogItemRating(b)-catalogItemRating(a)||catalogItemYear(b)-catalogItemYear(a));
    const query=norm(state.query);
    return items.filter(item=>{
      const favOk=screen!=="mylist"||state.favorites.has(itemKey(item));
      const searchOk=!query||norm(item.title).includes(query)||norm(item.synopsis).includes(query)||norm(item.stationName||"").includes(query);
      const genreOk=state.genre==="all"||(screen==="anime"&&item.animeProvider&&state.animeProviderGenreApplied)||(item.genres||[]).some(g=>norm(g)===norm(state.genre));
      // El catálogo visible se limita a contenidos con una fuente de reproducción real.
      return Boolean(item)&&favOk&&searchOk&&genreOk;
    });
  }
  function renderGrid(items) {
    if(!items.length)return '<div class="xcat-empty"><strong>'+ (state.screen==="mylist"?"Tu lista está vacía":"No encontramos títulos")+'</strong><p>'+
      (state.screen==="mylist"?"Guardá películas o series con el botón + para verlas acá.":"Probá otra búsqueda o conectá una fuente con tu catálogo.")+'</p></div>';
    return '<div class="xcat-grid">'+items.slice(0,240).map(posterCard).join("")+'</div>';
  }
  function renderLive() {
    const items=liveProgrammeItems(true);
    const groups=[
      ["movies","Películas en emisión","movies"],["series","Series y episodios","series"],
      ["documentary","Documentales","documentary"],["sports","Deportes","sports"],
      ["news","Noticias","news"],["kids","Infantil","kids"],["anime","Anime","anime"]
    ];
    const rows=groups.map(([category,label,screen])=>cardRow(label,items.filter(item=>item.liveCategory===category),screen)).join("");
    const guideTime=state.epgUpdatedAt?new Date(state.epgUpdatedAt).toLocaleTimeString("es-AR",{hour:"2-digit",minute:"2-digit"}):"";
    const guideNote=state.epgBusy?"Actualizando programación…":
      (state.epgReady?"Guía EPG · programas recalculados cada minuto"+(guideTime?" · guía consultada "+guideTime:""):"Cargando guía de programación; mientras tanto se muestran los canales disponibles.");
    const error=state.epgError?'<p class="xcat-anime-status">'+esc(state.epgError)+' <button class="xcat-link-button" type="button" data-epg-refresh>Reintentar guía</button></p>':"";
    const uncategorized=items.filter(item=>!item.liveCategory);
    return '<section class="xcat-page-head"><div><span class="xcat-kicker">ZENPLAY · EN VIVO</span><h2>Qué están transmitiendo ahora</h2><p>'+items.length+' canales · '+esc(guideNote)+'</p></div><button class="xcat-secondary" type="button" data-epg-refresh>Actualizar guía</button></section>'+error+rows+
      (uncategorized.length?'<div class="xcat-row-head"><div><h3>Canales sin guía disponible</h3><small>La señal no ofrece datos EPG coincidentes</small></div></div>'+renderGrid(uncategorized):"");
  }
  const CATEGORY_CATALOG_SOURCES = {
    anime: [
      {name:"Pluto TV",mark:"PT",tag:"Canales de anime gratis",description:"Revisá los canales y títulos de anime disponibles en Argentina.",url:"https://pluto.tv/latam"},
      {name:"Mercado Play",mark:"MP",tag:"Anime y animación gratis",description:"Buscá títulos de animación; audio y subtítulos dependen de cada ficha.",url:"https://play.mercadolibre.com.ar/filtrar/gratis"},
      {name:"Crunchyroll",mark:"CR",tag:"Anime subtitulado y doblado",description:"Catálogo de anime con opciones de idioma por título; requiere suscripción.",url:"https://www.crunchyroll.com/es/videos/anime"},
      {name:"TMS Anime Latino · YouTube",mark:"TMS",tag:"Episodios oficiales en español",description:"Canal oficial del estudio con series y episodios publicados en español.",url:"https://www.youtube.com/@TMSAnimeLatino"},
      {name:"Crunchyroll en Español · YouTube",mark:"CR",tag:"Canal oficial en español",description:"Trailers y publicaciones oficiales; los episodios completos dependen de cada publicación.",url:"https://www.youtube.com/@CrunchyrollenEspañol"}
    ]
  };

  function renderCategorySources(screen) {
    const providers=CATEGORY_CATALOG_SOURCES[screen]||[];
    if(!providers.length)return "";
    const heading="Anime con audio o subtítulos en español";
    const description="Catálogos y canales para explorar anime en español. La disponibilidad, el audio y los subtítulos dependen del servicio y de cada título.";
    return '<section class="xcat-free-sources xcat-category-sources"><header class="xcat-free-sources-head"><div><span class="xcat-kicker">FUENTES DE ANIME</span><h3>'+esc(heading)+'</h3><p>'+esc(description)+'</p></div></header>'+
      '<div class="xcat-free-source-grid">'+providers.map(provider=>'<a class="xcat-free-source-card" href="'+esc(provider.url)+'" target="_blank" rel="noopener noreferrer"><span class="xcat-free-source-mark">'+esc(provider.mark)+'</span><span class="xcat-free-source-copy"><strong>'+esc(provider.name)+'</strong><small>'+esc(provider.tag)+'</small><span>'+esc(provider.description)+'</span></span><span class="xcat-free-source-arrow" aria-hidden="true">↗</span></a>').join("")+'</div></section>';
  }

  function renderContent() {
    if(state.screen==="catalog"){
      const m3uVod=mergeItems("movie").concat(mergeItems("series"))
        .filter(item=>item&&["global-m3u","global-xtream-series"].includes(String(item.sourceType||"")));
      const m3uLive=argentinaChannels().filter(channel=>channel&&channel.sourceType==="global-m3u").map(channel=>{
        const programme=currentEpgProgram(channel),category=classifyLiveCategory(channel,programme);
        return {id:"catalog-live:"+String(channel.id),type:"live",title:String(channel.title||"Canal en vivo"),
          poster:safeHttp(channel.poster),synopsis:programme&&programme.description||"Canal M3U en vivo.",
          genres:category?[xmltvCategoryLabel(category)]:[],liveChannelId:String(channel.id),
          stationName:String(channel.title||"Canal en vivo"),liveCategory:category,
          liveCategoryLabel:category?xmltvCategoryLabel(category):"",sourceType:"global-m3u",catalogLiveM3U:true,source:"Lista M3U",sourceName:channel.sourceLabel||"Servidor M3U"};
      });
      const catalogItems=m3uVod.concat(m3uLive);
      return '<section class="xcat-catalog-screen"><header class="xcat-accounts-heading"><div><span class="xcat-kicker">BIBLIOTECA COMPARTIDA · ZENPLAY</span><h2>Catálogo</h2><p>Estado de tus listas y contenidos listos para abrir o reproducir.</p></div><span class="xcat-account-filetag">M3U</span></header>'+
        renderGlobalM3UCatalogPanel()+
        '<section class="xcat-row-section"><div class="xcat-row-head"><div><h3>Contenidos de tus servidores</h3><small>'+catalogItems.length+' contenidos reproducibles</small></div></div>'+
        (catalogItems.length?renderGrid(catalogItems):'<div class="xcat-empty"><strong>Tu catálogo todavía no tiene títulos reproducibles.</strong><p>Cuando una lista responda y entregue enlaces válidos, las películas y series aparecerán acá. Los canales en vivo también quedan en la sección TV.</p></div>')+
        '</section></section>';
    }
    if(state.screen==="accounts")return renderAccountsPage();
    if(state.screen==="cloudstream")return renderCloudStreamPage();
    if(state.screen==="free"){
      const freeItems=getItems("free");
      return '<section class="xcat-free-in-app"><div class="xcat-row-head"><div><span class="xcat-kicker">REPRODUCCIÓN INTEGRADA</span><h3>Películas y videos gratuitos dentro de ZenPlay</h3><small>'+freeItems.length+' títulos disponibles</small></div></div>'+renderGrid(freeItems)+'</section>';
    }
    if(state.screen==="home"){
      const movies=getItems("movies").filter(item=>!item.liveChannelId);
      const series=getItems("series").filter(item=>!item.liveChannelId);
      const freeMovies=state.licensedMovieItems.concat(FREE_CATALOG.filter(x=>x.type==="movie")),freeAnime=FREE_CATALOG.filter(x=>x.category==="anime");
      const liveNow=liveProgrammeItems(true);
      return renderHero()+
        cardRow("Destacados",getItems("featured"),"featured")+
        cardRow("Novedades",getItems("new"),"new")+
        cardRow("Más populares",getItems("ranking"),"ranking")+
        cardRow("Ahora en TV",liveNow,"live")+
        cardRow("Documentales",getItems("documentary"),"documentary")+
        cardRow("Noticias en vivo",getItems("news"),"news")+
        cardRow("Películas gratis en español",freeMovies,"free")+
        cardRow("Anime",getItems("anime"),"anime")+
        cardRow("Películas",movies,"movies")+
        cardRow("Series",series,"series")+
        cardRow("Mi lista",movies.concat(series,FREE_CATALOG).filter(x=>state.favorites.has(itemKey(x))),"mylist")+
        (!movies.length&&!series.length&&!freeMovies.length&&!freeAnime.length&&!liveNow.length?emptyOrLoading():"");
    }
    if(state.screen==="live")return renderLive();
    const items=getItems(state.screen);
    const title={featured:"Destacados",new:"Novedades",ranking:"Ranking",all:"Todo el catálogo",movies:"Películas",series:"Series",anime:"Anime",kids:"Infantil",documentary:"Documentales",sports:"Deportes",news:"Noticias",specials:"Especiales",free:"Gratis para ver",mylist:"Mi lista",search:"Resultados"}[state.screen]||"Catálogo";
    const genreOptions=state.screen==="anime"
      ? ["Acción","Aventura","Comedia","Drama","Ciencia ficción","Fantasía","Romance","Terror","Misterio","Deportes","Magia","Escolar","Mecha","Histórico","Militar","Sobrenatural","Suspenso"]
      : ["Acción","Aventura","Animación","Comedia","Crimen","Documental","Drama","Familia","Fantasía","Historia","Terror","Misterio","Romance","Ciencia ficción","Suspenso"];
    const animeState=state.screen==="anime"
      ? (state.animeProviderBusy
        ? '<div class="xcat-anime-status">Consultando AnimeAV1, Henaojara, TioAnime, Latanime y PorygonSubs…</div>'
        : (state.animeProviderError
          ? '<div class="xcat-anime-status" role="status">'+esc(state.animeProviderError)+' <button type="button" class="xcat-link-button" data-anime-retry>Reintentar</button></div>'
          : ''))
      : "";
    const animeCatalogNote=state.screen==="anime"&&!state.animeProviderQuery&&state.genre==="all"
      ? '<div class="xcat-anime-status">La lista inicial muestra animes en emisión. Usá el buscador o los géneros para recorrer los catálogos completos por páginas.</div>'
      : "";
    const licensedMovieStatus=state.screen==="movies"
      ? (state.licensedMoviesBusy
        ? '<div class="xcat-anime-status">Actualizando películas completas de FILMIX en Español y V Español…</div>'
        : (state.licensedMoviesError
          ? '<div class="xcat-anime-status" role="status">'+esc(state.licensedMoviesError)+' <button type="button" class="xcat-link-button" data-licensed-movies-retry>Reintentar catálogo</button></div>'
          : (state.licensedMoviesReady
            ? '<div class="xcat-anime-status">'+(FREE_CATALOG.filter(x=>x.type==="movie").length+state.licensedMovieItems.length)+' películas completas disponibles; '+state.licensedMovieItems.length+' añadidas por sincronización del catálogo oficial.</div>'
            : '<div class="xcat-anime-status">Cargando catálogo de películas licenciadas…</div>')))
      : "";
    const grid=items.length||!(state.screen==="anime"&&state.animeProviderBusy)
      ? renderGrid(items)
      : "";
    const more=state.screen==="anime"&&state.animeProviderHasMore
      ? '<div class="xcat-anime-more"><button type="button" class="xcat-secondary" data-anime-provider-page="next">Cargar más animes</button></div>'
      : "";
    return '<div class="xcat-page-head"><div><span class="xcat-kicker">EXPLORAR</span><h2>'+title+'</h2><p>'+items.length+' títulos disponibles</p></div>'+
      '<select class="xcat-select" id="xcat-genre"><option value="all">Todos los géneros</option>'+
      genreOptions.map(g=>'<option value="'+esc(g)+'"'+(norm(g)===norm(state.genre)?" selected":"")+'>'+esc(g)+'</option>').join("")+
      '</select></div>'+licensedMovieStatus+animeState+animeCatalogNote+(state.screen==="anime"?renderAnimeProviderPanel():"")+grid+more+(state.screen==="anime"?renderCategorySources(state.screen):"");
  }
  const CLOUDSTREAM_OFFICIAL_REPO="https://github.com/recloudstream/extensions";
  const CLOUDSTREAM_PLUGIN_INDEX="https://raw.githubusercontent.com/recloudstream/extensions/builds/plugins.json";
  const STREAM_PROXY_HOSTS = new Set((
    "138.121.113.175|138.121.15.230|138.59.227.20|15.204.246.24|158.172.155.130|158.172.217.18|181.78.79.131|183.giatvcdn.com|190.128.214.97|190.93.224.42|200.115.120.1|204.199.3.2|38.187.7.252|38.252.238.18|38.87.224.19|45.134.141.161|45.171.64.30|45.173.231.22|45.184.109.10|45.185.163.75|45.226.205.96|45.70.168.162|5cd577a3dd8ec.streamlock.net|5fb24b460df87.streamlock.net|5f700d5b2c46f.streamlock.net|617c5175c970b.streamlock.net|6c849fb3.wurl.com|amg26268-amg26268c14-freelivesports-emea-10267.playouts.now.amagi.tv|arcast.net|bantel-cdn1.iptvperu.tv|ca.centaurychile.com|canadaremar2.todostreaming.es|canal11saltatv.unpocodeawita.workers.dev|canal8mdq.unpocodeawita.workers.dev|canaletaplus.com|canalsantaferts.argtelemax.workers.dev|cdn.40mediagroup.com|cdn.mycloudstream.io|cdn1.tvlin.net|cloud.tvomix.com|coninfo.net|edge.enhdtv.com|edgectc.com|envivo.cespalarroyito.coop|g1.mc-hor.transport.edge-access.net|g2.mc-hor.transport.edge-access.net|g4.vxral-hor.transport.edge-access.net|genexservicios.com|intelincloud01.com.ar|iptv.bitred.cl|iptv.ixfo.com.ar|lbgo.bozztv.com|live.enhdtv.com|live2.tensila.com|live20.bozztv.com|livestream.lumpentv.com.ar|livetrx01.vodgc.net|mdstrm.com|media.cdnvid.com|media.neuquen.gov.ar|micanal.ovh|mistserver.telpin.com.ar|mp.panelchs.com|nd106.republicaservers.com|ntvcanal7.com.ar|online.coopmorteros.coop|op-group1-swiftservehd-1.dens.tv|panel.host-live.com|player.videohost.click|prepublish.f.qaotic.net|proxystream.iteltv.com.ar|radiomaria.inovanex.stream|redirector.rudo.video|smt-usr-edge01.sensa.com.ar|srs.unsj.edu.ar|srv2.zcast.com.br|srv4.zcast.com.br|stmv1.voxtvhd.com.br|stmv4.voxtvhd.com.br|stmv6.voxtvhd.com.br|stmvideo3.livecastv.com|stmvideo6.livecastv.com|stratus.stream.cespi.unlp.edu.ar|stream-gtlc.telecentro.net.ar|stream.arcast.com.ar|stream.arcast.live|stream.arcast.net|stream.radiosmundiales.com|stream.t5satelital.blog|stream1.sersat.com|streamconex.com|streaming.telered.com.ar|streaming01.mikrolive.tv|streamlov.alsolnet.com|streamtv12.ddns.net|streamyes.alsolnet.com|tdcserver.com|tuvideoonline.com.ar|tv.alterna.ar|tv.mediacp.eu|tv.streamcasthd.com|unlimited1-us.dps.live|videohd.live|videostream.shockmedia.com.ar|vivo.canal3tacural.com.ar|vivo.solumedia.com|vs20.live.opencaster.com|vtm2.msinteractiva.com|w2.manasat.com|www.coninfo.net"
  ).split("|"));
  function isAnimeMediaHost(hostname) {
    const host=String(hostname||"").toLowerCase();
    return host==="mp4upload.com"||host.endsWith(".mp4upload.com")||
      host==="yourupload.com"||host.endsWith(".yourupload.com")||
      /(^|\.)uqload\.(?:com|co|io|net|to|org)$/.test(host);
  }
  function streamProxyUrl(value, headers) {
    const safe = safeHttp(value);
    if (!safe) return "";
    try {
      const source = new URL(safe);
      if (!STREAM_PROXY_HOSTS.has(source.hostname.toLowerCase()) && !isAnimeMediaHost(source.hostname)) return safe;
      const proxy = new URL("/api/xupertv/stream", location.origin);
      proxy.searchParams.set("url", safe);
      const userAgent = String(headers && headers.userAgent || "").slice(0, 300);
      const referrer = String(headers && headers.referrer || "").slice(0, 500);
      if (userAgent && !/[\\r\\n]/.test(userAgent)) proxy.searchParams.set("ua", userAgent);
      if (referrer && !/[\\r\\n]/.test(referrer)) proxy.searchParams.set("ref", referrer);
      return proxy.href;
    } catch {
      return safe;
    }
  }

  // ZenPlay solo muestra señales HLS que el reproductor web puede abrir
  // mediante el proxy de MediaChafa. Se descartan páginas web, RTMP, TS suelto
  // y hosts sin soporte CORS/proxy conocido.
  function isPlayableHlsUrl(value) {
    const safe = safeHttp(value);
    if (!safe) return false;
    try {
      const source = new URL(safe);
      return /\.m3u8?$/i.test(source.pathname) &&
        STREAM_PROXY_HOSTS.has(source.hostname.toLowerCase());
    } catch {
      return false;
    }
  }
  function isCoreArgentinaChannel(channel) {
    const title = norm(channel && channel.name);
    if (/geo blocked|not 24 7|offline|temporarily unavailable/.test(title)) return false;
    return /\b(el trece|telefe|america tv|el nueve|canal 10 cordoba|canal 10 goya|canal 10 mar del plata|canal 26|deportv|net tv|television publica|tn|a24)\b/.test(title);
  }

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
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();
    state.livePlaying={id:item.id,title:item.title,group:item.server+" · "+item.language};
    state.sourceLabel=item.server;state.detail=null;state.detailBusy=false;
    updatePlayerPresentation(item.title,item.server+" · "+item.language,false);
    const frame=root.querySelector(".xcat-player-frame");if(!frame)return setStatus("No se pudo abrir el reproductor.");
    const iframe=document.createElement("iframe");iframe.title=item.title+" · "+item.server;iframe.src=url;
    iframe.allow="autoplay; picture-in-picture; encrypted-media";iframe.removeAttribute("allowfullscreen");
    iframe.referrerPolicy="strict-origin-when-cross-origin";iframe.loading="eager";iframe.className="xcat-official-embed";
    frame.replaceChildren(iframe);
    setStatus("Abriendo el reproductor de "+item.server+" dentro de ZenPlay.");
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
      '<section class="xcr-account-card" aria-label="Acceso a Crunchyroll"><div class="xcr-account-copy"><span class="xcat-kicker">CUENTA DE ANIME</span><h3>Accedé a Crunchyroll</h3><p>Iniciá sesión en el sitio oficial. Crunchyroll y tu navegador pueden conservar la sesión para próximas visitas. MediaChafa no recibe ni almacena tu contraseña.</p></div><a class="xcr-account-button" href="https://sso.crunchyroll.com/login" target="_blank" rel="noopener noreferrer">Iniciar sesión <span aria-hidden="true">↗</span></a></section>'+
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

  const XUPER_ACCOUNT_PROVIDERS = [
    {id:"crunchyroll",name:"Crunchyroll",file:"crunchyroll.txt",logo:"https://cdn.simpleicons.org/crunchyroll/F47521",brand:"CRUNCHYROLL"},
    {id:"netflix",name:"Netflix",file:"netflix.txt",logo:"https://cdn.simpleicons.org/netflix/E50914",brand:"NETFLIX"},
    {id:"hbomax",name:"HBO Max",file:"hbomax.txt",logo:"https://cdn.simpleicons.org/hbomax/FFFFFF",brand:"HBO MAX"},
    {id:"primevideo",name:"Prime Video",file:"primevideo.txt",logo:"https://cdn.simpleicons.org/primevideo/00A8E1",brand:"prime video"}
  ];
  async function accountAuthToken(forceRefresh) {
    if(typeof window.mediaChafaBetaAuth!=="function")throw new Error("No se pudo comprobar la sesión de MediaChafa.");
    const session=await window.mediaChafaBetaAuth(Boolean(forceRefresh));
    if(!session||!session.token||session.anonymous)throw new Error("Iniciá sesión con tu cuenta de MediaChafa para ver Cuentas.");
    return session.token;
  }

  let globalM3USettingsLoadVersion=0;
  let globalM3UPlaylistLoadVersion=0;

  function renderGlobalM3USection() {
    const updated=state.globalM3UUpdatedAt?"Última actualización: "+new Date(state.globalM3UUpdatedAt).toLocaleString("es-AR"):"Las listas se comparten automáticamente entre dispositivos.";
    if(state.globalM3UCanEdit){
      const rows=state.globalM3USources.map(source=>
        '<article class="xcat-m3u-source-row" data-m3u-source-row="'+esc(source.id)+'">'+
          '<div class="xcat-m3u-source-title"><strong>'+esc(source.label)+'</strong><small>Servidor compartido · se muestra solo cuando tiene el título</small></div>'+
          '<label>Nombre del servidor<input type="text" maxlength="80" data-m3u-source-label value="'+esc(source.label)+'"></label>'+
          '<label>Enlace M3U / M3U8<textarea rows="2" maxlength="4096" spellcheck="false" autocomplete="off" data-m3u-source-url>'+esc(source.url||"")+'</textarea></label>'+
          '<label>Player API / player_api.php<textarea rows="2" maxlength="4096" spellcheck="false" autocomplete="off" data-m3u-source-player-api placeholder="Opcional: si queda vacío, ZenPlay la detecta desde la M3U">'+esc(source.playerApiUrl||"")+'</textarea></label>'+
          '<div class="xcat-m3u-source-actions"><button type="button" class="xcat-account-save" data-global-m3u-edit="'+esc(source.id)+'">Guardar cambios</button><button type="button" class="xcat-secondary" data-global-m3u-delete="'+esc(source.id)+'">Eliminar</button></div>'+
        '</article>'
      ).join("");
      return '<section class="xcat-global-m3u-card xcat-global-m3u-manager">'+
        '<div class="xcat-global-m3u-head"><div><span class="xcat-kicker">FUENTES COMPARTIDAS · ZENPLAY</span><h3>Mis servidores M3U</h3><p>Añadí todas las listas que necesites. ZenPlay combina los catálogos y, al reproducir, cada usuario ve únicamente los servidores que tienen ese contenido.</p></div><span class="xcat-global-m3u-owner">ADMINISTRADOR</span></div>'+
        '<form id="xcat-global-m3u-add-form" class="xcat-m3u-add-form">'+
          '<label for="xcat-global-m3u-label">Nombre para identificar el servidor</label><input id="xcat-global-m3u-label" type="text" maxlength="80" autocomplete="off" placeholder="Ej. Servidor principal" required '+(state.globalM3USaving?"disabled":"")+'>'+
          '<label for="xcat-global-m3u-url">Enlace M3U / M3U8</label><textarea id="xcat-global-m3u-url" rows="3" maxlength="4096" spellcheck="false" autocomplete="off" placeholder="Pegá el enlace privado de tu lista M3U" required '+(state.globalM3USaving?"disabled":"")+'></textarea>'+
          '<label for="xcat-global-m3u-player-api">Player API / player_api.php <small>(opcional; se detecta automáticamente desde la M3U)</small></label><textarea id="xcat-global-m3u-player-api" rows="2" maxlength="4096" spellcheck="false" autocomplete="off" placeholder="Pegá el enlace player_api.php si tu proveedor te lo dio por separado" '+(state.globalM3USaving?"disabled":"")+'></textarea>'+
          '<div class="xcat-global-m3u-actions"><span>'+esc(state.globalM3USettingsLoading?"Cargando servidores…":updated)+'</span><button type="submit" class="xcat-account-save" '+(state.globalM3USaving||state.globalM3USettingsLoading?"disabled":"")+'>'+(state.globalM3USaving?"Validando lista…":"＋ Añadir servidor")+'</button></div>'+
        '</form>'+
        (state.globalM3UError?'<div class="xcat-account-error" role="alert">'+esc(state.globalM3UError)+'</div>':"")+
        '<div class="xcat-m3u-source-list"><div class="xcat-m3u-list-heading"><strong>Servidores guardados</strong><span>'+state.globalM3USources.length+' listas</span></div>'+
        (rows||'<div class="xcat-detail-empty">Todavía no agregaste servidores M3U. Pegá el primero arriba.</div>')+'</div>'+
        '<p class="xcat-global-m3u-note">Solo la cuenta propietaria puede añadir, editar o eliminar listas. Los enlaces y credenciales quedan privados en Cloudflare; los usuarios reciben enlaces de reproducción temporales cifrados.</p></section>';
    }
    const permissionLabel=state.globalM3UAdminChecked?"SOLO LECTURA":"COMPROBANDO ACCESO";
    const permissionText=state.globalM3UAdminChecked
      ?"La administración de las listas está reservada a la cuenta propietaria. Iniciá sesión con esa cuenta para añadir o editar servidores."
      :"ZenPlay está comprobando los permisos de tu cuenta para mostrar las opciones de administración.";
    return '<section class="xcat-global-m3u-card xcat-global-m3u-readonly"><div class="xcat-global-m3u-head"><div><span class="xcat-kicker">FUENTES COMPARTIDAS · ZENPLAY</span><h3>Servidores M3U</h3><p>El catálogo reúne el contenido de las listas compartidas. Cuando un título está en más de un servidor, podés elegir desde cuál reproducirlo.</p></div><span class="xcat-global-m3u-owner">'+permissionLabel+'</span></div>'+
      '<div class="xcat-global-m3u-actions"><span>'+esc(state.globalM3USources.length+" servidores disponibles · "+updated)+'</span><button type="button" class="xcat-secondary" data-global-m3u-refresh '+(state.globalM3UPlaylistBusy?"disabled":"")+'>'+(state.globalM3UPlaylistBusy?"Actualizando…":"↻ Actualizar catálogo")+'</button></div>'+
      (state.globalM3UError?'<div class="xcat-account-error" role="alert">'+esc(state.globalM3UError)+'</div>':"")+
      '<p class="xcat-global-m3u-note">'+esc(permissionText)+' Al reproducir, solo aparecen las fuentes que contienen ese contenido.</p></section>';
  }

  function countUniqueM3UTitles(items) {
    return new Set((items||[]).map(item=>norm(item&&item.title)).filter(Boolean)).size;
  }

  function renderGlobalM3UCatalogPanel() {
    const movieCount=countUniqueM3UTitles(state.m3uMovies),seriesCount=countUniqueM3UTitles(state.m3uSeries),liveCount=countUniqueM3UTitles(state.m3uLive);
    const total=movieCount+seriesCount+liveCount;
    const fmt=value=>Number(value||0).toLocaleString("es-AR");
    const labels={idle:"SIN ACTUALIZAR",loading:"CARGANDO",ready:"ACTUALIZADO",partial:"CARGA PARCIAL",empty:"SIN CONTENIDO",error:"ERROR DE CARGA"};
    const status=labels[state.globalM3UStatus]||labels.idle;
    const stats=Array.isArray(state.globalM3USourceStats)?state.globalM3USourceStats:[];
    const problems=stats.filter(item=>item&&((item.error)||(item.warning)));
    const errorRows=(Array.isArray(state.globalM3UErrors)?state.globalM3UErrors:[]).map(item=>
      '<div class="xcat-m3u-diagnostic-error"><strong>'+esc(item.sourceLabel||"Servidor M3U")+'</strong><span>'+esc(item.message||"No se pudo leer esta lista.")+'</span></div>'
    ).join("");
    const sourceRows=stats.map(item=>{
      const counts=item.counts||{};
      const rowStatus=item.status==="ok"?"OK":item.status==="partial"?"PARCIAL":item.status==="empty"?"VACÍO":item.status==="retry"?"TEMPORAL":"ERROR";
      const detail=item.error||item.warning||((item.entryCount||0)+" entradas detectadas · "+(item.usableCount||0)+" válidas");
      return '<div class="xcat-m3u-diagnostic-row"><div><strong>'+esc(item.sourceLabel||"Servidor M3U")+'</strong><small>'+esc(rowStatus)+' · '+fmt(item.usableCount)+' contenidos</small></div>'+
        '<span>'+fmt(counts.movie)+' pelis · '+fmt(counts.series)+' series · '+fmt(counts.live)+' TV</span>'+
        '<p>'+esc(detail)+'</p></div>';
    }).join("");
    const when=state.globalM3ULastFetchedAt
      ?("Última consulta: "+new Date(state.globalM3ULastFetchedAt).toLocaleString("es-AR"))
      :"El total se actualizará al terminar la primera consulta.";
    const sourceCount=state.globalM3USources.length||stats.length;
    const buttonText=state.globalM3UPlaylistBusy?"Consultando listas…":"↻ Actualizar catálogo";
    return '<section class="xcat-m3u-catalog-panel" aria-live="polite" aria-label="Estado del catálogo compartido">'+
      '<header class="xcat-m3u-catalog-head"><div><span class="xcat-kicker">ZENPLAY · M3U COMPARTIDA</span><strong>Estado del catálogo</strong><small>'+esc(state.globalM3UStatusMessage||"")+'</small></div>'+
      '<div class="xcat-m3u-catalog-tools"><span class="xcat-m3u-status-pill '+esc(state.globalM3UStatus)+'">'+(state.globalM3UPlaylistBusy?'<i class="xcat-m3u-loading-dot"></i>':"") +esc(status)+'</span>'+
      '<button type="button" class="xcat-secondary" data-global-m3u-refresh '+(state.globalM3UPlaylistBusy?"disabled":"")+'>'+buttonText+'</button></div></header>'+
      '<div class="xcat-m3u-catalog-metrics">'+
        '<div><strong>'+fmt(total)+'</strong><small>Contenidos totales</small></div>'+
        '<div><strong>'+fmt(movieCount)+'</strong><small>Películas</small></div>'+
        '<div><strong>'+fmt(seriesCount)+'</strong><small>Series / anime</small></div>'+
        '<div><strong>'+fmt(liveCount)+'</strong><small>Canales en vivo</small></div>'+
        '<div><strong>'+fmt(state.globalM3URawCount)+'</strong><small>Entradas de listas</small></div>'+
        '<div><strong>'+fmt(sourceCount)+'</strong><small>Servidores</small></div>'+
      '</div>'+
      (state.globalM3UPlaylistBusy?'<div class="xcat-m3u-progress"><span></span></div>':"")+
      '<div class="xcat-m3u-catalog-foot"><span>'+esc(when)+'</span><span>'+fmt(problems.length)+' servidor(es) con avisos o errores</span></div>'+
      (sourceRows?'<div class="xcat-m3u-diagnostics"><strong>Detalle por servidor</strong>'+sourceRows+'</div>':"")+
      (errorRows?'<div class="xcat-m3u-diagnostic-errors"><strong>Problemas detectados</strong>'+errorRows+'</div>':"")+
      (state.globalM3UStatus==="empty"&&sourceCount===0?'<p class="xcat-m3u-empty-note">Todavía no hay listas compartidas. Añadí una desde Cuentas → Mis servidores M3U.</p>':"")+
      '</section>';
  }

  const GLOBAL_M3U_WORKER_ORIGIN="https://zenplay-global-m3u.nxmollpy.workers.dev";
  const GLOBAL_M3U_PAGES_ORIGIN="https://mediachafa-transfer.pages.dev";

  async function globalM3URequest(path,options,ownerOnly) {
    const requestOptions=Object.assign({method:"GET",credentials:"omit",cache:"no-store",mode:"cors"},options||{});
    const workerEndpoint=new URL(GLOBAL_M3U_WORKER_ORIGIN+path);
    const pagesEndpoint=new URL(GLOBAL_M3U_API,GLOBAL_M3U_PAGES_ORIGIN);
    const routedPath=new URL(path,"https://zenplay-route.invalid");
    pagesEndpoint.searchParams.set("path",routedPath.pathname);
    for(const [key,value] of routedPath.searchParams.entries())pagesEndpoint.searchParams.set(key,value);
    const send=async(endpoint,token)=>{
      const headers=new Headers(requestOptions.headers||{});
      if(ownerOnly)headers.set("Authorization","Bearer "+token);
      if(requestOptions.body&&!headers.has("Content-Type"))headers.set("Content-Type","application/json");
      return fetch(endpoint.href,Object.assign({},requestOptions,{headers}));
    };
    const token=ownerOnly?await accountAuthToken():"";
    let response=null,lastNetworkError=null;
    for(const endpoint of [pagesEndpoint,workerEndpoint]){
      try{
        const attempts=requestOptions.method==="GET"?3:1;
        for(let attempt=0;attempt<attempts;attempt++){
          response=await send(endpoint,token);
          if(response.status===401&&ownerOnly){
            const refreshedToken=await accountAuthToken(true);
            response=await send(endpoint,refreshedToken);
          }
          const transient=[408,425,429,500,502,503,504].includes(response.status);
          if(!transient||attempt===attempts-1)break;
          try{await response.body?.cancel();}catch{}
          await new Promise(resolve=>setTimeout(resolve,350*(attempt+1)));
        }
        const retryableStatus=response&&[408,425,429,500,502,503,504].includes(response.status);
        if(retryableStatus&&endpoint===pagesEndpoint)continue;
        break;
      }catch(error){
        lastNetworkError=error;
      }
    }
    if(!response){
      const detail=lastNetworkError&&lastNetworkError.message?lastNetworkError.message:"error de red";
      throw new Error("No se pudo conectar con el servicio M3U de ZenPlay por sus dos rutas. Revisá tu conexión y volvé a intentar. Detalle: "+detail);
    }
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      const error=new Error(data.error||("El servicio M3U respondió HTTP "+response.status+"."));
      error.status=response.status;
      throw error;
    }
    return data;
  }

  async function loadGlobalM3USettings(force) {
    if(state.globalM3USettingsLoading&&!force)return;
    const requestVersion=++globalM3USettingsLoadVersion;
    state.globalM3USettingsLoading=true;
    state.globalM3UAdminChecked=false;
    state.globalM3UError="";
    if(state.screen==="accounts")renderContentOnly();
    try{
      const data=await globalM3URequest("/sources",{},true);
      if(requestVersion!==globalM3USettingsLoadVersion)return;
      state.globalM3UCanEdit=true;
      state.globalM3UAdminChecked=true;
      state.globalM3USources=Array.isArray(data.sources)?data.sources:[];
      state.globalM3UUpdatedAt=data.updatedAt||null;
      state.globalM3UConfigured=state.globalM3USources.length>0;
    }catch(error){
      if(requestVersion!==globalM3USettingsLoadVersion)return;
      state.globalM3UAdminChecked=true;
      state.globalM3UCanEdit=false;
      if(error.status===403){
        state.globalM3UError="La sesión autenticada no coincide con la cuenta propietaria de ZenPlay. Cerrá sesión y volvé a ingresar como nxmollpy.";
      }else if(error.status===401){
        state.globalM3UError="No se pudo validar la sesión de MediaChafa con Supabase. Cerrá sesión y volvé a ingresar como nxmollpy.";
      }else{
        state.globalM3UError=error.message||"No se pudo comprobar el permiso para administrar las listas M3U.";
      }
    }finally{
      if(requestVersion===globalM3USettingsLoadVersion){
        state.globalM3USettingsLoading=false;
        if(state.screen==="accounts")renderContentOnly();
      }
    }
  }

  async function saveGlobalM3USettings() {
    if(!state.globalM3UCanEdit){setStatus("La administración M3U está reservada a la cuenta propietaria. Actualizá Cuentas para comprobar los permisos.");return false;}
    const labelField=$("xcat-global-m3u-label"),urlField=$("xcat-global-m3u-url"),playerApiField=$("xcat-global-m3u-player-api");
    const label=String(labelField&&labelField.value||"").trim(),url=String(urlField&&urlField.value||"").trim();
    const playerApiUrl=String(playerApiField&&playerApiField.value||"").trim();
    if(!label||!safeHttp(url)||(playerApiUrl&&!safeHttp(playerApiUrl))){state.globalM3UError="Completá el nombre y revisá los enlaces M3U y Player API.";renderContentOnly();return false;}
    state.globalM3USaving=true;state.globalM3UError="";
    if(state.screen==="accounts")renderContentOnly();
    try{
      const data=await globalM3URequest("/sources",{method:"POST",body:JSON.stringify({label,url,playerApiUrl})},true);
      const validation=data.validation||{},counts=validation.counts||{};
      const parsed=Number(validation.usableCount||0);
      if(data.pending){
        setStatus("Servidor guardado en estado pendiente: "+data.source.label+". "+String(validation.error||"El proveedor está temporalmente no disponible.")+" ZenPlay lo volverá a consultar al actualizar el catálogo.");
      }else{
        setStatus("M3U guardada: "+data.source.label+" · "+parsed.toLocaleString("es-AR")+" enlaces válidos ("+
          Number(counts.movie||0).toLocaleString("es-AR")+" películas, "+
          Number(counts.series||0).toLocaleString("es-AR")+" series y "+
          Number(counts.live||0).toLocaleString("es-AR")+" canales).");
      }
      await loadGlobalM3USettings(true);await loadGlobalM3UPlaylist(true);
      return true;
    }catch(error){
      state.globalM3UError=error.message||"No se pudo añadir el servidor.";
      setStatus(state.globalM3UError);return false;
    }finally{
      state.globalM3USaving=false;
      if(state.screen==="accounts")renderContentOnly();
    }
  }

  async function editGlobalM3USource(id) {
    if(!state.globalM3UCanEdit)return;
    const row=Array.from(root.querySelectorAll("[data-m3u-source-row]")).find(node=>node.getAttribute("data-m3u-source-row")===String(id));
    if(!row)return;
    const label=String(row.querySelector("[data-m3u-source-label]")?.value||"").trim();
    const url=String(row.querySelector("[data-m3u-source-url]")?.value||"").trim();
    const playerApiUrl=String(row.querySelector("[data-m3u-source-player-api]")?.value||"").trim();
    if(!label||!safeHttp(url)||(playerApiUrl&&!safeHttp(playerApiUrl))){setStatus("Revisá el nombre y los enlaces M3U y Player API.");return;}
    try{
      await globalM3URequest("/sources/"+encodeURIComponent(id),{method:"PUT",body:JSON.stringify({label,url,playerApiUrl})},true);
      setStatus("Servidor M3U actualizado.");
      await loadGlobalM3USettings(true);await loadGlobalM3UPlaylist(true);
    }catch(error){state.globalM3UError=error.message||"No se pudo actualizar el servidor.";renderContentOnly();setStatus(state.globalM3UError);}
  }

  async function deleteGlobalM3USource(id) {
    if(!state.globalM3UCanEdit)return;
    const source=state.globalM3USources.find(item=>String(item.id)===String(id));
    if(!source)return;
    try{
      await globalM3URequest("/sources/"+encodeURIComponent(id),{method:"DELETE"},true);
      setStatus("Se eliminó el servidor "+source.label+".");
      await loadGlobalM3USettings();await loadGlobalM3UPlaylist(true);
    }catch(error){state.globalM3UError=error.message||"No se pudo eliminar el servidor.";renderContentOnly();setStatus(state.globalM3UError);}
  }

  function uniqueM3UOptions(target,incoming) {
    const out=(target||[]).slice(),seen=new Set(out.map(option=>String(option.sourceId||option.id)));
    for(const option of incoming||[]){
      const key=String(option&&(option.sourceId||option.id)||"");
      if(option&&option.url&&key&&!seen.has(key)){out.push(option);seen.add(key);}
    }
    return out;
  }

  function startM3UServer(option,item,isLive) {
    if(!option||!safeHttp(option.url)){setStatus("Este servidor no tiene un enlace de reproducción válido.");return false;}
    state.sourceLabel=option.sourceLabel||"Servidor M3U";
    if(isLive){
      state.livePlaying=item;state.playerVisible=true;
      updatePlayerPresentation(item.title,(item.group||"TV en vivo")+" · "+state.sourceLabel,true);
    }
    return startPlayback(option.url,item.title,isLive?(item.group||"TV en vivo")+" · "+state.sourceLabel:"M3U · "+state.sourceLabel,currentPlaybackOptions());
  }

  function chooseM3UPlayback(item,isLive) {
    const sources=Array.isArray(item&&item.m3uSources)?item.m3uSources.filter(option=>option&&safeHttp(option.url)):[];
    if(!sources.length){
      const direct=item&&item.providerData&&safeHttp(item.providerData.url);
      if(direct)return startM3UServer({url:direct,sourceLabel:item.sourceName||"Servidor M3U",sourceId:"legacy"},item,isLive);
      setStatus("No hay servidores M3U disponibles para este contenido.");return false;
    }
    state.m3uPendingPlayback={item,isLive,sources};
    const modal='<div class="xcat-m3u-server-overlay" id="xcat-m3u-server-modal" role="dialog" aria-modal="true" aria-labelledby="xcat-m3u-server-title">'+
      '<div class="xcat-m3u-server-dialog"><button type="button" class="xcat-m3u-server-close" data-m3u-server-close aria-label="Cerrar">×</button>'+
      '<span class="xcat-kicker">SERVIDORES DISPONIBLES</span><h3 id="xcat-m3u-server-title">¿Desde dónde querés reproducir?</h3><p>'+esc(item.title)+'</p>'+
      '<div class="xcat-m3u-server-options">'+sources.map((option,index)=>
        '<button type="button" class="xcat-m3u-server-option" data-m3u-server-select="'+index+'"><span class="xcat-m3u-server-icon">▶</span><span><strong>'+esc(option.sourceLabel||"Servidor "+(index+1))+'</strong><small>Servidor disponible para este contenido</small></span><span class="xcat-m3u-server-arrow">›</span></button>'
      ).join("")+'</div></div></div>';
    const old=$("xcat-m3u-server-modal");if(old)old.remove();
    root.insertAdjacentHTML("beforeend",modal);
    return true;
  }

  function parseM3USeriesEntry(title,group) {
    const raw=String(title||"Contenido").trim();
    const genericGroup=/^(?:series?|series?\s*(?:hd|4k)|anime|episodios?|temporadas?|vod)$/i.test(String(group||"").replace(/[⭐️✨📺]/g,"").trim());
    const patterns=[
      /^(.*?)\s+[\[(]?S(\d{1,2})\s*E(\d{1,3})[\])]?(?:\s*[-_.:|]\s*(.*))?$/i,
      /^(.*?)\s+(\d{1,2})x(\d{1,3})(?:\s*[-_.:|]\s*(.*))?$/i,
      /^(.*?)\s+(?:temporada|season)\s*(\d{1,2})\s*(?:episodio|episode|capitulo|capítulo|ep)?\s*(\d{1,3})(?:\s*[-_.:|]\s*(.*))?$/i
    ];
    for(const pattern of patterns){
      const match=raw.match(pattern);
      if(match&&match[1].trim()){
        return {
          seriesTitle:match[1].replace(/[\[({\s_-]+$/,"").trim(),
          season:String(Number(match[2])||1),
          episodeNumber:Number(match[3])||1,
          episodeTitle:String(match[4]||"").trim()||("Episodio "+(Number(match[3])||1))
        };
      }
    }
    const seriesTitle=!genericGroup&&String(group||"").trim()?String(group).replace(/[⭐️✨📺]/g,"").trim():raw;
    return {seriesTitle,season:"1",episodeNumber:1,episodeTitle:genericGroup?"Reproducir":raw};
  }

  function fmtM3UTotal(value) { return Number(value||0).toLocaleString("es-AR"); }

  async function loadGlobalM3UPlaylist(force) {
    if(state.globalM3UPlaylistBusy&&!force)return false;
    const requestVersion=++globalM3UPlaylistLoadVersion;
    const syncKey="global-m3u-"+requestVersion;
    beginCatalogSync(syncKey,"Listas M3U y Xtream");
    state.globalM3UPlaylistBusy=true;
    state.globalM3UStatus="loading";
    state.globalM3UStatusMessage="Conectando con Cloudflare y leyendo las listas compartidas por bloques…";
    state.globalM3UError="";
    renderContentOnly();
    try{
      let data=await globalM3URequest("/catalog");
      if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
      // Recupera la M3U local antigua, si todavía no existe una fuente compartida.
      if(state.globalM3UCanEdit&&(!Array.isArray(data.sources)||data.sources.length===0)){
        let legacyUrl="";
        try{legacyUrl=localStorage.getItem(M3U_SOURCE_STORAGE_KEY)||"";}catch(_error){}
        if(legacyUrl&&safeHttp(legacyUrl)){
          try{
            setStatus("Recuperando tu antigua lista M3U y compartiéndola con todos los dispositivos…");
            await globalM3URequest("/sources",{
              method:"POST",
              body:JSON.stringify({label:"Lista M3U principal",url:legacyUrl})
            },true);
            try{localStorage.removeItem(M3U_SOURCE_STORAGE_KEY);}catch(_error){}
            await loadGlobalM3USettings(true);
            data=await globalM3URequest("/catalog");
            if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
            setStatus("Tu antigua M3U fue recuperada y publicada para todos los dispositivos.");
          }catch(migrationError){
            setStatus("No se pudo recuperar automáticamente la M3U anterior: "+(migrationError.message||"revisá el enlace en Cuentas."));
          }
        }
      }
      const sourceList=Array.isArray(data.sources)?data.sources:[];
      if(Array.isArray(data.sources)){
        if(!state.globalM3UCanEdit)state.globalM3USources=data.sources;
        else if(data.sources.length){
          const privateSources=new Map((state.globalM3USources||[]).map(source=>[String(source.id),source]));
          state.globalM3USources=data.sources.map(source=>Object.assign({},source,privateSources.get(String(source.id))||{}));
        }else if(!state.globalM3USources.length)state.globalM3USources=[];
      }

      const entries=Array.isArray(data.items)?data.items.slice():[];
      if(entries.length)addCatalogSyncItems(syncKey,entries.length);
      const sourceStats=Array.isArray(data.sourceStats)?data.sourceStats.slice():[];
      const errors=Array.isArray(data.errors)?data.errors.slice():[];

      if(data.paginated){
        for(const source of sourceList){
          if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
          const started=Date.now();
          let offset=0,index=0,pageNumber=0,streamLines=0,totalEntries=0,skippedCount=0;
          const counts={movie:0,series:0,live:0},invalidExamples=[];
          let sourceError="",sourceStatus="ok",done=false;
          try{
            while(!done){
              if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
              const oldOffset=offset,oldIndex=index;
              const pagePath="/catalog/page?sourceId="+encodeURIComponent(source.id)+
                "&offset="+encodeURIComponent(offset)+"&index="+encodeURIComponent(index)+"&limit=1000";
              const page=await globalM3URequest(pagePath);
              const batch=Array.isArray(page.items)?page.items:[];
              entries.push(...batch);
              if(batch.length)addCatalogSyncItems(syncKey,batch.length);
              for(const type of ["movie","series","live"])counts[type]+=Number(page.counts&&page.counts[type]||0);
              streamLines+=Number(page.streamLines||0);
              totalEntries+=Number(page.totalEntries||0);
              skippedCount+=Number(page.skipped||0);
              for(const example of page.invalidExamples||[]){if(invalidExamples.length<3)invalidExamples.push(String(example));}
              offset=Number(page.nextOffset);
              index=Number(page.nextIndex);
              if(!Number.isSafeInteger(offset)||offset<oldOffset||!Number.isSafeInteger(index)||index<oldIndex){
                throw new Error("El servidor devolvió un cursor M3U inválido.");
              }
              done=Boolean(page.done);
              pageNumber++;
              if(!done&&offset===oldOffset&&index===oldIndex){
                throw new Error("La lectura M3U no avanzó al siguiente bloque.");
              }
              // Actualiza el estado sin volver a renderizar 80.000 fichas en cada página.
              if(pageNumber%12===0){
                setStatus("Cargando "+source.label+": "+fmtM3UTotal(index)+" contenidos leídos…");
              }
              if(pageNumber>5000)throw new Error("El proveedor devolvió demasiados bloques M3U; se detuvo la carga para evitar un bucle.");
            }
            if(!index){
              sourceStatus=source.xtream&&source.xtream.available?"partial":"empty";
              sourceError=streamLines
                ?"La lista tiene "+streamLines+" enlaces, pero ninguno pudo procesarse."
                :(source.xtream&&source.xtream.available
                  ?"La ruta M3U no devolvió contenidos; se comprobará el catálogo Xtream del servidor."
                  :"La lista respondió, pero no contiene enlaces de reproducción reconocibles.");
            }else if(skippedCount){
              sourceStatus="partial";
              sourceError=skippedCount+" enlace(s) no válidos se omitieron"+(invalidExamples.length?": "+invalidExamples.join("; "):".");
            }
          }catch(error){
            sourceError=error.message||"No se pudo leer esta lista M3U.";
            const status=Number(error.status||0);
            if(status===404&&source.xtream&&source.xtream.available){
              // Algunos proveedores exponen la API Xtream pero no publican get.php.
              // El 404 de la ruta M3U no debe ocultar ni invalidar el catálogo Xtream.
              sourceStatus="partial";
              sourceError="La ruta M3U respondió HTTP 404; se intentará recuperar el contenido mediante la API Xtream.";
            }else{
              sourceStatus=(status===408||status===425||status===429||status>=500)?"retry":"error";
              errors.push({sourceId:source.id,sourceLabel:source.label,code:status||null,retryable:sourceStatus==="retry",message:sourceError});
            }
          }
          sourceStats.push({
            sourceId:source.id,sourceLabel:source.label,status:sourceStatus,
            entryCount:Math.max(totalEntries,streamLines),streamLines,usableCount:index,
            skippedCount,counts,warning:sourceStatus==="partial"?sourceError:"",
            error:sourceStatus==="error"||sourceStatus==="retry"||sourceStatus==="empty"?sourceError:"",
            durationMs:Date.now()-started
          });
        }
      }

      // Las M3U Xtream clásicas suelen listar solo TV en vivo. Su API
      // player_api.php expone por separado VOD y series; importar ambos catálogos
      // evita que queden ocultos aunque no aparezcan en get.php.
      for(const source of sourceList){
        if(!source.xtream||!source.xtream.available||!source.xtream.endpoint)continue;
        const m3uSourceStat=sourceStats.find(item=>String(item.sourceId)===String(source.id));
        const m3uComplete=Boolean(m3uSourceStat&&m3uSourceStat.status==="ok");
        const m3uLoadedCounts=m3uSourceStat&&m3uSourceStat.counts||{};
        let xtreamAuth=null;
        try{
          xtreamAuth=await globalM3URequest("/catalog/xtream/status?sourceId="+encodeURIComponent(source.id));
        }catch(error){
          const detail="Player API Xtream no disponible: "+(error.message||"sin respuesta");
          if(m3uSourceStat)m3uSourceStat.warning=[m3uSourceStat.warning,detail].filter(Boolean).join(" · ");
          continue;
        }
        if(!xtreamAuth||!xtreamAuth.authenticated){
          const detail="Player API Xtream respondió, pero no autenticó las credenciales.";
          if(m3uSourceStat)m3uSourceStat.warning=[m3uSourceStat.warning,detail].filter(Boolean).join(" · ");
          continue;
        }
        let sourceXtreamCount=0;
        for(const kind of ["movie","series","live"]){
          if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
          let offset=0,done=false,pageNumber=0,kindLoaded=0;
          try{
            while(!done){
              if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
              const page=await globalM3URequest("/catalog/xtream/page?sourceId="+encodeURIComponent(source.id)+
                "&kind="+kind+"&offset="+offset+"&limit=300");
              const batch=Array.isArray(page.items)?page.items:[];
              entries.push(...batch);
              if(batch.length)addCatalogSyncItems(syncKey,batch.length);
              kindLoaded+=batch.length;
              const next=Number(page.nextOffset);
              if(!Number.isSafeInteger(next)||next<offset||(!page.done&&next===offset)){
                throw new Error("El catálogo Xtream devolvió un cursor inválido.");
              }
              offset=next;done=Boolean(page.done);pageNumber++;
              if(pageNumber>2000)throw new Error("El catálogo Xtream devolvió demasiadas páginas.");
              if(pageNumber%8===0)setStatus("Cargando "+(kind==="movie"?"películas":kind==="series"?"series":"canales en vivo")+" de "+source.label+": "+fmtM3UTotal(offset)+" registros…");
            }
            sourceXtreamCount+=kindLoaded;
            const sourceStat=sourceStats.find(item=>String(item.sourceId)===String(source.id));
            if(sourceStat&&kindLoaded){
              sourceStat.counts=sourceStat.counts||{movie:0,series:0,live:0};
              sourceStat.counts[kind]=Number(sourceStat.counts[kind]||0)+kindLoaded;
              sourceStat.usableCount=Number(sourceStat.usableCount||0)+kindLoaded;
              sourceStat.entryCount=Number(sourceStat.entryCount||0)+kindLoaded;
              sourceStat.streamLines=Number(sourceStat.streamLines||0)+kindLoaded;
            }
          }catch(error){
            const m3uAlreadyHasCategory=m3uComplete&&Number(m3uLoadedCounts[kind]||0)>0;
            if(m3uAlreadyHasCategory){
              if(m3uSourceStat)m3uSourceStat.warning="La M3U de esta categoría se cargó completa; Xtream no respondió para datos adicionales.";
            }else{
              errors.push({sourceId:source.id,sourceLabel:source.label,code:Number(error.status||0)||null,
                retryable:Number(error.status||0)>=500,message:"Catálogo Xtream ("+kind+"): "+(error.message||"no disponible")});
            }
          }
        }
        if(sourceXtreamCount){
          const sourceStat=sourceStats.find(item=>String(item.sourceId)===String(source.id));
          if(sourceStat&&["error","retry","empty"].includes(sourceStat.status)){
            sourceStat.status="partial";
            sourceStat.warning=sourceStat.error||sourceStat.warning||
              "La lista M3U no estuvo disponible; los contenidos se recuperaron mediante Xtream.";
            sourceStat.error="";
          }
          // El fallo de get.php deja de ser un error bloqueante cuando la API
          // Xtream del mismo servidor sí entregó su catálogo.
          for(let i=errors.length-1;i>=0;i--){
            const problem=errors[i];
            if(String(problem.sourceId)===String(source.id)&&
               !String(problem.message||"").startsWith("Catálogo Xtream ("))errors.splice(i,1);
          }
        }
      }

      data.items=entries;
      data.totalCount=entries.length;
      data.counts=entries.reduce((counts,entry)=>{
        const type=entry.type==="movie"?"movie":entry.type==="series"?"series":"live";
        counts[type]=(counts[type]||0)+1;return counts;
      },{movie:0,series:0,live:0});
      data.sourceStats=sourceStats;
      data.errors=errors;
      const entriesForCatalog=Array.isArray(data.items)?data.items:[];
      state.globalM3UUpdatedAt=data.updatedAt||new Date().toISOString();
      state.globalM3ULastFetchedAt=data.fetchedAt||new Date().toISOString();
      state.globalM3URawCount=Number.isFinite(Number(data.totalCount))?Number(data.totalCount):entriesForCatalog.length;
      state.globalM3USourceStats=Array.isArray(data.sourceStats)?data.sourceStats:[];
      state.globalM3UErrors=Array.isArray(data.errors)?data.errors:[];
      state.globalM3UConfigured=state.globalM3USources.length>0;

      const movies=[],series=[],live=[],movieByName=new Map(),liveByName=new Map(),seriesByName=new Map();
      for(const entry of entriesForCatalog){
        const type=entry.type==="series"?"series":entry.type==="movie"?"movie":"live";
        const title=String(entry.title||"Contenido").trim(),streamUrl=safeHttp(entry.streamUrl);
        if(!title||(!streamUrl&&entry.providerType!=="global-xtream-series"))continue;
        if(entry.providerType==="global-xtream-series"){
          const key=norm(title);
          // La M3U ya agrupó los episodios de esta serie: mantener esa ficha y
          // sus enlaces directos en vez de crear otra tarjeta duplicada.
          if(seriesByName.has(key))continue;
          const xtreamSeries={
            id:"global-xtream-series:"+String(entry.sourceId)+":"+String(entry.seriesId),
            type:"series",title,poster:safeHttp(entry.logo),backdrop:safeHttp(entry.logo),
            synopsis:String(entry.synopsis||""),year:String(entry.year||""),rating:String(entry.rating||""),
            genres:[String(entry.group||"Series")],runtime:"",director:[],cast:[],
            source:"Lista M3U",sourceName:entry.sourceLabel,sourceType:"global-xtream-series",
            sourceLabel:entry.sourceLabel,
            providerData:{providerType:"global-xtream-series",sourceId:String(entry.sourceId),seriesId:String(entry.seriesId)}
          };
          seriesByName.set(key,xtreamSeries);series.push(xtreamSeries);
          continue;
        }
        const option={id:String(entry.id||""),sourceId:String(entry.sourceId||""),sourceLabel:String(entry.sourceLabel||"Servidor M3U"),url:streamUrl};
        const item={
          id:"global-m3u:"+type+":"+norm(title),type,title,
          poster:safeHttp(entry.logo),backdrop:safeHttp(entry.logo),synopsis:String(entry.synopsis||entry.plot||""),
          year:String(entry.year||entry.releaseDate||""),rating:String(entry.rating||""),genres:[String(entry.group||"Lista M3U")],runtime:"",
          director:[],cast:[],source:"Lista M3U",sourceName:option.sourceLabel,
          providerData:{url:streamUrl,sourceName:option.sourceLabel,providerType:"global-m3u",sourceId:option.sourceId},
          m3uSources:[option],sourceType:"global-m3u",sourceLabel:option.sourceLabel,
          group:String(entry.group||"TV en vivo"),tvgId:String(entry.tvgId||"")
        };
        if(type==="movie"){
          const key=norm(title),existingIndex=movieByName.get(key);
          if(existingIndex!==undefined){
            const existing=movies[existingIndex];
            existing.m3uSources=uniqueM3UOptions(existing.m3uSources,item.m3uSources);
            if(!existing.poster&&item.poster)existing.poster=item.poster;
            if(!existing.synopsis&&item.synopsis)existing.synopsis=item.synopsis;
          }else{
            movieByName.set(key,movies.length);movies.push(item);
          }
        }
        else if(type==="series"){
          const parsed=parseM3USeriesEntry(title,entry.group);
          const key=norm(parsed.seriesTitle);
          let grouped=seriesByName.get(key);
          if(!grouped){
            const episodeMap={};
            grouped={
              id:"global-m3u:series:"+key,type:"series",title:parsed.seriesTitle,
              poster:item.poster,backdrop:item.backdrop,synopsis:"",year:"",rating:"",
              genres:[String(entry.group||"Series")],runtime:"",director:[],cast:[],
              source:"Lista M3U",sourceName:option.sourceLabel,sourceType:"global-m3u",
              sourceLabel:option.sourceLabel,
              providerData:{providerType:"global-m3u-series",m3uEpisodes:episodeMap},
              m3uSources:[],m3uEpisodes:episodeMap
            };
            seriesByName.set(key,grouped);series.push(grouped);
          }
          const season=String(parsed.season||"1");
          if(!Array.isArray(grouped.m3uEpisodes[season]))grouped.m3uEpisodes[season]=[];
          const episode={
            id:String(entry.id||key+":"+season+":"+parsed.episodeNumber),
            title:parsed.episodeTitle,episode_num:parsed.episodeNumber,
            streamUrl,sourceId:option.sourceId,sourceLabel:option.sourceLabel
          };
          if(!grouped.m3uEpisodes[season].some(ep=>norm(ep.title)===norm(episode.title)&&Number(ep.episode_num)===Number(episode.episode_num))){
            grouped.m3uEpisodes[season].push(episode);
          }
          grouped.m3uEpisodes[season].sort((a,b)=>Number(a.episode_num)-Number(b.episode_num));
          // Preserve the grouped episodes on providerData as well as the card so
          // merges/enrichment never leave a series detail with an empty season.
          if(grouped.providerData)grouped.providerData.m3uEpisodes=grouped.m3uEpisodes;
          grouped.m3uSources=uniqueM3UOptions(grouped.m3uSources,item.m3uSources);
          if(!grouped.poster&&item.poster)grouped.poster=item.poster;
        }else{
          const key=norm(title);
          if(liveByName.has(key)){
            const existing=live[liveByName.get(key)];
            existing.m3uSources=uniqueM3UOptions(existing.m3uSources,item.m3uSources);
          }else{
            liveByName.set(key,live.length);
            live.push({id:item.id,title:item.title,poster:item.poster,group:item.group,tvgId:item.tvgId,
              providerData:item.providerData,m3uSources:item.m3uSources,sourceType:"global-m3u",sourceLabel:item.sourceLabel});
          }
        }
      }
      state.m3uMovies=movies;state.m3uSeries=series;state.m3uLive=live;
      const failed=Array.isArray(data.errors)?data.errors:[];
      const partial=failed.length||state.globalM3USourceStats.some(item=>item&&item.status==="partial");
      const total=movies.length+series.length+live.length;
      const temporaryCount=state.globalM3USourceStats.filter(item=>item&&item.status==="retry").length;
      state.globalM3UStatus=failed.length?(total?"partial":"error"):(total?"ready":"empty");
      state.globalM3UStatusMessage=total
        ?(fmtM3UTotal(total)+" contenidos únicos listos: "+fmtM3UTotal(countUniqueM3UTitles(movies))+" películas, "+fmtM3UTotal(countUniqueM3UTitles(series))+" series y "+fmtM3UTotal(countUniqueM3UTitles(live))+" canales."+(temporaryCount?" "+temporaryCount+" servidor(es) temporalmente no disponibles; se conservaron para reintento.":""))
        :(temporaryCount
          ?temporaryCount+" servidor(es) temporalmente no disponibles (por ejemplo HTTP 503). Las listas se conservaron y se pueden volver a consultar con «Actualizar catálogo»."
          :(failed.length?"No se pudieron leer una o más listas. Revisá el diagnóstico de cada servidor.":(state.globalM3USources.length?"Las listas respondieron, pero no se encontró contenido reproducible. Revisá el formato de cada servidor.":"No hay servidores M3U guardados todavía.")));
      if(partial&&state.globalM3UStatus==="ready")state.globalM3UStatus="partial";
      updateChannelRail();renderContentOnly();
      setStatus(state.globalM3UStatusMessage+(failed.length?" Se detectaron "+failed.length+" servidor(es) con error.":""));
      if(live.length)void loadEpgPrograms();
      return true;
    }catch(error){
      if(requestVersion!==globalM3UPlaylistLoadVersion)return false;
      state.globalM3UStatus="error";
      state.globalM3UStatusMessage=error.message||"No se pudo sincronizar el catálogo M3U.";
      state.globalM3UError=state.globalM3UStatusMessage;
      state.globalM3UErrors=[{sourceLabel:"Catálogo compartido",message:state.globalM3UStatusMessage}];
      setStatus(state.globalM3UStatusMessage);
      if(!state.m3uLive.length&&!state.iptvLoading)void loadArgentinaPlaylist("argentina");
      return false;
    }finally{
      finishCatalogSync(syncKey);
      if(requestVersion===globalM3UPlaylistLoadVersion){
        state.globalM3UPlaylistBusy=false;
        renderContentOnly();
      }
    }
  }

  function renderAccountsPage() {
    const selected=XUPER_ACCOUNT_PROVIDERS.find(item=>item.id===state.accountSelectedProvider)||XUPER_ACCOUNT_PROVIDERS[0];
    const note=state.accountNotes[selected.id]||{text:"",updatedAt:null};
    const cards=XUPER_ACCOUNT_PROVIDERS.map(item=>
      '<button type="button" class="xcat-account-card'+(item.id===selected.id?' active':'')+'" data-account-provider="'+item.id+'" aria-pressed="'+String(item.id===selected.id)+'">'+
      '<span class="xcat-account-logo-wrap"><img class="xcat-account-logo" src="'+item.logo+'" alt="Logo de '+esc(item.name)+'" loading="lazy" decoding="async"><span class="xcat-account-brand">'+esc(item.brand)+'</span></span>'+
      '<strong>'+esc(item.name)+'</strong><small>'+esc(item.file)+'</small></button>'
    ).join("");
    const accessText=state.accountsCanEdit?"Podés editar este archivo porque estás usando la cuenta dueña nxmollpy.":"Modo de lectura: solamente la cuenta dueña nxmollpy puede editar.";
    const updated=note.updatedAt?("Última actualización: "+new Date(note.updatedAt).toLocaleString("es-AR")):"Todavía no hay texto guardado.";
    const save=state.accountsCanEdit
      ? '<div class="xcat-account-editor-actions"><span>Los cambios se comparten con las demás cuentas.</span><button type="button" class="xcat-account-save" data-account-save>Guardar texto</button></div>'
      : '<div class="xcat-account-readonly">Solo lectura · No podés modificar este archivo.</div>';
    return '<section class="xcat-accounts-page">'+
      '<header class="xcat-accounts-heading"><div><span class="xcat-kicker">BIBLIOTECA COMPARTIDA</span><h2>Cuentas</h2><p>Notas compartidas de los servicios. Elegí un logo para abrir su archivo TXT.</p></div>'+
      '<button type="button" class="xcat-secondary xcat-account-refresh" data-account-refresh>↻ Actualizar</button></header>'+
      '<div class="xcat-account-access">'+(state.accountsCanEdit?"✎ EDICIÓN DE DUEÑO":"▣ LECTURA COMPARTIDA")+' · '+esc(accessText)+'</div>'+
      renderGlobalM3USection()+
      (state.accountsError?'<div class="xcat-account-error" role="alert">'+esc(state.accountsError)+'</div>':"")+
      (state.accountsBusy?'<div class="xcat-account-loading"><span class="xcat-spinner"></span>Sincronizando los archivos…</div>':"")+
      '<div class="xcat-account-grid">'+cards+'</div>'+
      '<section class="xcat-account-editor"><header class="xcat-account-editor-head"><div><span class="xcat-kicker">ARCHIVO DE TEXTO</span><h3>'+esc(selected.file)+'</h3><p>'+esc(selected.name)+' · '+esc(updated)+'</p></div><span class="xcat-account-filetag">.TXT</span></header>'+
      '<textarea id="xcat-account-text" maxlength="15000" spellcheck="true" aria-label="Texto compartido de '+esc(selected.name)+'" placeholder="'+(state.accountsCanEdit?"Escribí acá la información que querés compartir…":"Todavía no hay texto guardado.")+'"'+(state.accountsCanEdit?"":" readonly")+'>'+esc(note.text||"")+'</textarea>'+
      '<p class="xcat-account-permission">'+esc(state.accountsCanEdit?"El texto que guardes lo van a poder leer los otros usuarios de MediaChafa.":"El contenido se actualiza cuando tocás Actualizar o volvés a entrar a Cuentas.")+'</p>'+
      save+'</section></section>';
  }
  async function loadAccountNotes(options={}) {
    if(state.accountsBusy)return;
    state.accountsBusy=true;state.accountsError="";state.accountsCanEdit=false;
    if(state.screen==="accounts")renderContentOnly();
    try {
      const token=await accountAuthToken();
      const response=await fetch(ACCOUNT_NOTES_API,{method:"GET",headers:{Authorization:"Bearer "+token,Accept:"application/json"},cache:"no-store"});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"No se pudieron cargar los archivos de Cuentas.");
      state.accountNotes=data.accounts&&typeof data.accounts==="object"?data.accounts:{};
      state.accountsCanEdit=data.canEdit===true;
      if(!(options&&options.skipGlobalM3URefresh)){
        void loadGlobalM3USettings(true).then(()=>{
          if(state.globalM3UCanEdit)void loadGlobalM3UPlaylist(true);
        });
      }
      if(state.accountsCanEdit){
        state.savedIptvOwner=true;
        void loadSavedIptvAccounts();
      }
      state.accountsReady=true;
    } catch(error) {
      state.accountsError=error&&error.message?error.message:"No se pudieron sincronizar los archivos.";
      state.accountsReady=false;
    } finally {
      state.accountsBusy=false;
      if(state.screen==="accounts")renderContentOnly();
    }
  }
  async function saveAccountNote() {
    if(!state.accountsCanEdit){setStatus("Solo la cuenta dueña puede editar estos archivos.");return;}
    const provider=XUPER_ACCOUNT_PROVIDERS.find(item=>item.id===state.accountSelectedProvider);
    const editor=$("xcat-account-text");
    if(!provider||!editor)return;
    const button=root.querySelector("[data-account-save]");
    if(button){button.disabled=true;button.textContent="Guardando…";}
    try {
      const token=await accountAuthToken();
      const response=await fetch(ACCOUNT_NOTES_API+"/"+provider.id,{method:"PUT",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({text:editor.value})});
      const data=await response.json().catch(()=>({}));
      if(!response.ok)throw new Error(data.error||"No se pudo guardar el archivo.");
      state.accountNotes[provider.id]=data.note||{text:editor.value,updatedAt:new Date().toISOString()};
      setStatus("Se guardó "+provider.file+" y ya está disponible para los demás usuarios.");
      renderContentOnly();
    } catch(error) {
      setStatus(error&&error.message?error.message:"No se pudo guardar el archivo.");
      if(button){button.disabled=false;button.textContent="Guardar texto";}
    }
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
      if(state.screen==="cloudstream"||(!state.detail&&!state.playerVisible))renderContentOnly();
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
  function canonicalChannelName(value) {
    const key=norm(value||"")
      .replace(/\b(?:240|360|480|540|576|608|720|1080|1440|2160)p\b/g," ")
      .replace(/\bargentina\b/g," ")
      .replace(/\s+/g," ").trim();
    if(/^(?:television publica|tv publica)$/.test(key))return "tv publica";
    if(key.startsWith("tv universidad")||key.startsWith("television universidad"))return "tv universidad unlp";
    return key;
  }
  function xmltvCategoryLabel(category) {
    const labels={movies:"Películas",series:"Series",documentary:"Documentales",sports:"Deportes",news:"Noticias",kids:"Infantil",anime:"Anime"};
    return labels[category]||"En vivo";
  }
  function channelEpgIds(channel) {
    const raw=channel&&channel.providerData||{};
    return Array.from(new Set([channel&&channel.tvgId,channel&&channel.tvg_id,raw.epg_channel_id,raw.epgChannelId,raw.tvg_id,raw.tvgId,raw.epg_id]
      .map(value=>String(value||"").trim()).filter(Boolean)));
  }
  function currentEpgProgram(channel, now) {
    if(!state.epgReady||!channel)return null;
    const instant=Number(now||Date.now());
    const candidates=[];
    for(const id of channelEpgIds(channel))candidates.push(...(state.epgProgrammes[id]||[]));
    const activeById=candidates.find(program=>Number(program.startMs)<=instant&&Number(program.stopMs)>instant);
    if(activeById)return activeById;
    const names=[channel.title,channel.name].map(value=>canonicalChannelName(value)).filter(Boolean);
    const ids=names.flatMap(name=>state.epgByName[name]||[]);
    for(const id of Array.from(new Set(ids)))candidates.push(...(state.epgProgrammes[id]||[]));
    return candidates.find(program=>Number(program.startMs)<=instant&&Number(program.stopMs)>instant)||null;
  }
  function classifyLiveCategory(channel, program) {
    const programmeText=norm([program&&program.title,program&&program.description,
      Array.isArray(program&&program.categories)?program.categories.join(" "):""].filter(Boolean).join(" "));
    const groupText=norm(channel&&channel.group||"");
    const text=programmeText||groupText;
    if(/documentar|docuserie|naturaleza|biografia|historia real|investigacion/.test(text))return "documentary";
    if(/deporte|sports?|futbol|football|soccer|basket|tenis|formula 1|motogp|olimpiad|rugby|voley/.test(text))return "sports";
    if(/noticias|news|informativo|actualidad|periodistico|periodismo/.test(text))return "news";
    if(/infantil|kids|children|cartoon|dibujos|preescolar|juvenil/.test(text))return "kids";
    if(/anime|animacion japonesa/.test(text))return "anime";
    if(/pelicula|movies?|film|cine|largometraje/.test(text))return "movies";
    if(/serie|series|episodio|temporada|telenovela|novela|sitcom/.test(text))return "series";
    if(program&&Array.isArray(program.categories)){
      const cat=norm(program.categories.join(" "));
      if(/film|movie/.test(cat))return "movies";
      if(/tv|series|episode/.test(cat))return "series";
    }
    if(/documentar|docuserie/.test(groupText))return "documentary";
    if(/deporte|sports?/.test(groupText))return "sports";
    if(/noticias|news/.test(groupText))return "news";
    if(/infantil|kids|children/.test(groupText))return "kids";
    if(/anime/.test(groupText))return "anime";
    if(/pelicula|movies?|cine|film/.test(groupText))return "movies";
    if(/serie|series/.test(groupText))return "series";
    return "";
  }
  async function loadEpgPrograms() {
    if(state.epgBusy)return;
    state.epgBusy=true;
    try{
      const data=await fetchJson(new URL("/api/xupertv/epg",location.origin).href);
      if(!data||!Array.isArray(data.programmes))throw new Error("La guía no devolvió una programación XMLTV válida.");
      const programmes={};
      for(const program of data.programmes){
        if(!program||!program.channelId||!program.title)continue;
        (programmes[String(program.channelId)]||(programmes[String(program.channelId)]=[])).push(program);
      }
      Object.keys(programmes).forEach(id=>programmes[id].sort((a,b)=>Number(a.startMs)-Number(b.startMs)));
      const byName={};
      for(const channel of Array.isArray(data.channels)?data.channels:[]){
        const id=String(channel.id||"");
        for(const name of Array.isArray(channel.displayNames)?channel.displayNames:[]){
          const key=canonicalChannelName(name);
          if(key)(byName[key]||(byName[key]=[])).push(id);
        }
      }
      state.epgChannels=Array.isArray(data.channels)?data.channels:[];
      state.epgProgrammes=programmes;state.epgByName=byName;
      state.epgReady=true;state.epgError="";
      state.epgUpdatedAt=String(data.generatedAt||new Date().toISOString());
      state.epgBusy=false;
      updateChannelRail();
      if(!state.detail)renderContentOnly();
    }catch(error){
      state.epgError=error&&error.message?error.message:"No se pudo actualizar la guía de TV.";
      if(!state.epgReady&&!state.detail)renderContentOnly();
    }finally{state.epgBusy=false;}
  }
  function liveProgrammeItems(includeUnclassified) {
    return argentinaChannels().map(channel=>{
      const program=currentEpgProgram(channel);
      const category=classifyLiveCategory(channel,program);
      if(!category&&!includeUnclassified)return null;
      const channelId=String(channel.id||channel.title);
      return {
        id:"live-"+channelId,type:"live",category:"live",
        title:program&&program.title?program.title:channel.title,
        poster:safeHttp(channel.poster),
        synopsis:program&&program.description||"Señal de televisión en vivo.",
        genres:category?[xmltvCategoryLabel(category)]:[],year:"",
        stationName:String(channel.title||"Canal en vivo"),liveChannelId:channelId,
        liveCategory:category,liveCategoryLabel:xmltvCategoryLabel(category),
        liveStartMs:program&&program.startMs,liveStopMs:program&&program.stopMs,
        source:"TV en vivo",sourceName:channel.sourceLabel||channel.group||"ZenPlay",
        providerData:channel.providerData||{liveChannelId:channelId}
      };
    }).filter(Boolean);
  }
  function argentinaChannels() {
    const extra=state.providerLive.concat(state.m3uLive).map((item,index)=>Object.assign({
      id:"external-tv-"+index,code:"TV",sourceType:"external"
    },item));
    const seen=new Set();
    const all=ARGENTINA_CHANNELS.concat(extra).filter(item=>{
      const key=canonicalChannelName(item.title);
      if(!key||seen.has(key))return false;
      seen.add(key);
      return true;
    });
    const priority=[
      "tv publica","tn","c5n","a24","canal 26","el nueve",
      "canal 10 cordoba","tv universidad","el trece","telefe","america tv",
      "canal 10 mar del plata","canal provincial","net tv"
    ];
    const rank=item=>{
      const title=norm(item.title||"");
      const found=priority.findIndex(name=>title.includes(name));
      return found<0?priority.length:found;
    };
    return all.sort((a,b)=>rank(a)-rank(b)).slice(0,800);
  }
  function renderArgentinaChannels() {
    const allItems=state.savedIptvSelected?state.m3uLive:argentinaChannels();
    const groups=state.savedIptvSelected
      ? Array.from(new Set(state.m3uLive.map(item=>String(item.group||"TV en vivo")))).sort((a,b)=>a.localeCompare(b,"es"))
      : [];
    const items=state.savedIptvSelected&&state.savedIptvGroup!=="all"
      ? allItems.filter(item=>String(item.group||"TV en vivo")===state.savedIptvGroup)
      : allItems;
    const rows=items.map(item=>{
      const id=esc(item.id);
      const mark=item.poster
        ? '<img src="'+esc(item.poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">'
        : '<span class="xcat-channel-mark">'+esc(item.code||String(item.title||"TV").slice(0,3).toUpperCase())+'</span>';
      const programme=currentEpgProgram(item);
      const label=programme?programme.title:(item.group||"En vivo");
      const category=classifyLiveCategory(item,programme);
      return '<button type="button" class="xcat-channel-item'+(state.livePlaying&&state.livePlaying.id===item.id?" active":"")+'" data-tv-channel="'+id+'">'+
        mark+'<span class="xcat-channel-copy"><strong>'+esc(item.title)+'</strong><small class="xcat-channel-current">'+esc(label)+(category?" · "+xmltvCategoryLabel(category):"")+'</small></span><span class="xcat-channel-play">▶</span></button>';
    }).join("");
    const playlists=Object.entries(IPTV_PLAYLISTS).map(([key,playlist])=>
      '<button type="button" data-load-argentina="'+key+'" class="'+(state.iptvPlaylist===key?"active":"")+'" '+(state.iptvLoading?"disabled":"")+'>'+esc(playlist.label)+'</button>'
    ).join("");
    const savedAccountPicker=state.savedIptvOwner&&state.savedIptvVisible
      ? '<select id="xcat-saved-iptv-select" aria-label="Elegir una cuenta IPTV" '+(state.savedIptvBusy?"disabled":"")+'>'+
        '<option value="">Seleccioná una cuenta privada…</option>'+
        state.savedIptvAccounts.map(account=>'<option value="'+esc(account.id)+'" '+(account.id===state.savedIptvSelected?"selected":"")+'>'+esc(account.label)+'</option>').join("")+
        '</select>'
      : "";
    const savedIptvFeedback=state.savedIptvOwner
      ? '<div class="xcat-iptv-import-feedback" role="status" aria-live="polite">'+esc(state.savedIptvStatus||"Todavía no hay un catálogo privado cargado.")+'</div>'
      : "";
    const savedGroupPicker=state.savedIptvSelected&&groups.length
      ? '<select id="xcat-saved-iptv-category" aria-label="Filtrar categoría IPTV">'+
        '<option value="all" '+(state.savedIptvGroup==="all"?"selected":"")+'>'+"Todas las categorías ("+groups.length+")"+'</option>'+
        groups.map(group=>'<option value="'+esc(group)+'" '+(group===state.savedIptvGroup?"selected":"")+'>'+esc(group)+'</option>').join("")+
        '</select>'
      : "";
    const activeSource=state.savedIptvSelectedLabel
      ? "Fuente privada: "+esc(state.savedIptvSelectedLabel)
      : "Fuente activa: "+esc((IPTV_PLAYLISTS[state.iptvPlaylist]||IPTV_PLAYLISTS.argentina).label);
    return '<aside class="xcat-channel-rail"><header class="xcat-channel-head"><div><span class="xcat-kicker">EN VIVO · IPTV</span><h2>Televisión en vivo</h2><small>'+items.length+' canales cargados</small></div>'+
      '<span class="xcat-live-dot"></span></header><div class="xcat-channel-tools">'+playlists+savedAccountPicker+savedGroupPicker+savedIptvFeedback+'</div>'+
      '<div class="xcat-channel-list">'+rows+'</div><div class="xcat-channel-foot">'+
      (state.iptvLoading?"Cargando lista IPTV…":activeSource)+
      ' · Podés cambiar de lista cuando quieras.</div></aside>';
  }
  async function refreshSavedIptvOwner() {
    try {
      const session=typeof window.mediaChafaBetaAuth==="function"?await window.mediaChafaBetaAuth():null;
      state.savedIptvOwner=Boolean(session&&session.token&&session.owner&&!session.anonymous);
    } catch {
      state.savedIptvOwner=false;
    }
    if(state.savedIptvOwner)void loadSavedIptvAccounts();
    else {
      state.savedIptvStatus="";
      updateChannelRail();
    }
  }
  async function loadSavedIptvAccounts() {
    if(!state.savedIptvOwner){state.savedIptvStatus="Iniciá sesión con la cuenta dueña para usar el catálogo privado.";updateChannelRail();return;}
    if(state.savedIptvBusy)return;
    if(state.savedIptvAccounts.length){
      state.savedIptvVisible=true;
      state.savedIptvStatus="Catálogo privado guardado: "+state.savedIptvAccounts.length+" cuentas.";
      updateChannelRail();
      if(!state.savedIptvCatalogReady&&!state.savedIptvCatalogBusy)void loadSavedXtreamCatalog(false);
      return;
    }
    state.savedIptvBusy=true;
    state.savedIptvStatus="Comprobando el catálogo privado guardado…";
    updateChannelRail();
    try{
      const token=await accountAuthToken();
      const response=await fetch(XUPER_IPTV_API+"/accounts",{
        method:"GET",headers:{Authorization:"Bearer "+token},credentials:"omit",cache:"no-store"
      });
      const data=await response.json().catch(()=>({}));
      if(!response.ok){
        if(response.status===404){
          state.savedIptvAccounts=[];
          state.savedIptvVisible=false;
          state.savedIptvStatus="Todavía no hay cuentas privadas. Añadí un TXT con enlaces Xtream para empezar.";
          return;
        }
        throw new Error(data.error||"No se pudieron cargar las cuentas privadas.");
      }
      state.savedIptvAccounts=Array.isArray(data.accounts)?data.accounts.filter(item=>item&&item.id&&item.label):[];
      state.savedIptvVisible=state.savedIptvAccounts.length>0;
      state.savedIptvStatus=state.savedIptvAccounts.length
        ?"Catálogo privado guardado: "+state.savedIptvAccounts.length+" cuentas. Elegí una para cargar sus canales."
        :"El almacenamiento respondió, pero no contiene cuentas privadas.";
      if(state.savedIptvAccounts.length)void loadSavedXtreamCatalog(false);
    }catch(error){
      state.savedIptvAccounts=[];
      state.savedIptvVisible=false;
      state.savedIptvStatus="Error al consultar el catálogo: "+(error.message||"falló la conexión.");
    }finally{
      state.savedIptvBusy=false;
      updateChannelRail();
    }
  }

  async function savedIptvRequest(path, params, options) {
    const token=await accountAuthToken();
    const url=new URL(XUPER_IPTV_API+path);
    Object.entries(params||{}).forEach(([key,value])=>url.searchParams.set(key,String(value)));
    const response=await fetch(url.href,Object.assign({
      method:"GET",headers:{Authorization:"Bearer "+token},credentials:"omit",cache:"no-store"
    },options||{}));
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.error||"No se pudo consultar el catálogo privado.");
    return data;
  }
  async function loadSavedXtreamCatalog(force) {
    if(!state.savedIptvOwner||state.savedIptvCatalogBusy)return;
    state.savedIptvCatalogBusy=true;
    const syncKey="saved-iptv-"+Date.now();
    beginCatalogSync(syncKey,"Cuentas privadas");
    state.savedIptvStatus="Cargando películas, series y canales de todas las cuentas privadas…";
    updateChannelRail();
    try{
      let offset=0;
      const data={movies:[],series:[],live:[],categories:{movies:[],series:[],live:[]},successfulAccounts:0,failedAccounts:0,totalAccounts:state.savedIptvAccounts.length};
      do{
        const page=await savedIptvRequest("/catalog",{offset,refresh:force?1:0});
        const pageMovies=Array.isArray(page.movies)?page.movies:[];
        const pageSeries=Array.isArray(page.series)?page.series:[];
        const pageLive=Array.isArray(page.live)?page.live:[];
        data.movies.push(...pageMovies);data.series.push(...pageSeries);data.live.push(...pageLive);
        addCatalogSyncItems(syncKey,pageMovies.length+pageSeries.length+pageLive.length);
        data.categories.movies.push(...(page.categories&&page.categories.movies||[]));
        data.categories.series.push(...(page.categories&&page.categories.series||[]));
        data.categories.live.push(...(page.categories&&page.categories.live||[]));
        data.successfulAccounts+=Number(page.successfulAccounts||0);data.failedAccounts+=Number(page.failedAccounts||0);
        data.totalAccounts=Number(page.totalAccounts||data.totalAccounts);
        offset=page.nextOffset===null||page.nextOffset===undefined?null:Number(page.nextOffset);
        if(offset!==null){state.savedIptvStatus="Cargando catálogo Xtream… "+Math.min(offset,data.totalAccounts)+" de "+data.totalAccounts+" cuentas.";updateChannelRail();}
        force=false;
      }while(offset!==null);
      const categoryMap=(categories)=>new Map((categories||[]).map(c=>[String(c.accountId)+":"+String(c.category_id),String(c.category_name||"")]));
      const decorate=(items,categories)=>{const names=categoryMap(categories);return (items||[]).map(raw=>Object.assign({},raw,{
        category_name:raw.category_name||names.get(String(raw.accountId)+":"+String(raw.category_id))||raw.accountLabel||"Sin categoría"
      }));};
      data.movies=decorate(data.movies,data.categories.movies);
      data.series=decorate(data.series,data.categories.series);
      data.live=decorate(data.live,data.categories.live);
      const mapItems=(items,type)=>items.map(raw=>{
        const item=fromXtream(raw,type);
        if(!item)return null;
        const accountId=String(raw.accountId||"");
        const providerId=String(type==="series"?(raw.series_id||raw.id):(raw.stream_id||raw.id));
        item.id="saved:"+accountId+":"+type+":"+providerId;
        item.source="Tu servidor";
        item.sourceName=String(raw.accountLabel||"Cuenta privada");
        item.providerData=Object.assign({},raw,{providerType:"saved-xtream",providerId,accountId});
        return item;
      }).filter(Boolean);
      state.providerMovies=mapItems(Array.isArray(data.movies)?data.movies:[],"movie");
      state.providerSeries=mapItems(Array.isArray(data.series)?data.series:[],"series");
      state.providerLive=(Array.isArray(data.live)?data.live:[]).map(raw=>({
        id:"saved-live:"+String(raw.accountId)+":"+String(raw.stream_id||raw.id),
        title:String(raw.name||"Canal"),poster:safeHttp(raw.stream_icon),
        group:String(raw.category_name||raw.accountLabel||"TV en vivo"),
        tvgId:String(raw.epg_channel_id||raw.tvg_id||""),
        providerData:Object.assign({},raw,{providerType:"saved-xtream",providerId:String(raw.stream_id||raw.id),accountId:String(raw.accountId||"")}),
        sourceType:"saved-xtream",sourceLabel:String(raw.accountLabel||"Cuenta privada")
      }));
      state.savedIptvCatalogReady=true;
      state.sourceLabel="Catálogo privado · "+Number(data.successfulAccounts||0)+" cuentas";
      state.savedIptvStatus="Catálogo listo: "+state.providerMovies.length+" películas, "+state.providerSeries.length+" series y "+state.providerLive.length+" canales. "+
        Number(data.failedAccounts||0)+" cuentas sin respuesta.";
      renderContentOnly();
      setStatus(state.savedIptvStatus);
    }catch(error){
      state.savedIptvStatus="No se pudo cargar el catálogo Xtream: "+(error.message||"error de conexión.");
      setStatus(state.savedIptvStatus);
    }finally{
      finishCatalogSync(syncKey);
      state.savedIptvCatalogBusy=false;
      updateChannelRail();
    }
  }

  async function connectSavedIptvAccount(accountId) {
    const account=state.savedIptvAccounts.find(item=>String(item.id)===String(accountId));
    if(!account||!state.savedIptvOwner)return;
    if(state.savedIptvBusy)return;
    state.savedIptvBusy=true;
    state.savedIptvConnecting=true;
    updateChannelRail();
    try{
      const token=await accountAuthToken();
      const url=XUPER_IPTV_API+"/playlist?account="+encodeURIComponent(account.id);
      const response=await fetch(url,{method:"GET",headers:{Authorization:"Bearer "+token},credentials:"omit",cache:"no-store"});
      if(!response.ok){
        const errorData=await response.json().catch(()=>({}));
        throw new Error(errorData.error||"No se pudo cargar la cuenta seleccionada.");
      }
      const playlist=await response.text();
      if(playlist.length>32*1024*1024)throw new Error("La lista supera el límite de 32 MB.");
      if(!/^\s*#EXTM3U/i.test(playlist))throw new Error("El proveedor no devolvió una lista M3U válida para esta cuenta.");
      state.screen="live";
      const layout=root.querySelector(".xcat-tv-layout");
      if(layout)layout.dataset.screen="live";
      importM3U(playlist,account.label,null);
      state.savedIptvSelected=String(account.id);
      state.savedIptvSelectedLabel=String(account.label);
      state.savedIptvGroup="all";
      state.savedIptvVisible=true;
      updateChannelRail();
      renderContentOnly();
      state.savedIptvStatus="Cuenta cargada: "+account.label+". "+state.m3uLive.length+" canales disponibles; elegí uno para reproducirlo.";
      setStatus(state.savedIptvStatus);
    }catch(error){
      state.savedIptvStatus="No se pudo cargar la cuenta: "+(error.message||"falló la conexión.");
      setStatus(state.savedIptvStatus);
    }finally{
      state.savedIptvBusy=false;
      state.savedIptvConnecting=false;
      updateChannelRail();
    }
  }
  async function loadArgentinaPlaylist(kind) {
    const playlist=IPTV_PLAYLISTS[kind]||IPTV_PLAYLISTS.argentina;
    const source=kind in IPTV_PLAYLISTS?kind:"argentina";
    state.savedIptvSelected="";state.savedIptvSelectedLabel="";state.savedIptvGroup="all";
    const requestId=++state.iptvRequestId;
    const autoPlayFirst=!state.iptvInitialized;
    state.iptvPlaylist=source;
    state.iptvLoading=true;
    // Solo se actualiza el panel lateral: el reproductor y su orientación quedan intactos.
    updateChannelRail();
    setStatus("Actualizando canales: "+playlist.label+"… La reproducción actual no se interrumpe.");
    try{
      const playlistUrl=new URL("/api/xupertv/playlist",location.origin);
      playlistUrl.searchParams.set("source",source);
      const response=await fetch(playlistUrl.href,{mode:"cors",credentials:"omit",cache:"no-store"});
      if(!response.ok)throw new Error("La lista respondió HTTP "+response.status+".");
      const text=await response.text();
      if(text.length>12*1024*1024)throw new Error("La lista IPTV supera el límite de 12 MB.");
      if(!/^\s*#EXTM3U/i.test(text))throw new Error("El servidor no devolvió una lista M3U válida.");
      if(requestId!==state.iptvRequestId)return;
      if(!window.mediaChafaTV||typeof window.mediaChafaTV.parsePlaylist!=="function"){
        throw new Error("El parser IPTV todavía no está disponible. Actualizá la página e intentá de nuevo.");
      }
      const parsedChannels=window.mediaChafaTV.parsePlaylist(text,playlist.url);
      const argentinaSource=["argentina","laplata","buenosaires"].includes(source);
      const seenStreamUrls=new Set();
      const supportedChannels=parsedChannels.filter(channel=>{
        if(!isPlayableHlsUrl(channel.url))return false;
        if(argentinaSource&&!isCoreArgentinaChannel(channel))return false;
        const url=safeHttp(channel.url);
        if(seenStreamUrls.has(url))return false;
        seenStreamUrls.add(url);
        return true;
      });
      const nextChannels=supportedChannels.map((channel,index)=>({
        id:"iptv-"+index,code:"TV",title:channel.name,
        poster:safeHttp(channel.logo),group:channel.group||"TV en vivo",
        tvgId:channel.tvgId||"",
        userAgent:channel.userAgent||"",referrer:channel.referrer||"",
        providerData:{url:channel.url,sourceName:"IPTV · "+playlist.label,userAgent:channel.userAgent||"",referrer:channel.referrer||""},
        sourceType:"m3u",sourceLabel:"IPTV · "+playlist.label
      }));
      if(!nextChannels.length)throw new Error("Esta lista no tiene señales HLS compatibles con el reproductor web. Se conservó la lista anterior.");
      state.m3uLive=nextChannels;
      updateChannelRail();
      renderContentOnly();
      const skipped=parsedChannels.length-nextChannels.length;
      setStatus("Lista "+playlist.label+": "+nextChannels.length+" señales HLS compatibles."+
        (skipped?" Se omitieron "+skipped+" enlaces que el navegador no puede reproducir.":"")+
        " El video actual siguió reproduciéndose.");
    }catch(error){
      if(requestId===state.iptvRequestId){
        updateChannelRail();
        setStatus((error&&error.message?error.message:"No se pudo cargar la lista IPTV.")+" Se conservó la lista anterior y la reproducción actual.");
      }
    }finally{
      if(requestId===state.iptvRequestId){
        state.iptvLoading=false;
        state.iptvInitialized=true;
        updateChannelRail();
        // El primer canal solo se inicia en la carga inicial de ZenPlay, nunca al cambiar de región.
        if(autoPlayFirst&&state.screen==="live"&&!state.livePlaying&&!state.playerVisible){
          const first=state.m3uLive[0]||ARGENTINA_CHANNELS[0];
          if(first)void playLive(first);
        }
      }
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
      '<button class="xcat-system-icon xcat-stop-channel" type="button" data-stop-channel '+(state.livePlaying?'':'disabled')+' title="Detener canal y volver a elegir" aria-label="Detener canal y volver a elegir">■</button>'+
      '<span class="xcat-system-divider" aria-hidden="true"></span>'+
      '<div class="xcat-network-state" id="xcat-network-state" title="Estado de conexión">'+
        '<span class="xcat-wifi-bars" id="xcat-wifi-bars" data-level="0" aria-hidden="true"><i></i><i></i><i></i><i></i></span>'+
        '<span class="xcat-network-copy"><strong id="xcat-network-label">Comprobando</strong><small id="xcat-network-detail">Estado de red</small></span></div>'+
      '<time class="xcat-system-clock" id="xcat-system-clock" aria-label="Hora local">--:--</time>'+
      '<button class="xcat-system-icon xcat-accessibility" type="button" data-system-action="accessibility" aria-pressed="false" title="Accesibilidad" aria-label="Activar modo de accesibilidad">'+
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2.2" fill="currentColor"/><path d="M4 8.5h16M12 8.5v5.1m0 0-4.2 6.1m4.2-6.1 4.2 6.1M7.5 8.5l-1.7 5m10.7-5 1.7 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>'+
      '<button class="xcat-system-icon xcat-system-exit" type="button" data-system-action="toggle-horizontal" title="Salir del modo horizontal" aria-label="Salir del modo horizontal">⤢</button></div>';
  }
  function updateSystemStatus() {
    const clock=$("xcat-system-clock");
    if(clock) {
      const now=new Date();
      clock.textContent=systemClockFormatter.format(now);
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
    window.__knmollpyXuperStatusTimer=setInterval(updateSystemStatus,30000);
    window.addEventListener("online",updateSystemStatus);
    window.addEventListener("offline",updateSystemStatus);
    const connection=navigator.connection||navigator.mozConnection||navigator.webkitConnection;
    if(connection&&connection.addEventListener)connection.addEventListener("change",updateSystemStatus);
  }

  function renderPlayer() {
    const idle=state.playerVisible?"":'<div class="xcat-tv-idle"><div class="xcat-loading-orbit" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><strong>Esperando señal</strong><small>Elegí un canal de la lista de TV</small></div>';
    const officialLink=state.livePlaying&&state.livePlaying.channelId
      ? '<a class="xcat-player-official-link" href="https://www.youtube.com/channel/'+encodeURIComponent(state.livePlaying.channelId)+'/live" target="_blank" rel="noopener noreferrer">Abrir señal oficial ↗</a>'
      : "";
    return '<section class="xcat-player'+(state.playerVisible?" is-playing":" is-idle")+'" id="xcat-player">'+
      '<div class="xcat-player-frame"><video id="xt-video" controls playsinline webkit-playsinline preload="metadata" controlslist="nodownload nofullscreen noremoteplayback"></video>'+idle+
      '<button class="xcat-icon-button xcat-player-fullscreen" type="button" data-toggle-fullscreen aria-label="Ampliar video" title="Ampliar video">⛶</button></div>'+
      '<div class="xcat-player-heading"><div><span class="xcat-kicker">'+(state.livePlaying?"EN VIVO":"KNMOLLPY")+'</span><strong id="xcat-player-title">'+esc(state.livePlaying&&state.livePlaying.title||"knmollpy")+'</strong></div>'+
      '<div class="xcat-player-controls">'+officialLink+
      '<button class="xcat-icon-button" type="button" data-close-player '+(state.playerVisible?"":"hidden")+' aria-label="Detener reproducción" title="Detener">×</button></div></div>'+
      '<div class="xcat-track-controls" id="xcat-track-controls" hidden></div>'+
      '<div class="xcat-player-status" id="xt-status" role="status">'+(state.playerVisible?"Preparando reproducción…":"Listo para reproducir")+'</div>'+
      '<div class="xcat-player-extra"><strong id="xt-now-title">'+esc(state.livePlaying&&state.livePlaying.title||"knmollpy")+'</strong><small id="xt-now-subtitle">'+esc(state.livePlaying&&state.livePlaying.group||"TV Argentina · Películas · Series · Anime")+'</small></div></section>';
  }
  function syncChannelSelection() {
    root.querySelectorAll("[data-tv-channel]").forEach(button=>{
      button.classList.toggle("active",Boolean(state.livePlaying&&String(button.dataset.tvChannel)===String(state.livePlaying.id)));
    });
  }

  function syncChannelRailState() {
    if(!root)return;
    root.classList.toggle("xcat-channels-collapsed",Boolean(state.channelsCollapsed));
  }
  function setChannelRailCollapsed(collapsed) {
    state.channelsCollapsed=Boolean(collapsed);
    syncChannelRailState();
  }
  function updateChannelRail() {
    const rail=root.querySelector(".xcat-channel-rail");
    if(rail)rail.outerHTML=renderArgentinaChannels();
    syncSavedIptvHeaderAction();
    syncChannelRailState();
    syncChannelSelection();
  }

  function updatePlayerPresentation(title,subtitle,isLive) {
    state.playerVisible=true;
    setChannelRailCollapsed(Boolean(isLive));
    const stopChannelButton=root.querySelector("[data-stop-channel]");
    if(stopChannelButton)stopChannelButton.disabled=!isLive;
    enterPlaybackFullscreen();
    const player=$("xcat-player");
    if(player){player.classList.remove("is-idle");player.classList.add("is-playing");}
    const idle=root.querySelector(".xcat-tv-idle");if(idle)idle.remove();
    const heading=$("xcat-player-title");if(heading)heading.textContent=title||"Reproduciendo";
    const now=$("xt-now-title");if(now)now.textContent=title||"Reproduciendo";
    const sub=$("xt-now-subtitle");if(sub)sub.textContent=subtitle||"";
    const kicker=root.querySelector(".xcat-player-heading .xcat-kicker");
    if(kicker)kicker.textContent=isLive?"EN VIVO":"REPRODUCIENDO";
    const close=root.querySelector("[data-close-player]");if(close)close.hidden=false;
    const tracks=$("xcat-track-controls");if(tracks){tracks.hidden=true;tracks.replaceChildren();}
    const content=$("xcat-content");if(content)content.hidden=true;
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    const controls=root.querySelector(".xcat-player-controls");
    if(controls){
      const old=controls.querySelector(".xcat-player-official-link");if(old)old.remove();
      if(state.livePlaying&&state.livePlaying.channelId){
        const link=document.createElement("a");
        link.className="xcat-player-official-link";
        link.href="https://www.youtube.com/channel/"+encodeURIComponent(state.livePlaying.channelId)+"/live";
        link.target="_blank";link.rel="noopener noreferrer";link.textContent="Abrir señal oficial ↗";
        controls.insertBefore(link,controls.firstChild);
      }
    }
    syncChannelSelection();
  }

  function ensureVideoElement() {
    const frame=root.querySelector(".xcat-player-frame");if(!frame)return null;
    let video=frame.querySelector("#xt-video");
    if(!video){
      video=document.createElement("video");video.id="xt-video";
      video.controls=true;video.playsInline=true;video.setAttribute("webkit-playsinline","");
      video.preload="metadata";video.setAttribute("controlslist","nodownload nofullscreen noremoteplayback");
      const fullscreenButton=frame.querySelector(".xcat-player-fullscreen");
      if(fullscreenButton)frame.replaceChildren(video,fullscreenButton);
      else frame.replaceChildren(video);
    }
    return video;
  }

  async function stopPlaybackInPlace(fromHistory) {
    const hadGuard=state.immersiveHistoryGuard;
    if(state.videoFullscreen||root.classList.contains("is-video-fullscreen"))await exitVideoFullscreen();
    const keepHorizontal=Boolean(root.classList.contains("is-fullscreen")||document.fullscreenElement===root);
    const keepLandscapeFallback=Boolean(root.classList.contains("is-landscape-fallback"));
    state.immersiveHistoryGuard=false;state.playbackImmersive=false;
    state.playerVisible=false;state.livePlaying=null;
    state.channelsCollapsed=false;
    syncChannelRailState();
    state.detail=null;state.detailBusy=false;state.detailError="";
    state.videoFullscreen=false;state.wasAppFullscreenBeforeVideo=false;state.wasLandscapeFallbackBeforeVideo=false;
    root.classList.remove("is-video-fullscreen","is-video-landscape-fallback");
    root.classList.toggle("is-fullscreen",keepHorizontal);
    root.classList.toggle("is-landscape-fallback",keepHorizontal&&keepLandscapeFallback);
    document.documentElement.classList.remove("xcat-video-lock");
    document.body.classList.remove("xcat-video-lock");
    if(!keepHorizontal&&document.fullscreenElement===root){try{await document.exitFullscreen();}catch{}}
    if(!keepHorizontal){
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch{}
    }
    try{if(window.mediaChafaTV&&window.mediaChafaTV.stop)await window.mediaChafaTV.stop();}catch{}
    const frame=root.querySelector(".xcat-player-frame");
    if(frame){
      const video=document.createElement("video");video.id="xt-video";
      video.controls=true;video.playsInline=true;video.setAttribute("webkit-playsinline","");
      video.preload="metadata";video.setAttribute("controlslist","nodownload");
      const idle=document.createElement("div");idle.className="xcat-tv-idle";
      idle.innerHTML='<div class="xcat-loading-orbit" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></div><strong>ZenPlay</strong><small>Elegí un canal o una película.</small>';
      const fullscreenButton=getFullscreenOverlayButton(frame);
      frame.replaceChildren(video,idle,fullscreenButton);
    }
    const player=$("xcat-player");if(player){player.classList.remove("is-playing");player.classList.add("is-idle");}
    const title=$("xcat-player-title");if(title)title.textContent="Elegí un canal";
    const now=$("xt-now-title");if(now)now.textContent="ZenPlay";
    const sub=$("xt-now-subtitle");if(sub)sub.textContent="TV en vivo · Películas · Series";
    const kicker=root.querySelector(".xcat-player-heading .xcat-kicker");if(kicker)kicker.textContent="ZENPLAY";
    const close=root.querySelector("[data-close-player]");if(close)close.hidden=true;
    const stopChannelButton=root.querySelector("[data-stop-channel]");if(stopChannelButton)stopChannelButton.disabled=true;
    const content=$("xcat-content");if(content)content.hidden=false;
    const detail=$("xcat-detail");if(detail)detail.classList.add("hidden");
    const tracks=$("xcat-track-controls");if(tracks){tracks.hidden=true;tracks.replaceChildren();}
    const link=root.querySelector(".xcat-player-official-link");if(link)link.remove();
    syncChannelSelection();
    setStatus("Reproducción detenida. Seguís en ZenPlay.");
    if(hadGuard&&!fromHistory){try{if(history.state&&history.state.xuperTvInline)history.back();}catch{}}
  }

  function hiddenPlayerNodes() {
    return '<div class="xcat-hidden-player" aria-hidden="true"><span id="xt-source-name"></span><span id="xt-total-channels"></span><span id="xt-channel-count"></span>'+
      '<input id="xt-search"><select id="xt-category"></select><div id="xt-channel-list"></div></div>';
  }
  function sourceForm() {
    let savedUrl="";
    try{savedUrl=localStorage.getItem(M3U_SOURCE_STORAGE_KEY)||"";}catch(_error){}
    return '<div class="xcat-sheet-backdrop" data-close-source></div><div class="xcat-sheet-panel xcat-m3u-sheet">'+
      '<div class="xcat-sheet-head"><div><span class="xcat-kicker">TU CATÁLOGO</span><h2>Añadir lista M3U</h2><p>Pegá el enlace M3U de tu proveedor. No hacen falta usuario ni contraseña por separado.</p></div><button type="button" class="xcat-icon-button" data-close-source aria-label="Cerrar">×</button></div>'+
      '<form id="xcat-m3u-url-form"><label for="xcat-m3u-url">Enlace de la lista M3U / M3U8</label>'+
      '<input id="xcat-m3u-url" type="url" inputmode="url" autocomplete="url" required maxlength="4000" value="'+esc(savedUrl)+'" placeholder="https://servidor/lista.m3u">'+
      '<button class="xcat-primary xcat-full" id="xcat-m3u-submit" type="submit">＋ Añadir al catálogo</button>'+
      '<p class="xcat-form-note">La lista se ordena automáticamente en Películas, Series y En vivo. El enlace se guarda únicamente en este dispositivo para volver a cargarla al abrir ZenPlay. Mantenelo privado si incluye datos de acceso.</p>'+
      '<div class="xcat-source-error" id="xcat-source-error" role="status" aria-live="polite"></div></form></div>';
  }
  function captureFocusedInput(container) {
    const active=document.activeElement;
    if(!container||!active||!container.contains(active)||!active.matches("input,textarea"))return null;
    let start=null,end=null,direction="none";
    try{start=active.selectionStart;end=active.selectionEnd;direction=active.selectionDirection||"none";}catch(_error){}
    return {id:active.id,value:active.value,start,end,direction};
  }
  function restoreFocusedInput(container,snapshot) {
    if(!container||!snapshot||!snapshot.id)return;
    const control=Array.from(container.querySelectorAll("input,textarea")).find(node=>node.id===snapshot.id);
    if(!control)return;
    if(control.value!==snapshot.value)control.value=snapshot.value;
    requestAnimationFrame(()=>{
      if(!control.isConnected)return;
      try{control.focus({preventScroll:true});}catch(_error){control.focus();}
      if(snapshot.start!==null&&typeof control.setSelectionRange==="function"){
        try{control.setSelectionRange(snapshot.start,snapshot.end,snapshot.direction||"none");}catch(_error){}
      }
    });
  }

  function renderSavedIptvHeaderAction() { return ""; }
  function syncSavedIptvHeaderAction() {
    const slot=$("xcat-private-iptv-action");
    if(slot)slot.innerHTML=renderSavedIptvHeaderAction();
  }

  function renderShell() {
    const focusedInput=captureFocusedInput(root);
    const tabs=[
      ["live","◉","EN VIVO","REPRODUCCIÓN"],
      ["home","⌂","INICIO","REPRODUCCIÓN"],
      ["featured","✦","DESTACADOS","REPRODUCCIÓN"],
      ["new","◷","NOVEDADES","REPRODUCCIÓN"],
      ["ranking","★","RANKING","REPRODUCCIÓN"],
      ["all","▦","TODO","CATÁLOGOS"],
      ["movies","▣","PELÍCULAS","CATÁLOGOS"],
      ["series","▤","SERIES","CATÁLOGOS"],
      ["anime","✧","ANIME","CATÁLOGOS"],
      ["kids","♧","INFANTIL","CATÁLOGOS"],
      ["documentary","▤","DOCUMENTALES","CATÁLOGOS"],
      ["sports","⚽","DEPORTES","CATÁLOGOS"],
      ["news","◉","NOTICIAS","CATÁLOGOS"],
      ["specials","✪","ESPECIALES","CATÁLOGOS"],
      ["free","☆","GRATIS","BIBLIOTECA"],
      ["mylist","♥","MI LISTA","BIBLIOTECA"],
      ["cloudstream","⌕","EXPLORAR","BIBLIOTECA"],
      ["accounts","▤","CUENTAS","BIBLIOTECA"],
      ["catalog","▦","CATÁLOGO","GESTIÓN"]
    ];
    const sectionTitle={live:"TV EN VIVO",home:"INICIO",featured:"DESTACADOS",new:"NOVEDADES",ranking:"RANKING",all:"TODO EL CATÁLOGO",movies:"PELÍCULAS",series:"SERIES",kids:"INFANTIL",anime:"ANIME",documentary:"DOCUMENTALES",sports:"DEPORTES",news:"NOTICIAS",specials:"ESPECIALES",free:"GRATIS",mylist:"MI LISTA",cloudstream:"EXPLORAR",accounts:"CUENTAS",catalog:"CATÁLOGO",search:"RESULTADOS"}[state.screen]||"ZENPLAY";
    let currentGroup="";
    const nav=tabs.map(t=>{
      const label=t[3]!==currentGroup?'<div class="xcat-nav-group-label">'+t[3]+'</div>':"";
      currentGroup=t[3];
      return label+'<button type="button" data-go-screen="'+t[0]+'" class="'+(state.screen===t[0]?"active":"")+'"><span>'+t[1]+'</span><strong>'+t[2]+'</strong></button>';
    }).join("");
    root.innerHTML='<div class="xcat-tv-layout" data-screen="'+esc(state.screen)+'">'+
      '<aside class="xcat-sidebar" aria-label="Navegación ZenPlay">'+
        '<div class="xcat-brand-tv"><div class="xcat-brand-mark">Z</div><div><strong>ZENPLAY</strong><small>MEDIA CHAFA</small></div></div>'+
        '<nav class="xcat-side-nav" aria-label="Secciones">'+nav+'</nav>'+
        '<div class="xcat-sidebar-bottom"><small>knmollpy · MEDIA CHAFA</small></div>'+
      '</aside>'+
      '<header class="xcat-fcz-header">'+
        '<div class="xcat-topbar-title"><span class="xcat-kicker">CATÁLOGO MULTIMEDIA</span><strong>'+sectionTitle+'</strong></div>'+
        '<div class="xcat-fcz-tools">'+
          '<label class="xcat-search-wrap"><span>⌕</span><input id="xcat-search" type="text" inputmode="search" enterkeyhint="search" placeholder="Buscar películas, series y anime…" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></label>'+
          '<span id="xcat-private-iptv-action">'+renderSavedIptvHeaderAction()+'</span>'+
          '<a class="xcat-netflix-link" href="https://www.netflix.com/unsupported?nftoken=Bgi%2FxOvcAxLCAfhlcFna84dBvCKS4BhcwwPZneJT2N980allKjs%2F03X%2BS4wtc7qMucTstjYO2k1RXHalDrG%2F4I9bgsDBgNgCyayceR75gE3y3STKzJY13FrAZqbZOQv5TD%2B3q49N0ClDw2Pux%2B1nDMN4VUP2WB1em3a%2B%2F9i8d7jY%2B2fxNrIufwQSg9Iy5jL4WukKAytmtvdT%2Fu2w%2F4Qx0sTAJ6pkGqTWrHHbG3ObGWF4RdTy4l6nkIU3zjQI2NLO8NmufWU%2BOpptp9KmGAYiDgoMTzBT24ermWSW2zFn" target="_blank" rel="noopener noreferrer" aria-label="Abrir Netflix en una pestaña nueva"><svg class="xcat-netflix-logo" viewBox="0 0 24 28" aria-hidden="true" focusable="false"><path d="M3 1h5.1l7.8 19.2V1H21v26h-5.1L8.1 7.8V27H3z" fill="url(#xcat-netflix-gradient)"/><defs><linearGradient id="xcat-netflix-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6121d"/><stop offset="1" stop-color="#b1060e"/></linearGradient></defs></svg><span>NETFLIX</span></a>'+
          '<a class="xcat-crunchyroll-link" href="https://www.crunchyroll.com/es" target="_blank" rel="noopener noreferrer" aria-label="Abrir Crunchyroll en una pestaña nueva"><span class="xcat-crunchyroll-mark" aria-hidden="true">C</span><span>CRUNCHYROLL</span></a>'+'<span class="xcat-owner-pill">knmollpy</span>'+systemStatusMarkup()+
        '</div>'+
        '<div class="xcat-system-toast" id="xcat-system-toast" role="status" aria-live="polite"></div>'+
      '</header>'+
      '<section class="xcat-main-column"><main class="xcat-main-scroll"><div class="xcat-status" id="xcat-status-top"></div><span id="xcat-sync-counter" class="xcat-sync-counter" role="status" aria-live="polite" hidden></span>'+renderPlayer()+
      '<div id="xcat-content">'+renderContent()+'</div><footer class="xcat-footer">knmollpy · Televisión y contenidos multimedia.</footer></main></section>'+
      renderArgentinaChannels()+'</div><section class="xcat-detail hidden" id="xcat-detail" aria-modal="true" role="dialog"></section>'+
      '<section class="xcat-sheet hidden" id="xcat-source-sheet" aria-modal="true" role="dialog">'+sourceForm()+'</section>'+hiddenPlayerNodes();
    syncChannelRailState();
    syncSavedIptvHeaderAction();
    updateCatalogSyncCounter();
    bindInputs();
    syncFullscreenButton();
    updateSystemStatus();
    if(!state.catalogReady&&!state.catalogBusy)void loadCatalogs();
    if(state.screen==="cloudstream"&&!state.cloudStreamReady)void loadCloudStreamPage(true);
    if(state.detail)renderDetail();
    restoreFocusedInput(root,focusedInput);
  }
  function render() { renderShell(); if(state.detail)renderDetail(); }
  function renderContentOnly() {
    const content=$("xcat-content");
    const focusedInput=captureFocusedInput(content);
    if(content)content.innerHTML=renderContent();
    if(state.detail)renderDetail();
    const status=$("xcat-source-status");
    if(status)status.textContent=state.xtream?state.sourceLabel:(state.m3uMovies.length+state.m3uSeries.length+state.m3uLive.length?"Lista importada":"Catálogo");
    bindContentInputs();
    restoreFocusedInput(content,focusedInput);
  }
  function bindContentInputs() {
    const genre=$("xcat-genre");
    if(genre)genre.onchange=()=>{state.genre=genre.value;renderContentOnly();};
    const globalUrl=$("xcat-global-m3u-url");
    if(globalUrl)globalUrl.oninput=()=>{state.globalM3UUrl=globalUrl.value;};
  }
  function showSource() {
    setStatus("La lista M3U se administra desde Cuentas y se comparte automáticamente con todos los dispositivos.");
    setScreen("accounts");
  }
  function closeSource() {
    const sheet=$("xcat-source-sheet");
    if(sheet)sheet.classList.add("hidden");
  }
  function sourceError(message) {
    const node=$("xcat-source-error");
    if(node)node.textContent=message;
    setStatus(message);
  }
  async function addM3USource(value,options) {
    const opts=options||{};
    const url=safeHttp(String(value||"").trim());
    if(!url){
      sourceError("Pegá un enlace M3U válido que comience con http:// o https://.");
      return false;
    }
    const submit=$("xcat-m3u-submit");
    const input=$("xcat-m3u-url");
    if(submit){submit.disabled=true;submit.textContent=opts.restore?"Restaurando catálogo…":"Leyendo lista…";}
    if(input)input.disabled=true;
    if(opts.restore)setStatus("Restaurando tu catálogo M3U guardado en este dispositivo…");
    try{
      const proxyUrl="https://zenplay-m3u-proxy.nxmollpy.workers.dev/m3u?url="+encodeURIComponent(url);
      const response=await fetch(proxyUrl,{method:"GET",mode:"cors",credentials:"omit",cache:"no-store"});
      if(!response.ok)throw new Error("El proveedor respondió HTTP "+response.status+".");
      let playlist=await response.text();
      if(playlist.length>32*1024*1024)throw new Error("La lista supera el límite de 32 MB.");
      playlist=playlist.replace(/^\uFEFF/,"");
      if(!/^\s*#EXTM3U/i.test(playlist))throw new Error("El enlace no devolvió una lista M3U válida (#EXTM3U).");
      importM3U(playlist,new URL(url).hostname,url);
      try{localStorage.setItem(M3U_SOURCE_STORAGE_KEY,url);}catch(_error){}
      if(input)input.value=url;
      setStatus("M3U cargada en ZenPlay: "+state.m3uMovies.length+" películas, "+state.m3uSeries.length+" series y "+state.m3uLive.length+" canales.");
      closeSource();
      if(!state.m3uLive.length&&!state.iptvLoading)void loadArgentinaPlaylist("argentina");
      return true;
    }catch(error){
      const message=(error&&error.message?error.message:"No se pudo cargar la lista.")+
        " ZenPlay usa su proxy seguro de Cloudflare; comprobá la conexión y volvé a intentar.";
      if(opts.restore)setStatus(message+" Se mantuvo disponible la TV pública de ZenPlay.");
      else sourceError(message);
      return false;
    }finally{
      if(submit){submit.disabled=false;submit.textContent="＋ Añadir al catálogo";}
      if(input)input.disabled=false;
    }
  }
  async function restoreSavedM3USource() {
    let savedUrl="";
    try{savedUrl=localStorage.getItem(M3U_SOURCE_STORAGE_KEY)||"";}catch(_error){}
    if(savedUrl){
      const loaded=await addM3USource(savedUrl,{restore:true});
      if(loaded)return;
    }
    if(!state.m3uLive.length&&!state.iptvLoading)void loadArgentinaPlaylist("argentina");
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
      else live.push({
        title:channel.name,poster:safeHttp(channel.logo),group:channel.group,
        userAgent:channel.userAgent||"",referrer:channel.referrer||"",
        providerData:{url:channel.url,sourceName:name,userAgent:channel.userAgent||"",referrer:channel.referrer||""},
        sourceType:"m3u"
      });
    });
    state.m3uMovies=movies;state.m3uSeries=series;state.m3uLive=live;
    updateChannelRail();
    renderContentOnly();
    setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
  }
  async function runSearch(query) {
    try {
      const result=await Promise.all([loadCinemeta("movie",query),loadCinemeta("series",query)]);
      if(norm(query)!==norm(state.query))return;
      state.searchMovies=result[0];state.searchSeries=result[1];renderContentOnly();
    } catch(error) {setStatus("No se completó la búsqueda: "+(error.message||error));}
  }
  function findItem(key) {
    return cloudCatalogItems().concat(state.animeProviderItems,state.licensedMovieItems,mergeItems("movie"),mergeItems("series"),mergeItems("movie",state.searchMovies),mergeItems("series",state.searchSeries)).find(item=>itemKey(item)===key);
  }
  async function openDetail(item) {
    state.detail=item;state.detailBusy=true;state.detailError="";state.seriesInfo=null;state.season="";state.seriesEpisodeId="";renderDetail();
    try {
      if(item.animeProvider) {
        await openAnimeProviderDetail(item);
        return;
      } else if(item.pelisflixSlug) {
        const url=new URL("/api/xupertv/peliculasflix",location.origin);
        url.searchParams.set("action","detail");url.searchParams.set("slug",item.pelisflixSlug);
        const data=await fetchJson(url.href);
        if(!data||!data.slug)throw new Error("No se encontró la ficha en PeliculasFlix.");
        state.detail=Object.assign({},item,data,{type:"movie",pelisflixSlug:item.pelisflixSlug});
      } else if(item.type==="series"&&(
        item.m3uEpisodes&&Object.keys(item.m3uEpisodes).length||
        item.providerData&&item.providerData.m3uEpisodes&&Object.keys(item.providerData.m3uEpisodes).length
      )) {
        state.seriesInfo={episodes:item.m3uEpisodes||item.providerData.m3uEpisodes};
      } else if(item.providerData&&item.providerData.providerType==="global-m3u-series") {
        state.seriesInfo={episodes:item.m3uEpisodes||item.providerData.m3uEpisodes||{}};
      } else if(item.providerData&&item.providerData.providerType==="saved-xtream") {
        const data=await savedIptvRequest("/detail",{account:item.providerData.accountId,type:item.type,id:item.providerData.providerId});
        if(item.type==="series"){
          state.seriesInfo=data||null;state.detail=enrichDetail(item,data&&data.info||{});
        }else{
          state.detail=enrichDetail(item,Object.assign({},data&&data.info||{},data&&data.movie_data||{}));
          state.detail.movieData=data&&data.movie_data||item.providerData;
        }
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
    const debugEpisodeMap=map=>Object.fromEntries(Object.entries(map||{}).map(([season,list])=>[
      season,Array.isArray(list)?list.map(ep=>({id:String(ep.id||""),title:String(ep.title||ep.name||""),number:Number(ep.episode_num||0),hasUrl:Boolean(safeHttp(ep.streamUrl))})):null
    ]));
    panel.dataset.debugM3UEpisodes=JSON.stringify({
      itemType:item.type,providerType:item.providerData&&item.providerData.providerType,
      cardEpisodes:debugEpisodeMap(item.m3uEpisodes),
      providerEpisodes:debugEpisodeMap(item.providerData&&item.providerData.m3uEpisodes),
      detailEpisodes:debugEpisodeMap(state.seriesInfo&&state.seriesInfo.episodes)
    });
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
    const play=item.providerData&&item.providerData.providerType==="global-m3u-series"
      ? '<button class="xcat-primary" type="button" disabled>Elegí un episodio</button>'
      : (available
      ? '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>'
      : (item.pelisflixSlug?'<button class="xcat-secondary" type="button" disabled>Servidor no compatible en web</button>':'<button class="xcat-primary" type="button" data-open-source>＋ Conectar fuente</button>'));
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
  function getFullscreenOverlayButton(frame) {
    let button=frame.querySelector(".xcat-player-fullscreen");
    if(!button){
      button=document.createElement("button");
      button.className="xcat-icon-button xcat-player-fullscreen";
      button.type="button";
      button.setAttribute("data-toggle-fullscreen","");
    }
    button.textContent="⛶";
    button.title="Ampliar video";
    button.setAttribute("aria-label","Ampliar video");
    return button;
  }

  function startOfficialPlayback(item) {
    if(!item||!/^[-_a-zA-Z0-9]{11}$/.test(String(item.freeVideoId||"")))return setStatus("Este video oficial no tiene un identificador válido.");
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)void window.mediaChafaTV.stop();
    state.detail=null;state.detailFullscreenOwned=false;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";state.livePlaying=null;
    updatePlayerPresentation(item.title,(item.language||"Español")+" · "+item.sourceName,false);
    const frame=root.querySelector(".xcat-player-frame");if(!frame)return setStatus("No se pudo abrir el reproductor.");
    const iframe=document.createElement("iframe");iframe.title=item.title;
    const embed=new URL("https://www.youtube.com/embed/"+encodeURIComponent(item.freeVideoId));
    embed.searchParams.set("autoplay","1");embed.searchParams.set("playsinline","1");embed.searchParams.set("controls","1");
    embed.searchParams.set("rel","0");embed.searchParams.set("hl","es");embed.searchParams.set("cc_lang_pref","es");
    embed.searchParams.set("enablejsapi","1");embed.searchParams.set("origin",location.origin);
    // Desactivar el fullscreen nativo de YouTube: abre su propio reproductor vertical fuera de ZenPlay.
    embed.searchParams.set("fs","0");
    iframe.src=embed.href;
    iframe.allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.removeAttribute("allowfullscreen");iframe.referrerPolicy="strict-origin-when-cross-origin";iframe.loading="eager";
    iframe.className="xcat-official-embed";
    // No reemplazar el control propio de ZenPlay: debe quedar encima del iframe.
    const fullscreenButton=getFullscreenOverlayButton(frame);
    frame.replaceChildren(iframe,fullscreenButton);
    syncFullscreenButton();
    const controls=$("xcat-track-controls");
    if(controls){controls.hidden=false;controls.innerHTML='<span class="xcat-track-label">Audio: '+esc(item.language||"Español")+'. Si ofrece otros audios o subtítulos, elegilos desde ⚙ / CC dentro del reproductor.</span>';}
    setStatus("Reproducción oficial en el reproductor central. Si no comienza automáticamente, tocá ▶ dentro del video.");
  }
  function renderTrackControls(tracks) {
    const panel=$("xcat-track-controls");
    if(!panel)return;
    tracks=tracks||((window.mediaChafaTV&&window.mediaChafaTV.getTracks)?window.mediaChafaTV.getTracks():{audio:[],subtitles:[],quality:[]});
    const audio=Array.isArray(tracks.audio)?tracks.audio:[];
    const subtitles=Array.isArray(tracks.subtitles)?tracks.subtitles:[];
    const quality=Array.isArray(tracks.quality)?tracks.quality:[];
    const selectedQuality=String(tracks.selectedQuality||"auto");
    const signature=JSON.stringify({
      quality:quality.map(q=>[String(q.value),String(q.label)]),
      audio:audio.map(t=>[String(t.index),String(t.label)]),
      subtitles:subtitles.map(t=>[String(t.index),String(t.label)])
    });
    const qualityHtml=quality.length>1
      ? '<label>Calidad<select id="xcat-quality-level"><option value="auto">Automática</option>'+
        quality.map(q=>'<option value="'+esc(q.value)+'">'+esc(q.label)+'</option>').join("")+'</select></label>'
      : (quality.length===1?'<span class="xcat-track-label">Calidad: '+esc(quality[0].label)+'</span>':"");
    const audioHtml=audio.length>1
      ? '<label>Audio<select id="xcat-audio-track">'+audio.map(t=>'<option value="'+t.index+'">'+esc(t.label)+'</option>').join("")+'</select></label>'
      : (audio.length===1?'<span class="xcat-track-label">Audio: '+esc(audio[0].label)+'</span>':"");
    const subtitleHtml=subtitles.length
      ? '<label>Subtítulos<select id="xcat-subtitle-track"><option value="-1">Desactivados</option>'+subtitles.map(t=>'<option value="'+t.index+'">'+esc(t.label)+'</option>').join("")+'</select></label>'
      : ((quality.length||audio.length)?'<span class="xcat-track-label">Subtítulos: no disponibles</span>':"");
    if(!qualityHtml&&!audioHtml&&!subtitleHtml){
      if(!panel.hidden)panel.hidden=true;
      if(panel.childElementCount)panel.replaceChildren();
      panel.dataset.trackSignature="";
      return;
    }
    if(panel.dataset.trackSignature!==signature){
      panel.innerHTML=qualityHtml+audioHtml+subtitleHtml;
      panel.dataset.trackSignature=signature;
    }
    const setValue=(id,value)=>{
      const select=panel.querySelector("#"+id);
      if(select&&document.activeElement!==select)select.value=String(value);
    };
    setValue("xcat-quality-level",selectedQuality);
    const selectedAudio=audio.find(t=>t.selected);
    if(selectedAudio)setValue("xcat-audio-track",selectedAudio.index);
    const selectedSubtitle=subtitles.find(t=>t.selected);
    setValue("xcat-subtitle-track",selectedSubtitle?selectedSubtitle.index:"-1");
    if(panel.hidden)panel.hidden=false;
  }
  function syncFullscreenButton() {
    const active=Boolean(!state.videoFullscreen&&(root.classList.contains("is-fullscreen")||document.fullscreenElement===root));
    if(!state.videoFullscreen)root.classList.toggle("is-fullscreen",active);
    const frame=root.querySelector(".xcat-player-frame");
    let videoButton=frame&&frame.querySelector(".xcat-player-fullscreen");
    if(frame&&!videoButton){
      videoButton=getFullscreenOverlayButton(frame);
      frame.appendChild(videoButton);
    }
    const videoActive=Boolean(state.videoFullscreen||root.classList.contains("is-video-fullscreen"));
    if(videoButton){
      videoButton.textContent=videoActive?"⤢":"⛶";
      videoButton.title=videoActive?"Volver a ZenPlay":"Ampliar video";
      videoButton.setAttribute("aria-label",videoActive?"Volver a la interfaz de ZenPlay":"Ampliar video a pantalla completa");
      videoButton.setAttribute("aria-pressed",String(videoActive));
    }
    const immersiveActive=Boolean(state.videoFullscreen||root.classList.contains("is-video-fullscreen"));
    let exitButton=root.querySelector(".xcat-immersive-exit");
    if(immersiveActive&&!exitButton){
      exitButton=document.createElement("button");
      exitButton.className="xcat-immersive-exit";
      exitButton.type="button";
      exitButton.setAttribute("data-exit-video-fullscreen","");
      exitButton.textContent="×";
      exitButton.title="Volver a la interfaz de ZenPlay";
      exitButton.setAttribute("aria-label","Salir de pantalla completa del video");
      exitButton.setAttribute("data-exit-video-fullscreen","");
      // Acción propia del control: funciona también con el toque físico en móviles.
      const leaveVideoFullscreen=event=>{
        event.preventDefault();
        event.stopPropagation();
        if(typeof event.stopImmediatePropagation==="function")event.stopImmediatePropagation();
        void exitVideoFullscreen();
      };
      exitButton.addEventListener("pointerup",leaveVideoFullscreen,true);
      exitButton.addEventListener("click",leaveVideoFullscreen,true);
      root.appendChild(exitButton);
    }else if(!immersiveActive&&exitButton){
      exitButton.remove();
    }
  }
  function enterPlaybackFullscreen() {
    if(!root)return false;
    if(state.videoFullscreen)void exitVideoFullscreen();
    state.playbackImmersive=false;
    root.classList.remove("is-video-fullscreen","is-video-landscape-fallback");
    document.documentElement.classList.remove("xcat-video-lock");
    document.body.classList.remove("xcat-video-lock");
    if(!state.immersiveHistoryGuard){
      try{history.pushState({xuperTvInline:true},"",location.href);state.immersiveHistoryGuard=true;}catch(_error){}
    }
    return true;
  }
  async function activateXuperFullscreen() {
    root.classList.add("is-fullscreen");
    syncFullscreenButton();
    if(root.requestFullscreen){
      try{
        try{await root.requestFullscreen({navigationUI:"hide"});}
        catch(_error){await root.requestFullscreen();}
      }catch(_error){
        // Fallback CSS: la interfaz sigue dentro de ZenPlay aunque el navegador no habilite Fullscreen API.
      }
    }
    let orientationLocked=false;
    try{
      if(window.screen&&window.screen.orientation&&typeof window.screen.orientation.lock==="function"){
        await window.screen.orientation.lock("landscape");
        orientationLocked=true;
      }
    }catch(_error){}
    const portraitMobile=Boolean(window.matchMedia&&window.matchMedia("(max-width:760px) and (orientation:portrait)").matches);
    root.classList.toggle("is-landscape-fallback",portraitMobile&&!orientationLocked);
    syncFullscreenButton();
  }
  async function toggleXuperFullscreen() {
    const active=!state.videoFullscreen&&(root.classList.contains("is-fullscreen")||document.fullscreenElement===root);
    if(active){
      root.classList.remove("is-fullscreen","is-landscape-fallback");
      if(document.fullscreenElement===root){
        try{await document.exitFullscreen();}catch(_error){}
      }
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}
      syncFullscreenButton();
      return;
    }
    await activateXuperFullscreen();
  }
async function activateVideoFullscreen() {
    if(!root||state.videoFullscreen)return;
    state.wasAppFullscreenBeforeVideo=Boolean(root.classList.contains("is-fullscreen")||document.fullscreenElement===root);
    state.wasLandscapeFallbackBeforeVideo=root.classList.contains("is-landscape-fallback");
    state.videoFullscreen=true;
    root.classList.remove("is-fullscreen","is-landscape-fallback");
    root.classList.add("is-video-fullscreen");
    document.documentElement.classList.add("xcat-video-lock");
    document.body.classList.add("xcat-video-lock");
    syncFullscreenButton();
    if(document.fullscreenElement!==root&&root.requestFullscreen){
      try{
        try{await root.requestFullscreen({navigationUI:"hide"});}
        catch(_error){await root.requestFullscreen();}
      }catch(_error){}
    }
    let orientationLocked=false;
    try{
      if(window.screen&&window.screen.orientation&&typeof window.screen.orientation.lock==="function"){
        await window.screen.orientation.lock("landscape");
        orientationLocked=true;
      }
    }catch(_error){}
    const portraitMobile=Boolean(window.matchMedia&&window.matchMedia("(max-width:760px) and (orientation:portrait)").matches);
    root.classList.toggle("is-video-landscape-fallback",portraitMobile&&!orientationLocked);
    syncFullscreenButton();
  }
  async function exitVideoFullscreen() {
    if(!state.videoFullscreen&&!root.classList.contains("is-video-fullscreen"))return;
    const restoreAppFullscreen=state.wasAppFullscreenBeforeVideo;
    const restoreLandscapeFallback=state.wasLandscapeFallbackBeforeVideo;
    state.videoFullscreen=false;
    root.classList.remove("is-video-fullscreen","is-video-landscape-fallback");
    document.documentElement.classList.remove("xcat-video-lock");
    document.body.classList.remove("xcat-video-lock");
    if(restoreAppFullscreen){
      root.classList.add("is-fullscreen");
      root.classList.toggle("is-landscape-fallback",restoreLandscapeFallback);
    }else{
      root.classList.remove("is-fullscreen","is-landscape-fallback");
      if(document.fullscreenElement===root){
        try{await document.exitFullscreen();}catch(_error){}
      }
      try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}
    }
    state.wasAppFullscreenBeforeVideo=false;
    state.wasLandscapeFallbackBeforeVideo=false;
    syncFullscreenButton();
  }
  async function toggleVideoFullscreen() {
    if(state.videoFullscreen||root.classList.contains("is-video-fullscreen"))await exitVideoFullscreen();
    else await activateVideoFullscreen();
  }
    async function redirectNativeVideoFullscreen(video) {
    if(!video||state.videoFullscreenRedirect)return;
    state.videoFullscreenRedirect=true;
    try{
      if(document.fullscreenElement===video&&document.exitFullscreen){
        try{await document.exitFullscreen();}catch(_error){}
      }else if(video.webkitDisplayingFullscreen&&video.webkitExitFullscreen){
        try{video.webkitExitFullscreen();}catch(_error){}
      }
      await activateVideoFullscreen();
    }finally{
      state.videoFullscreenRedirect=false;
    }
  }
  async function playDetail(item) {
    if(item&&item.pelisflixSlug)return playPeliculasFlix(item);
    if(item&&item.freeVideoId)return startOfficialPlayback(item);
    state.livePlaying=null;
    if(!item.providerData){item=findSourceMatch(item);if(!item)return setStatus("Este título no aparece en las fuentes conectadas.");}
    if(item.providerData.providerType==="global-m3u-series"||item.providerData.providerType==="global-xtream-series")return setStatus("Elegí una temporada y un episodio para reproducir esta serie.");
    if(item.providerData.url)return startPlayback(item.providerData.url,item.title,"Lista M3U");
    if(item.providerData.providerType==="saved-xtream") {
      const info=await savedIptvRequest("/detail",{account:item.providerData.accountId,type:"movie",id:item.providerData.providerId});
      const meta=Object.assign({},info&&info.movie_data||{},info&&info.info||{});
      const ext=String(meta.container_extension||item.providerData.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const ticket=await savedIptvRequest("/ticket",{account:item.providerData.accountId,type:"movie",id:item.providerData.providerId,ext});
      return startPlayback(ticket.url,item.title,"Película");
    }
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
    if(!episode||!episode.id)return;
    // A merged series can have metadata from Xtream/Cinemeta and an actual M3U
    // episode URL. Prefer the concrete episode stream before the metadata source.
    const m3uEpisodeUrl=safeHttp(episode.streamUrl);
    if(m3uEpisodeUrl){
      state.livePlaying=null;state.sourceLabel=episode.sourceLabel||series.sourceLabel||"Servidor M3U";
      return startPlayback(m3uEpisodeUrl,series.title+" · "+(episode.title||"Episodio"),"Serie · "+state.sourceLabel);
    }
    if(series&&series.providerData&&["global-m3u-series","global-xtream-series"].includes(series.providerData.providerType)){
      return setStatus("Este episodio no tiene un enlace M3U reproducible.");
    }
    if(series&&series.providerData&&series.providerData.providerType==="saved-xtream"){
      const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const ticket=await savedIptvRequest("/ticket",{account:series.providerData.accountId,type:"series",id:episode.id,ext});
      return startPlayback(ticket.url,series.title+" · "+(episode.title||"Episodio"),"Serie");
    }
    if(!state.xtream)return;
    state.livePlaying=null;
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    const url=state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext;
    return startPlayback(url,series.title+" · "+(episode.title||"Episodio"),"Serie");
  }
  function startYoutubeChannelPlayback(channel) {
    if(!channel||!channel.channelId)return setStatus("Este canal no tiene una señal de YouTube válida.");
    if(window.mediaChafaTV&&window.mediaChafaTV.stop)void window.mediaChafaTV.stop();
    state.livePlaying=channel;state.detail=null;
    updatePlayerPresentation(channel.title,channel.group+" · YouTube oficial",true);
    const frame=root.querySelector(".xcat-player-frame");if(!frame)return setStatus("No se pudo abrir el reproductor.");
    const iframe=document.createElement("iframe");iframe.title=channel.title;
    const embed=new URL("https://www.youtube.com/embed/live_stream");
    embed.searchParams.set("channel",channel.channelId);embed.searchParams.set("autoplay","1");
    embed.searchParams.set("playsinline","1");embed.searchParams.set("controls","1");
    embed.searchParams.set("rel","0");embed.searchParams.set("hl","es");
    // YouTube no debe poder abrir su fullscreen independiente.
    embed.searchParams.set("fs","0");iframe.src=embed.href;
    iframe.allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; web-share";
    iframe.removeAttribute("allowfullscreen");iframe.referrerPolicy="strict-origin-when-cross-origin";
    iframe.loading="eager";iframe.className="xcat-official-embed";
    // Conservar el control de pantalla completa horizontal de ZenPlay.
    const fullscreenButton=getFullscreenOverlayButton(frame);
    frame.replaceChildren(iframe,fullscreenButton);
    syncFullscreenButton();
    setStatus("Abriendo el directo oficial de "+channel.title+". Si YouTube indica que no está disponible, el canal no tiene un vivo público en este momento.");
  }
  async function playLive(channel) {
    if(channel.channelId)return startYoutubeChannelPlayback(channel);
    if(channel.sourceType==="saved-xtream"&&channel.providerData){
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      const ticket=await savedIptvRequest("/ticket",{account:channel.providerData.accountId,type:"live",id:channel.providerData.providerId,ext});
      state.livePlaying=channel;state.playerVisible=true;render();
      return startPlayback(ticket.url,channel.title,channel.group);
    }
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
    state.playerVisible=true;setChannelRailCollapsed(Boolean(state.livePlaying));render();
    const titleNode=$("xcat-player-title");if(titleNode)titleNode.textContent=title;
    const now=$("xt-now-title");if(now)now.textContent=title;
    const subtitle=$("xt-now-subtitle");if(subtitle)subtitle.textContent=group+" · "+state.sourceLabel;
    const player=window.mediaChafaTV;
    if(!player||!player.playUrl){setStatus("El reproductor todavía no está disponible.");return false;}
    try{
      await player.playUrl(url,title,group,playerOptions);
      if($("xcat-player"))$("xcat-player").scrollIntoView({behavior:"smooth",block:"start"});
      return true;
    }catch(error){
      setStatus(error.message||"No se pudo iniciar la reproducción.");
      return false;
    }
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
      if(button.hasAttribute("data-exit-video-fullscreen")){
        event.preventDefault();
        event.stopPropagation();
        void exitVideoFullscreen();
        return;
      }
      if(button.hasAttribute("data-toggle-fullscreen")){void toggleVideoFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){
        state.playerVisible=false;state.livePlaying=null;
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
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void addM3USource($("xcat-m3u-url")?$("xcat-m3u-url").value:"");return;}
      if(event.target.id==="xcat-cloudstream-search-form"){
        event.preventDefault();
        state.cloudStreamQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamPage(true);
      }
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-quality-level"&&window.mediaChafaTV&&window.mediaChafaTV.selectQuality){window.mediaChafaTV.selectQuality(event.target.value);return;}
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-season"){state.season=event.target.value;renderDetail();}
    });
  }
  function bindInputs() {
    const search=$("xcat-search");
    if(search){
      search.value=state.query;
      search.addEventListener("input",()=>{
        const activeScreen=state.screen;
        const value=search.value;
        state.query=value;
        clearTimeout(state.searchTimer);
        if(activeScreen==="anime"){
          state.animeProviderQuery=value.trim();
          state.animeProviderPage=1;
          state.animeProviderItems=[];
          state.animeProviderHasMore=false;
          state.animeProviderReady=false;
          state.searchTimer=setTimeout(()=>void loadAnimeProviderCatalog(true),350);
          return;
        }
        if(value.trim().length>=2){
          state.screen="search";state.searchMovies=[];state.searchSeries=[];
          state.searchTimer=setTimeout(()=>{renderContentOnly();void runSearch(value.trim());},350);
        }else{
          state.searchMovies=[];state.searchSeries=[];state.screen="home";
          state.searchTimer=setTimeout(()=>renderContentOnly(),150);
        }
      });
    }
    bindGenre();
  }

  function bindGenre() {
    const select=$("xcat-genre");
    if(select)select.addEventListener("change",()=>{
      state.genre=select.value;
      if(state.screen==="anime"){
        state.animeProviderPage=1;state.animeProviderItems=[];
        state.animeProviderHasMore=false;state.animeProviderReady=false;
        void loadAnimeProviderCatalog(true);
      }else{
        renderContentOnly();
      }
    });
  }
  function showSource() {
    setStatus("La lista M3U se administra desde Cuentas y se comparte automáticamente con todos los dispositivos.");
    setScreen("accounts");
  }
  function closeSource() {
    const sheet=$("xcat-source-sheet");
    if(sheet)sheet.classList.add("hidden");
  }
  function sourceError(message) {
    const node=$("xcat-source-error");
    if(node)node.textContent=message;
    setStatus(message);
  }
  function importM3U(text,name,baseUrl) {
    if(!window.mediaChafaTV||!window.mediaChafaTV.loadPlaylist)throw new Error("El reproductor todavía no está listo.");
    window.mediaChafaTV.loadPlaylist(text,name,baseUrl);
    const channels=window.mediaChafaTV.getChannels();state.sourceLabel=name||"Lista M3U";
    const movies=[],series=[],live=[];
    channels.forEach((channel,index)=>{
      const group=norm(channel.group);
      const item=fromM3u(channel,/series|serie|episodio|temporada/.test(group)?"series":"movie");
      if(/series|serie|episodio|temporada/.test(group))series.push(item);
      else if(/movie|movies|pelicula|peliculas|cine|film/.test(group))movies.push(item);
      else live.push({
        id:"m3u-live:"+String(channel.id??index),title:channel.name,poster:safeHttp(channel.logo),group:channel.group,
        tvgId:String(channel.tvgId||""),userAgent:channel.userAgent||"",referrer:channel.referrer||"",
        providerData:{url:channel.url,sourceName:name,tvgId:String(channel.tvgId||""),userAgent:channel.userAgent||"",referrer:channel.referrer||""},
        sourceType:"m3u",sourceLabel:name||"Lista M3U"
      });
    });
    state.m3uMovies=movies;state.m3uSeries=series;state.m3uLive=live;
    updateChannelRail();renderContentOnly();void loadEpgPrograms();
    setStatus("Lista importada: "+movies.length+" películas, "+series.length+" series y "+live.length+" canales.");
  }
  async function runSearch(query) {
    try{
      const r=await Promise.all([loadCinemeta("movie",query),loadCinemeta("series",query)]);
      if(norm(query)!==norm(state.query))return;
      state.searchMovies=r[0];state.searchSeries=r[1];renderContentOnly();
    }catch(error){setStatus("No se completó la búsqueda: "+(error.message||error));}
  }
  function findItem(key) {
    return cloudCatalogItems().concat(state.animeProviderItems,state.licensedMovieItems,mergeItems("movie"),mergeItems("series"),mergeItems("movie",state.searchMovies),mergeItems("series",state.searchSeries)).find(x=>itemKey(x)===key);
  }
  async function openDetail(item) {
    const requestId = ++state.detailRequestId;
    if (!state.detail) state.detailFullscreenOwned = false;
    if (requestId !== state.detailRequestId) return;
    cancelAnimeStreamLookup();
    state.detail = item;
    state.detailBusy = true;
    state.detailError = "";
    state.seriesInfo = null;
    state.season = "";
    state.seriesEpisodeId = "";
    state.detailTab = item.type === "series" ? "episodes" : "similar";
    state.detailPrefs = {audio:"auto",subtitles:"auto",buffer:"balanced"};
    state.animeStreamEpisodeId = "";
    state.animeStreamChoices = [];
    state.animeStreamSelectedIndex = -1;
    state.animeStreamError = "";
    state.animeStreamBusy = false;
    renderDetail();
    try {
      if (item.animeProvider) {
        await openAnimeProviderDetail(item, requestId);
        return;
      } else if (item.pelisflixSlug) {
        const url = new URL("/api/xupertv/peliculasflix", location.origin);
        url.searchParams.set("action", "detail");
        url.searchParams.set("slug", item.pelisflixSlug);
        const data = await fetchJson(url.href);
        if (requestId !== state.detailRequestId) return;
        if (!data || !data.slug) throw new Error("No se encontró la ficha en PeliculasFlix.");
        state.detail = Object.assign({}, item, data, {type:"movie", pelisflixSlug:item.pelisflixSlug});
      } else if (item.providerData && item.providerData.providerType === "global-m3u-series") {
        state.seriesInfo={episodes:item.m3uEpisodes||{}};
      } else if (item.providerData && item.providerData.providerType === "global-xtream-series") {
        const data=await globalM3URequest("/catalog/xtream/detail?sourceId="+encodeURIComponent(item.providerData.sourceId)+
          "&seriesId="+encodeURIComponent(item.providerData.seriesId));
        if(requestId!==state.detailRequestId)return;
        state.seriesInfo=data||null;
        state.detail=enrichDetail(item,data&&data.info||{});
      } else if (item.providerData && item.providerData.providerType === "saved-xtream") {
        const data=await savedIptvRequest("/detail",{account:item.providerData.accountId,type:item.type,id:item.providerData.providerId});
        if(requestId!==state.detailRequestId)return;
        if(item.type==="series"){
          state.seriesInfo=data||null;state.detail=enrichDetail(item,data&&data.info||{});
        }else{
          state.detail=enrichDetail(item,Object.assign({},data&&data.info||{},data&&data.movie_data||{}));
          state.detail.movieData=data&&data.movie_data||item.providerData;
        }
      } else if (item.source === "Tu servidor" && state.xtream && item.providerData) {
        if (item.type === "series") {
          const data = await xtreamGet("get_series_info", {series_id:item.providerData.providerId});
          if (requestId !== state.detailRequestId) return;
          state.seriesInfo = data || null;
          state.detail = enrichDetail(item, data && data.info || {});
        } else {
          const data = await xtreamGet("get_vod_info", {vod_id:item.providerData.providerId});
          if (requestId !== state.detailRequestId) return;
          state.detail = enrichDetail(item, Object.assign({}, data && data.info || {}, data && data.movie_data || {}));
          state.detail.movieData = data && data.movie_data || item.providerData;
        }
      } else if (item.imdbId) {
        const data = await fetchJson(CINEMETA + "/meta/" + item.type + "/" + encodeURIComponent(item.imdbId) + ".json");
        if (requestId !== state.detailRequestId) return;
        if (data && data.meta) state.detail = Object.assign({}, item, fromMeta(data.meta, item.type));
      }
      if (requestId !== state.detailRequestId) return;
      state.detailBusy = false;
      renderDetail();
    } catch (error) {
      if (requestId !== state.detailRequestId) return;
      state.detailBusy = false;
      state.detailError = error.message || "No se pudo cargar la ficha.";
      renderDetail();
    }
  }
  function closeDetail() {
    const restoreFullscreen=state.detailFullscreenOwned;
    state.detailRequestId++;
    cancelAnimeStreamLookup();
    state.detailFullscreenOwned=false;state.detail=null;state.detailBusy=false;state.detailError="";
    const panel=$("xcat-detail");if(panel){panel.classList.add("hidden");panel.innerHTML="";}
    if(restoreFullscreen&&(root.classList.contains("is-fullscreen")||document.fullscreenElement===root))void toggleXuperFullscreen();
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
    const debugEpisodeMap=map=>Object.fromEntries(Object.entries(map||{}).map(([season,list])=>[
      season,Array.isArray(list)?list.map(ep=>({id:String(ep.id||""),title:String(ep.title||ep.name||""),number:Number(ep.episode_num||0),hasUrl:Boolean(safeHttp(ep.streamUrl))})):null
    ]));
    panel.dataset.debugM3UEpisodes=JSON.stringify({
      itemType:item.type,providerType:item.providerData&&item.providerData.providerType,
      cardEpisodes:debugEpisodeMap(item.m3uEpisodes),
      providerEpisodes:debugEpisodeMap(item.providerData&&item.providerData.m3uEpisodes),
      detailEpisodes:debugEpisodeMap(state.seriesInfo&&state.seriesInfo.episodes)
    });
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
    if(item&&item.animeProvider){
      const episode=(item.videos||[]).find(video=>video&&video.id&&video.available!==false);
      if(!episode)return setStatus("Este título todavía no tiene un episodio disponible.");
      return playAnimeProviderEpisode(item,episode);
    }
    state.livePlaying=null;
    if(!item.providerData){item=findSourceMatch(item);if(!item)return setStatus("Este título no aparece en las fuentes conectadas.");}
    if(item.providerData.providerType==="global-m3u-series")return setStatus("Elegí una temporada y un episodio para reproducir esta serie.");
    if(item.m3uSources&&item.m3uSources.length)return chooseM3UPlayback(item,false);
    if(item&&item.type==="series")return setStatus("Elegí una temporada y un episodio de la ficha.");
    if(item.providerData.url)return startPlayback(item.providerData.url,item.title,"Lista M3U",currentPlaybackOptions());
    if(item.providerData.providerType==="saved-xtream") {
      const info=await savedIptvRequest("/detail",{account:item.providerData.accountId,type:"movie",id:item.providerData.providerId});
      const meta=Object.assign({},info&&info.movie_data||{},info&&info.info||{});
      const ext=String(meta.container_extension||item.providerData.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const ticket=await savedIptvRequest("/ticket",{account:item.providerData.accountId,type:"movie",id:item.providerData.providerId,ext});
      return startPlayback(ticket.url,item.title,"Película",currentPlaybackOptions());
    }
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
    if(!episode||!episode.id)return;
    if(series&&series.providerData&&series.providerData.providerType==="global-m3u-series"){
      const url=safeHttp(episode.streamUrl);
      if(!url)return setStatus("Este episodio no tiene un enlace M3U reproducible.");
      state.livePlaying=null;state.sourceLabel=episode.sourceLabel||series.sourceLabel||"Servidor M3U";
      return startPlayback(url,series.title+" · "+(episode.title||"Episodio"),"Serie · "+state.sourceLabel,currentPlaybackOptions());
    }
    if(series&&series.providerData&&series.providerData.providerType==="saved-xtream"){
      const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
      const ticket=await savedIptvRequest("/ticket",{account:series.providerData.accountId,type:"series",id:episode.id,ext});
      return startPlayback(ticket.url,series.title+" · "+(episode.title||"Episodio"),"Serie",currentPlaybackOptions());
    }
    if(!state.xtream)return;
    state.livePlaying=null;
    const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
    return startPlayback(state.xtream.server+"/series/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(episode.id)+"."+ext,
      series.title+" · "+(episode.title||"Episodio"),"Serie",currentPlaybackOptions());
  }
  async function playLive(channel) {
    if(!channel)return;
    if(channel.channelId)return startYoutubeChannelPlayback(channel);
    if(channel.m3uSources&&channel.m3uSources.length)return chooseM3UPlayback(channel,true);
    if(channel.sourceType==="global-m3u"&&channel.providerData&&channel.providerData.url)return chooseM3UPlayback(channel,true);
    if(channel.sourceType==="saved-xtream"&&channel.providerData){
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      const ticket=await savedIptvRequest("/ticket",{account:channel.providerData.accountId,type:"live",id:channel.providerData.providerId,ext});
      state.livePlaying=channel;state.playerVisible=true;state.sourceLabel=channel.sourceLabel||"Catálogo privado";
      updatePlayerPresentation(channel.title,channel.group,true);
      return startPlayback(ticket.url,channel.title,channel.group);
    }
    if(channel.sourceType==="xtream"&&state.xtream) {
      const id=channel.providerData.stream_id;
      const ext=String(channel.providerData.stream_type||"ts").replace(/[^a-z0-9]/gi,"")||"ts";
      state.livePlaying=channel;state.playerVisible=true;state.sourceLabel=state.sourceLabel||"Tu servidor";
      updatePlayerPresentation(channel.title,channel.group,true);
      return startPlayback(state.xtream.server+"/live/"+encodeURIComponent(state.xtream.username)+"/"+encodeURIComponent(state.xtream.password)+"/"+encodeURIComponent(id)+"."+ext,channel.title,channel.group);
    }
    const direct=channel.url||channel.providerData&&channel.providerData.url;
    if(direct) {
      state.livePlaying=channel;state.playerVisible=true;
      state.sourceLabel=channel.sourceLabel||channel.providerData&&channel.providerData.sourceName||"TV Argentina";
      updatePlayerPresentation(channel.title,channel.group||"TV en vivo",true);
      return startPlayback(direct,channel.title,channel.group||"TV en vivo",{
        headers:{
          userAgent:channel.userAgent||channel.providerData&&channel.providerData.userAgent||"",
          referrer:channel.referrer||channel.providerData&&channel.providerData.referrer||""
        },
        fallbackChannelId:channel.fallbackChannelId||""
      });
    }
    setStatus("Esta señal no tiene una dirección de reproducción disponible.");
  }
  async function startPlayback(url,title,group,playerOptions) {
    state.detail=null;state.detailFullscreenOwned=false;state.detailBusy=false;state.detailError="";state.seriesInfo=null;state.season="";
    updatePlayerPresentation(title,(group||"")+" · "+(state.sourceLabel||"ZenPlay"),Boolean(state.livePlaying));
    const video=ensureVideoElement();if(!video)return setStatus("No se encontró el reproductor central.");
    if(!window.mediaChafaTV||!window.mediaChafaTV.playUrl)return setStatus("El reproductor todavía no está disponible.");
    try{
      if(window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
      const streamHeaders=playerOptions&&playerOptions.headers||{};
      const playbackUrl=streamProxyUrl(url,streamHeaders);
      const playbackOptions=Object.assign({},playerOptions||{},{fallbackUrl:safeHttp(url)||url});
      await window.mediaChafaTV.playUrl(playbackUrl,title,group,playbackOptions);
      renderTrackControls();
      return true;
    }catch(error){
      const officialFallback=playerOptions&&playerOptions.fallbackChannelId;
      if(officialFallback&&state.livePlaying){
        setStatus("La señal HLS no respondió. Abriendo la transmisión oficial de YouTube…");
        return startYoutubeChannelPlayback(Object.assign({},state.livePlaying,{channelId:officialFallback}));
      }
      setStatus(error.message||"No se pudo iniciar la reproducción.");
      return false;
    }
  }
  function bindRoot() {
    root.addEventListener("click",event=>{
      event.stopPropagation();
      const button=event.target.closest("button");if(!button)return;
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
        if(action==="toggle-horizontal"){
          event.preventDefault();
          event.stopPropagation();
          void toggleXuperFullscreen();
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
      if(button.hasAttribute("data-stop-channel")){
        void stopPlaybackInPlace();
        return;
      }
      if(button.dataset.goScreen){setScreen(button.dataset.goScreen);return;}
      if(button.dataset.accountProvider){state.accountSelectedProvider=button.dataset.accountProvider;renderContentOnly();return;}
      if(button.hasAttribute("data-account-refresh")){void loadAccountNotes();return;}
      if(button.hasAttribute("data-account-save")){void saveAccountNote();return;}
      if(button.hasAttribute("data-global-m3u-refresh")){void loadGlobalM3UPlaylist(true);return;}
      if(button.dataset.globalM3uEdit){void editGlobalM3USource(button.dataset.globalM3uEdit);return;}
      if(button.dataset.globalM3uDelete){void deleteGlobalM3USource(button.dataset.globalM3uDelete);return;}
      if(button.hasAttribute("data-m3u-server-close")){
        const modal=$("xcat-m3u-server-modal");if(modal)modal.remove();state.m3uPendingPlayback=null;return;
      }
      if(button.dataset.m3uServerSelect!==undefined){
        const pending=state.m3uPendingPlayback,index=Number(button.dataset.m3uServerSelect),option=pending&&pending.sources[index];
        if(option&&pending.item){
          const item=pending.item,isLive=pending.isLive;
          const modal=$("xcat-m3u-server-modal");if(modal)modal.remove();state.m3uPendingPlayback=null;
          void startM3UServer(option,item,isLive);
        }
        return;
      }
      if(button.dataset.animeProviderSource!==undefined){
        state.animeProviderSource=button.dataset.animeProviderSource;
        renderContentOnly();
        return;
      }
      if(button.dataset.liveProgram){
        const channel=argentinaChannels().find(item=>String(item.id)===String(button.dataset.liveProgram));
        if(channel)void playLive(channel);
        return;
      }
      if(button.dataset.tvChannel){
        const channel=argentinaChannels().find(item=>String(item.id)===String(button.dataset.tvChannel));
        if(channel)void playLive(channel);return;
      }
      if(button.hasAttribute("data-epg-refresh")){void loadEpgPrograms();return;}
      if(button.dataset.loadArgentina){void loadArgentinaPlaylist(button.dataset.loadArgentina);return;}

      if(button.dataset.cloudOpen){const item=findCloudCatalogItem(button.dataset.cloudOpen);if(item)void openDetail(item);return;}
      if(button.dataset.animeProviderPage==="next"){
        state.animeProviderPage++;
        void loadAnimeProviderCatalog(false);
        return;
      }
      if(button.hasAttribute("data-anime-retry")){
        void loadAnimeProviderCatalog(true);
        return;
      }
      if(button.hasAttribute("data-licensed-movies-retry")){
        void loadLicensedMovieCatalog(true);
        return;
      }
      if(button.hasAttribute("data-anime-retry-stream")){
        const item=state.detail;
        const episode=item&&(item.videos||[]).find(entry=>String(entry.id)===String(state.animeStreamEpisodeId));
        if(item&&episode)void playAnimeProviderEpisode(item,episode);
        return;
      }
      if(button.dataset.animeSelectStream!==undefined){
        state.animeStreamSelectedIndex=Number(button.dataset.animeSelectStream);
        syncAnimeStreamChoiceSelection();
        return;
      }
      if(button.hasAttribute("data-anime-play-selected-stream")){
        const stream=state.animeStreamChoices[state.animeStreamSelectedIndex];
        if(stream&&state.detail){
          const currentItem=state.detail;
          const episode=(currentItem.videos||[]).find(entry=>String(entry.id)===String(state.animeStreamEpisodeId));
          void playAnimeStream(stream,currentItem,episode).catch(error=>setStatus(error.message||"No se pudo iniciar ese reproductor."));
        }
        return;
      }
      if(button.dataset.cloudPlay){const item=findCloudCatalogItem(button.dataset.cloudPlay);if(item&&item.freeVideoId){if(item.type==="movie")enterPlaybackFullscreen();startOfficialPlayback(item);}else if(item)void openDetail(item);return;}
      if(button.dataset.xcsSource){state.cloudStreamSource=button.dataset.xcsSource;renderContentOnly();return;}
      if(button.dataset.cloudTab){state.cloudStreamTab=button.dataset.cloudTab;state.cloudStreamSource="pelisflix";void loadCloudStreamPage(true);return;}
      if(button.dataset.cloudPage){state.cloudStreamPage=button.dataset.cloudPage==="next"?state.cloudStreamPage+1:Math.max(1,state.cloudStreamPage-1);void loadCloudStreamPage(false);return;}
      if(button.hasAttribute("data-cloud-retry")){void loadCloudStreamPage(true);return;}
if(button.hasAttribute("data-toggle-fullscreen")){void toggleVideoFullscreen();return;}
      if(button.hasAttribute("data-open-source")){showSource();return;}
      if(button.hasAttribute("data-close-source")){closeSource();return;}
      if(button.hasAttribute("data-close-player")){
        void stopPlaybackInPlace();
        return;
      }
      if(button.dataset.openItem){const item=findItem(button.dataset.openItem);if(item)void openDetail(item);return;}
      if(button.dataset.favorite){
        const key=button.dataset.favorite;if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderContentOnly();if(state.detail)renderDetail();return;
      }
      if(button.dataset.liveIndex!==undefined){const list=state.providerLive.concat(state.m3uLive);const item=list[Number(button.dataset.liveIndex)];if(item)void playLive(item);return;}
      if(button.dataset.detailTab){state.detailTab=button.dataset.detailTab;renderDetail();return;}
      if(button.dataset.relatedItem){
        const related=findItem(button.dataset.relatedItem)||findCloudCatalogItem(button.dataset.relatedItem);
        if(related)void openDetail(related);
        return;
      }
      if(button.hasAttribute("data-detail-share")){
        const item=state.detail;if(!item)return;
        const shareData={title:item.title,text:"Mirá "+item.title+" en MediaChafa ZenPlay.",url:location.href};
        if(navigator.share)void navigator.share(shareData).catch(()=>{});
        else if(navigator.clipboard&&navigator.clipboard.writeText)void navigator.clipboard.writeText(shareData.text+" "+shareData.url).then(()=>setStatus("Enlace de la ficha copiado."));
        else setStatus("Este navegador no permite compartir desde la ficha.");
        return;
      }
      if(button.hasAttribute("data-detail-back")||button.hasAttribute("data-detail-close")){closeDetail();return;}
      if(button.hasAttribute("data-detail-fav")){
        const key=itemKey(state.detail);if(state.favorites.has(key))state.favorites.delete(key);else state.favorites.add(key);
        saveFavorites();renderDetail();return;
      }
      if(button.hasAttribute("data-play-detail")){
        if(state.detail&&state.detail.type!=="series")enterPlaybackFullscreen();
        void playDetail(state.detail);return;
      }
      if(button.dataset.animePlayEpisode){
        const ep=(state.detail&&Array.isArray(state.detail.videos)?state.detail.videos:[]).find(x=>String(x.id)===String(button.dataset.animePlayEpisode));
        if(ep){void playAnimeProviderEpisode(state.detail,ep);}return;
      }
      if(button.hasAttribute("data-play-selected-episode")){
        const ep=Object.values(state.seriesInfo&&state.seriesInfo.episodes||{}).flat().find(x=>String(x.id)===String(state.seriesEpisodeId));
        if(ep){enterPlaybackFullscreen();void playEpisode(state.detail,ep);}return;
      }
      if(button.dataset.playEpisode){
        const ep=Object.values(state.seriesInfo&&state.seriesInfo.episodes||{}).flat().find(x=>String(x.id)===String(button.dataset.playEpisode));
        if(ep){enterPlaybackFullscreen();void playEpisode(state.detail,ep);}return;
      }
      if(button.hasAttribute("data-reload")){void loadCatalogs(true);return;}
    });
    root.addEventListener("submit",event=>{
      if(event.target.id==="xcat-global-m3u-add-form"){event.preventDefault();void saveGlobalM3USettings();return;}
      if(event.target.id==="xcat-user-media-form"){event.preventDefault();addUserMedia(event.target);return;}
      if(event.target.id==="xcat-m3u-url-form"){event.preventDefault();void addM3USource($("xcat-m3u-url")?$("xcat-m3u-url").value:"");return;}
      if(event.target.id==="xcat-cloudstream-search-form"){
        event.preventDefault();
        state.cloudStreamQuery=$("xcat-cloudstream-query")?$("xcat-cloudstream-query").value.trim():"";
        void loadCloudStreamPage(true);
      }
      if(event.target.id==="xcat-anime-provider-search-form"){
        event.preventDefault();
        state.animeProviderQuery=$("xcat-anime-provider-query")?$("xcat-anime-provider-query").value.trim():"";
        void loadAnimeProviderCatalog(true);
      }
    });
    root.addEventListener("change",event=>{
      if(event.target.id==="xcat-quality-level"&&window.mediaChafaTV&&window.mediaChafaTV.selectQuality){window.mediaChafaTV.selectQuality(event.target.value);return;}
      if(event.target.id==="xcat-audio-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectAudioTrack){window.mediaChafaTV.selectAudioTrack(event.target.value);return;}
      if(event.target.id==="xcat-subtitle-track"&&window.mediaChafaTV&&window.mediaChafaTV.selectSubtitleTrack){window.mediaChafaTV.selectSubtitleTrack(event.target.value);return;}
      if(event.target.id==="xcat-season"){state.season=event.target.value;state.seriesEpisodeId="";renderDetail();return;}
      if(event.target.id==="xcat-series-episode"){state.seriesEpisodeId=event.target.value;return;}
      if(event.target.id==="xcat-anime-episode"){
        const episode=(state.detail&&state.detail.videos||[]).find(entry=>String(entry.id)===String(event.target.value));
        if(episode)void playAnimeProviderEpisode(state.detail,episode);
        return;
      }
      if(event.target.id==="xcat-detail-audio" || event.target.id==="xcat-detail-subtitles"){
        if(event.target.id==="xcat-detail-audio") state.detailPrefs.audio=event.target.value;
        else state.detailPrefs.subtitles=event.target.value;
        if(state.detail && state.detail.animeProvider){
          const side=root.querySelector(".xcat-detail-side");
          const scrollTop=side?side.scrollTop:0;
          state.animeStreamSelectedIndex=bestAnimeStreamIndex();
          refreshAnimeStreamChoicesInPlace();
          if(side)side.scrollTop=scrollTop;
        }
        return;
      }
      if(event.target.id==="xcat-detail-buffer"){state.detailPrefs.buffer=event.target.value;return;}
    });
  }
  function renderRelatedItems(item) {
    const source=item.type==="series"?mergeItems("series"):mergeItems("movie");
    const free=FREE_CATALOG.filter(entry=>entry.type===item.type);
    const licensed=state.licensedMovieItems.filter(entry=>entry.type===item.type);
    const candidates=source.concat(licensed,free).filter(entry=>itemKey(entry)!==itemKey(item)&&hasPlayableSource(entry));
    const wanted=(item.genres||[]).map(norm).filter(Boolean);
    const scored=candidates.map(entry=>({item:entry,score:(entry.genres||[]).map(norm).filter(g=>wanted.includes(g)).length}))
      .sort((a,b)=>b.score-a.score);
    const chosen=(scored.filter(entry=>entry.score>0).concat(scored.filter(entry=>entry.score===0))).slice(0,10).map(entry=>entry.item);
    if(!chosen.length)return '<div class="xcat-detail-empty">Todavía no hay títulos relacionados disponibles en este catálogo.</div>';
    return '<div class="xcat-related-grid">'+chosen.map(entry=>{
      const poster=safeHttp(entry.poster);
      return '<button type="button" class="xcat-related-card" data-related-item="'+esc(itemKey(entry))+'">'+
        (poster?'<img src="'+esc(poster)+'" alt="" loading="lazy" referrerpolicy="no-referrer">':'<span class="xcat-related-fallback">▶</span>')+
        '<strong>'+esc(entry.title)+'</strong><small>'+esc([entry.year,entry.genres&&entry.genres[0]].filter(Boolean).join(" · "))+'</small></button>';
    }).join("")+'</div>';
  }
  function renderDetail() {
    const panel = $("xcat-detail");
    if (!panel) return;
    if (!state.detail) { panel.classList.add("hidden"); panel.innerHTML = ""; return; }
    const item = state.detail;
    const bg = safeHttp(item.backdrop) || safeHttp(item.poster);
    const fav = state.favorites.has(itemKey(item));
    const isSeries = item.type === "series";
    const animeVideos = item.animeProvider && Array.isArray(item.videos)
      ? item.videos.filter(video => video && video.id && video.available !== false) : [];
    const pelisflixDirect = Boolean(item.pelisflixSlug && (item.servers || []).some(server => server.direct));
    const available = Boolean(item.providerData || item.freeVideoId || item.animeProvider || pelisflixDirect);
    const kicker = item.animeProvider
      ? (item.animeProviderLabel || "ANIME") + " · CATÁLOGO"
      : (item.pelisflixSlug ? "PELÍCULA · PELICULASFLIX" :
        (isSeries ? "SERIE" : "PELÍCULA") + (item.freeVideoId ? " · CANAL OFICIAL" : (available ? " · LISTO PARA REPRODUCIR" : " · CATÁLOGO")));
    const meta = [item.year, item.runtime, item.rating ? ("★ " + item.rating) : "",
      ...(Array.isArray(item.genres) ? item.genres.slice(0, 3) : [])].filter(Boolean);

    let play = "";
    if (item.animeProvider) {
      play = "";
    } else if (item.freeVideoId) {
      play = '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>';
    } else if (item.pelisflixSlug) {
      play = pelisflixDirect
        ? '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>'
        : '<span class="xcat-detail-hint">Este título no ofrece un archivo directo compatible.</span>';
    } else if (item.providerData && ["global-m3u-series","global-xtream-series"].includes(item.providerData.providerType)) {
      play = '<span class="xcat-detail-hint">Elegí un episodio para reproducirlo.</span>';
    } else if (available && (!isSeries || (item.m3uSources && item.m3uSources.length))) {
      play = '<button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button>';
    } else if (!available) {
      play = '<button class="xcat-secondary" type="button" data-open-source>＋ Conectar fuente</button>';
    }

    let episodesHtml = "";
    if (item.animeProvider && animeVideos.length) {
      const selectedId = String(state.animeStreamEpisodeId || animeVideos[0].id);
      const selected = animeVideos.find(video => String(video.id) === selectedId) || animeVideos[0];
      if (!state.animeStreamEpisodeId) state.animeStreamEpisodeId = String(selected.id);
      episodesHtml = '<section class="xcat-episodes xcat-detail-episodes xcat-anime-selection">' +
        '<div class="xcat-anime-selector-row"><div><h3>Capítulo</h3><small>' + animeVideos.length + ' disponibles</small></div>' +
        '<select id="xcat-anime-episode" class="xcat-select" aria-label="Elegir capítulo">' +
        animeVideos.map((episode, index) => '<option value="' + esc(episode.id) + '"' +
          (String(episode.id) === String(selected.id) ? ' selected' : '') + '>' +
          esc(episode.title || ("Episodio " + (episode.episode || episode.number || index + 1))) + '</option>').join("") +
        '</select></div><div class="xcat-anime-current">' + esc(selected.title || item.title) + '</div>' +
        renderAnimeStreamChoices(selected.id) +
        '<div class="xcat-anime-play-controls">' +
          '<button type="button" class="xcat-primary xcat-anime-play-action" data-anime-play-selected-stream disabled>▶ Buscando reproductores…</button>' +
          '<button type="button" class="xcat-secondary xcat-anime-retry-action" data-anime-retry-stream hidden>↻ Reintentar</button>' +
          '<small class="xcat-anime-play-status" role="status" aria-live="polite">Elegí el reproductor y tocá Reproducir.</small>' +
        '</div></section>';
    } else if (isSeries && !item.freeVideoId && !item.animeProvider &&
      (!(item.m3uSources && item.m3uSources.length) || (item.providerData && ["global-m3u-series","global-xtream-series"].includes(item.providerData.providerType)))) {
      const episodes = state.seriesInfo && state.seriesInfo.episodes || {};
      const seasons = Object.keys(episodes).sort((a, b) => Number(a) - Number(b));
      if (!state.season && seasons.length) state.season = seasons[0];
      const list = Array.isArray(episodes[state.season]) ? episodes[state.season] : [];
      if (!state.seriesEpisodeId && list.length) state.seriesEpisodeId = String(list[0].id);
      episodesHtml = seasons.length
        ? '<section class="xcat-episodes xcat-detail-episodes xcat-series-selection">' +
          '<div class="xcat-anime-selector-row"><div><h3>Temporada</h3></div>' +
          '<select id="xcat-season" class="xcat-select" aria-label="Elegir temporada">' +
          seasons.map(season => '<option value="' + esc(season) + '"' + (String(season) === String(state.season) ? ' selected' : '') + '>Temporada ' + esc(season) + '</option>').join("") +
          '</select></div><div class="xcat-series-episode-row">' +
          '<select id="xcat-series-episode" class="xcat-select" aria-label="Elegir episodio">' +
          list.map((episode, index) => '<option value="' + esc(episode.id) + '"' +
            (String(episode.id) === String(state.seriesEpisodeId) ? ' selected' : '') + '>' +
            esc(episode.title || episode.name || ("Episodio " + (episode.episode_num || index + 1))) + '</option>').join("") +
          '</select><button type="button" class="xcat-primary" data-play-selected-episode ' +
          (list.length ? '' : 'disabled') + '>▶ Reproducir</button></div>' +
          '<small class="xcat-anime-stream-status">' + list.length + ' episodios en esta temporada.</small></section>'
        : '<section class="xcat-episodes xcat-detail-episodes"><div class="xcat-detail-empty">' +
          (state.detailBusy ? "Cargando temporadas…" : "La fuente no entregó temporadas para esta serie.") +
          '</div></section>';
    } else if (isSeries && item.freeVideoId) {
      episodesHtml = '<section class="xcat-episodes xcat-detail-episodes"><div class="xcat-detail-single-episode">' +
        '<span>CONTENIDO DISPONIBLE</span><strong>' + esc(item.title) +
        '</strong><button class="xcat-primary" type="button" data-play-detail>▶ Reproducir</button></div></section>';
    } else if (item.animeProvider && !animeVideos.length) {
      episodesHtml = '<section class="xcat-episodes xcat-detail-episodes"><div class="xcat-detail-empty">' +
        (state.detailBusy ? "Cargando capítulos…" : "La fuente no devolvió capítulos para este título.") +
        '</div></section>';
    }

    let optionsHtml = "";
    if (item.animeProvider) {
      optionsHtml = renderAnimeStreamPreferences();
    } else {
      const prefs = state.detailPrefs || {audio:"auto",subtitles:"auto",buffer:"balanced"};
      const audioValue = ["auto","es","es-419","original"].includes(prefs.audio) ? prefs.audio : "auto";
      const subtitleValue = ["auto","es","off"].includes(prefs.subtitles) ? prefs.subtitles : "auto";
      const bufferValue = ["balanced","compatibility","light"].includes(prefs.buffer) ? prefs.buffer : "balanced";
      optionsHtml = '<section class="xcat-playback-settings"><div class="xcat-settings-head"><h3>Audio y subtítulos</h3><small>Preferencia para este título</small></div>' +
        '<div class="xcat-settings-grid">' +
        '<label>Audio<select id="xcat-detail-audio"><option value="auto"' + (audioValue === "auto" ? " selected" : "") + '>Automático</option>' +
        '<option value="es"' + (audioValue === "es" ? " selected" : "") + '>Español</option>' +
        '<option value="es-419"' + (audioValue === "es-419" ? " selected" : "") + '>Latino</option>' +
        '<option value="original"' + (audioValue === "original" ? " selected" : "") + '>Original</option></select></label>' +
        '<label>Subtítulos<select id="xcat-detail-subtitles"><option value="auto"' + (subtitleValue === "auto" ? " selected" : "") + '>Automáticos</option>' +
        '<option value="es"' + (subtitleValue === "es" ? " selected" : "") + '>Español</option>' +
        '<option value="off"' + (subtitleValue === "off" ? " selected" : "") + '>Desactivados</option></select></label>' +
        '<label>Buffer<select id="xcat-detail-buffer"><option value="balanced"' + (bufferValue === "balanced" ? " selected" : "") + '>Equilibrado</option>' +
        '<option value="compatibility"' + (bufferValue === "compatibility" ? " selected" : "") + '>Estable</option>' +
        '<option value="light"' + (bufferValue === "light" ? " selected" : "") + '>Ligero</option></select></label></div>' +
        '<small class="xcat-settings-note">Las pistas finales dependen del reproductor seleccionado.</small></section>';
    }

    const facts = item.animeProvider ? "" : '<div class="xcat-detail-facts">' +
      fact("Año", item.year) + fact("Idioma", item.language) +
      fact("Fuente", item.sourceName || item.source || item.animeProviderLabel || state.sourceLabel) + '</div>';
    const note = item.animeProvider
      ? ""
      : (item.pelisflixSlug ? (pelisflixDirect ? "PeliculasFlix · archivo directo." : "PeliculasFlix · sin archivo directo compatible.") :
        (item.freeVideoId ? "Publicado por " + (item.sourceName || "el canal oficial") + "." :
          (available ? "Fuente conectada: " + state.sourceLabel : "Ficha informativa.")));

    panel.innerHTML =
      '<div class="xcat-detail-top"><button class="xcat-back" type="button" data-detail-back>← Catálogo</button>' +
      '<span class="xcat-detail-top-label">KNMOLLPY · ZENPLAY</span>' +
      '<button class="xcat-icon-button xcat-detail-close" type="button" data-detail-close aria-label="Cerrar ficha">×</button></div>' +
      '<section class="xcat-detail-layout">' +
        '<div class="xcat-detail-hero">' +
          (bg ? '<img class="xcat-detail-backdrop" src="' + esc(bg) + '" alt="" referrerpolicy="no-referrer">' : '<div class="xcat-detail-no-image">ZENPLAY</div>') +
          '<div class="xcat-detail-gradient"></div><span class="xcat-detail-image-tag">' +
          (item.category==="anime" ? "ANIME" : (isSeries || item.animeProvider ? "SERIE / ANIME" : "PELÍCULA")) + '</span></div>' +
        '<section class="xcat-detail-side' + (item.animeProvider ? ' xcat-anime-detail' : '') + '">' +
          '<div class="xcat-detail-info"><span class="xcat-kicker">' + esc(kicker) + '</span><h2>' + esc(item.title) + '</h2>' +
            '<div class="xcat-detail-meta">' + meta.map(value => '<span>' + esc(value) + '</span>').join("") + '</div>' +
            '<p>' + esc(item.synopsis || (state.detailBusy ? "Cargando información…" : "No hay sinopsis disponible.")) + '</p>' +
            (state.detailBusy ? '<div class="xcat-detail-loading">Cargando ficha…</div>' : "") +
            (state.detailError ? '<div class="xcat-detail-loading">' + esc(state.detailError) + '</div>' : "") +
            '<div class="xcat-detail-actions">' + (item.animeProvider ? "" : '<div class="xcat-detail-play">' + play + '</div>') +
              '<button class="xcat-secondary" type="button" data-detail-fav>' + (fav ? "♥ En Mi lista" : "＋ Mi lista") + '</button></div></div>' +
          optionsHtml + facts + episodesHtml +
          '<div class="xcat-detail-foot">' + esc(note) + '</div>' +
        '</section></section>';
    panel.classList.remove("hidden");
    syncAnimePlayAction();
  }
  function init() {
    renderShell();
    startSystemStatus();
    bindRoot();
    const tvTab = $("tv-tab");
    if (tvTab) {
      tvTab.addEventListener("click", () => {
        if (!root.classList.contains("is-fullscreen") && document.fullscreenElement !== root) {
          void activateXuperFullscreen();
        }
      });
    }
    document.addEventListener("fullscreenchange",()=>{
      const video=$("xt-video");
      if(video&&document.fullscreenElement===video){
        void redirectNativeVideoFullscreen(video);
        return;
      }
      if(state.videoFullscreen){
        if(document.fullscreenElement!==root&&!state.videoFullscreenRedirect){
          void exitVideoFullscreen();
          return;
        }
        root.classList.remove("is-fullscreen","is-landscape-fallback");
        syncFullscreenButton();
        return;
      }
      const nativeActive=document.fullscreenElement===root;
      root.classList.toggle("is-fullscreen",nativeActive);
      if(!nativeActive)root.classList.remove("is-landscape-fallback");
      if(!nativeActive&&!state.videoFullscreenRedirect){
        try{if(window.screen&&window.screen.orientation&&window.screen.orientation.unlock)window.screen.orientation.unlock();}catch(_error){}
      }
      syncFullscreenButton();
    });
    // Safari/WebKit puede usar su propio modo de pantalla completa para videos.
    root.addEventListener("webkitbeginfullscreen",event=>{
      const video=event.target;
      if(video&&video.id==="xt-video")void redirectNativeVideoFullscreen(video);
    },true);
    document.addEventListener("keydown",event=>{
      if(event.key!=="Escape"&&event.key!=="Backspace")return;
      const target=event.target;
      if(target&&((target.isContentEditable)||/^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))return;
      if(state.videoFullscreen&&event.key==="Escape"&&document.fullscreenElement!==root){
        event.preventDefault();event.stopImmediatePropagation();void exitVideoFullscreen();return;
      }
      if(state.detail){
        event.preventDefault();event.stopPropagation();closeDetail();
        return;
      }
      if(document.fullscreenElement===root&&event.key==="Escape")return;
      if(state.playerVisible){event.preventDefault();event.stopImmediatePropagation();void stopPlaybackInPlace();}
    },true);
    window.addEventListener("popstate",()=>{
      if(state.detail){closeDetail();return;}
      if(state.playerVisible)void stopPlaybackInPlace(true);
      state.immersiveHistoryGuard=false;
    });
    if(window.mediaChafaTV&&window.mediaChafaTV.onTracksChanged)window.mediaChafaTV.onTracksChanged(renderTrackControls);
    if(!state.catalogReady)void loadCatalogs();
    if(!state.licensedMoviesReady&&!state.licensedMoviesBusy)void loadLicensedMovieCatalog();
    if(!state.cloudStreamReady&&!state.cloudStreamBusy)void loadCloudStreamPage(true);
    if(!state.cloudStreamProvidersReady)void loadCloudStreamProviders();
    if(!state.animeProviderReady&&!state.animeProviderBusy)void loadAnimeProviderCatalog(true);
    // Cargar por separado notas compartidas y sesión propietaria: el catálogo
    // privado no depende de que el servicio de notas devuelva canEdit=true.
    if(typeof window.mediaChafaBetaAuth==="function"){
      void refreshSavedIptvOwner();
      void loadAccountNotes({skipGlobalM3URefresh:true});
    }
    if(!state.epgReady&&!state.epgBusy)void loadEpgPrograms();
    if(window.__mediaChafaZenplayEpgTimer)clearInterval(window.__mediaChafaZenplayEpgTimer);
    window.__mediaChafaZenplayEpgTimer=window.setInterval(()=>{
      if(document.visibilityState!=="hidden")void loadEpgPrograms();
    },60000);
    // Comprobar primero el permiso de propietario; después cargar el catálogo.
    // Si existe una M3U antigua guardada localmente, se migra al servidor global.
    void (async()=>{
      await loadGlobalM3USettings(true);
      await loadGlobalM3UPlaylist(true);
    })();
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init,{once:true});
  else init();
})();