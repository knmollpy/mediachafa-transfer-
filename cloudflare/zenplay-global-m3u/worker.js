export default {
  async fetch(request, env) {
    const cors = {
      "Access-Control-Allow-Origin":"*",
      "Access-Control-Allow-Methods":"GET,POST,PUT,DELETE,HEAD,OPTIONS",
      "Access-Control-Allow-Headers":"Authorization,Content-Type,Range,apikey",
      "Access-Control-Expose-Headers":"Content-Length,Content-Range,Accept-Ranges,Content-Type",
      "Access-Control-Max-Age":"86400"
    };
    const json=(data,status=200,headers={})=>new Response(JSON.stringify(data),{
      status,headers:{...cors,...headers,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}
    });
    if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
    const reqUrl=new URL(request.url),kv=env.GLOBAL_CONFIG;
    if(!kv)return json({error:"El almacenamiento de ZenPlay no está configurado."},503);
    const configKey="zenplay-global-m3u:v1",ttl=86400000;
    const blocked=host=>{
      const h=String(host||"").toLowerCase().replace(/^\[|\]$/g,"");
      if(!h||h==="localhost"||h.endsWith(".localhost")||h.endsWith(".local")||h.endsWith(".lan")||h.endsWith(".internal")||h==="::1"||h==="::"||h==="0.0.0.0")return true;
      if(h.includes(":"))return /^(fc|fd|fe80:)/.test(h);
      const p=h.split(".");
      if(p.length===4&&p.every(x=>/^\d{1,3}$/.test(x)&&+x<=255)){
        const [a,b]=p.map(Number);
        return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127);
      }
      return false;
    };
    const parseUrl=(raw,allowAuth=false)=>{
      let u;try{u=new URL(String(raw||""));}catch{throw Error("El enlace no es válido.");}
      if(!["http:","https:"].includes(u.protocol)||u.hash||blocked(u.hostname)||(!allowAuth&&(u.username||u.password)))throw Error("El servidor indicado no está permitido.");
      return u;
    };
    const secret=String(env.M3U_STREAM_SECRET||"");
    const key=async()=>{
      if(!/^[a-f0-9]{64}$/i.test(secret))throw Error("Falta configurar el cifrado seguro del reproductor.");
      const bytes=new Uint8Array(32);for(let i=0;i<32;i++)bytes[i]=parseInt(secret.slice(i*2,i*2+2),16);
      return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);
    };
    const b64url=bytes=>{let s="";for(const b of bytes)s+=String.fromCharCode(b);return btoa(s).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/g,"");};
    const un64=s=>{const x=String(s||"").replace(/-/g,"+").replace(/_/g,"/");const b=atob(x+"===".slice((x.length+3)%4));return Uint8Array.from(b,c=>c.charCodeAt(0));};
    const seal=async(k,source,target,exp,basicAuth="",streamHeaders={})=>{
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const plain=new TextEncoder().encode(JSON.stringify({sid:source.id,ver:source.updatedAt,url:target,exp,auth:basicAuth,headers:streamHeaders}));
      const enc=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode("zenplay-m3u-v1")},k,plain));
      const all=new Uint8Array(iv.length+enc.length);all.set(iv);all.set(enc,iv.length);return b64url(all);
    };
    const sealSource=async(k,source,exp)=>{
      const iv=crypto.getRandomValues(new Uint8Array(12));
      const plain=new TextEncoder().encode(JSON.stringify({sid:source.id,ver:source.updatedAt,exp,mode:"source"}));
      const enc=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv,additionalData:new TextEncoder().encode("zenplay-m3u-v1")},k,plain));
      const all=new Uint8Array(iv.length+enc.length);all.set(iv);all.set(enc,iv.length);return b64url(all);
    };
    const unseal=async(k,token)=>{
      const all=un64(token);if(all.length<29||all.length>16000)throw Error("Enlace de reproducción inválido.");
      const plain=await crypto.subtle.decrypt({name:"AES-GCM",iv:all.slice(0,12),additionalData:new TextEncoder().encode("zenplay-m3u-v1")},k,all.slice(12));
      const p=JSON.parse(new TextDecoder().decode(plain));
      if(!p.sid||(!p.url&&p.mode!=="source")||Number(p.exp)<Date.now())throw Error("El enlace de reproducción venció. Actualizá el catálogo.");
      return p;
    };
    const config=async()=>{
      const old=await kv.get(configKey,"json");
      if(old&&Array.isArray(old.sources))return {sources:old.sources.filter(s=>s&&s.id&&s.label&&s.url),updatedAt:old.updatedAt||null};
      if(old&&typeof old.url==="string"&&old.url){
        const migrated={sources:[{id:crypto.randomUUID(),label:"Lista M3U principal",url:old.url,updatedAt:old.updatedAt||new Date().toISOString()}],updatedAt:old.updatedAt||new Date().toISOString()};
        await kv.put(configKey,JSON.stringify(migrated));return migrated;
      }
      return {sources:[],updatedAt:null};
    };
    const persist=async(c)=>{c.updatedAt=new Date().toISOString();await kv.put(configKey,JSON.stringify(c));return c;};
    const retryableM3UStatus=status=>status===408||status===425||status===429||(status>=500&&status<=599);
    const retryAfterMs=response=>{
      const value=response.headers.get("Retry-After");
      if(!value)return null;
      const seconds=Number(value);
      if(Number.isFinite(seconds)&&value.trim()!=="")return Math.max(0,Math.min(5000,seconds*1000));
      const date=Date.parse(value);
      return Number.isFinite(date)?Math.max(0,Math.min(5000,date-Date.now())):null;
    };
    const waitM3U=ms=>new Promise(resolve=>setTimeout(resolve,ms));
    const m3UHttpError=(status,attempts,retryAfter)=>{
      let reason="El proveedor respondió HTTP "+status+" al descargar la M3U.";
      if(status===401||status===403)reason+=" El proveedor no autorizó la descarga; revisá el acceso y que el enlace completo siga vigente.";
      else if(status===404)reason+=" No se encontró el archivo o endpoint M3U indicado.";
      else if(status===429)reason+=" El proveedor está limitando las solicitudes.";
      else if(status===503)reason+=" Su servidor está temporalmente no disponible, saturado o en mantenimiento.";
      else if(status===502||status===504)reason+=" Hubo un problema temporal entre el proveedor y su servidor de contenido.";
      else if(status>=500)reason+=" Es un problema del servidor del proveedor, no un error del formato M3U.";
      if(retryableM3UStatus(status)){
        reason+=" ZenPlay reintentó "+attempts+" veces";
        if(retryAfter!==null)reason+="; el proveedor indicó esperar aproximadamente "+Math.ceil(retryAfter/1000)+" segundo(s)";
        reason+=". La fuente queda conservada y se puede volver a consultar al actualizar el catálogo.";
      }
      const error=new Error(reason);
      error.status=status;
      error.retryable=retryableM3UStatus(status);
      error.attempts=attempts;
      return error;
    };
    const fetchM3UResponse=async url=>{
      let lastNetworkError=null;
      for(let attempt=1;attempt<=3;attempt++){
        let response;
        try{
          response=await fetch(url,{redirect:"manual",signal:AbortSignal.timeout(45000),headers:{
            "User-Agent":"ZenPlay/1.0",
            "Accept":"audio/x-mpegurl,application/vnd.apple.mpegurl,application/x-mpegurl,text/plain,*/*"
          }});
        }catch(error){
          lastNetworkError=error;
          if(attempt<3){
            await waitM3U(attempt===1?800:1800);
            continue;
          }
          const failure=new Error("No se pudo conectar con el proveedor después de 3 intentos. Puede estar fuera de servicio, bloquear la conexión o no responder a tiempo.");
          failure.retryable=true;
          failure.networkError=String(error&&error.name||"NetworkError");
          failure.attempts=attempt;
          throw failure;
        }
        if(response.ok||[301,302,303,307,308].includes(response.status))return response;
        const retryable=retryableM3UStatus(response.status);
        const retryAfter=retryAfterMs(response);
        if(retryable&&attempt<3){
          try{await response.body?.cancel();}catch{}
          await waitM3U(retryAfter===null?(attempt===1?800:1800):retryAfter);
          continue;
        }
        throw m3UHttpError(response.status,attempt,retryAfter);
      }
      const failure=new Error("No se pudo conectar con el proveedor después de varios intentos.");
      failure.retryable=true;
      failure.cause=lastNetworkError;
      throw failure;
    };
    const getM3U=async(raw)=>{
      let u=parseUrl(raw);
      for(let hop=0;hop<8;hop++){
        const r=await fetchM3UResponse(u);
        if([301,302,303,307,308].includes(r.status)){
          const loc=r.headers.get("Location");
          if(!loc)throw Error("El proveedor respondió una redirección incompleta.");
          // Los proveedores suelen mover la lista a otro host/CDN. Cada salto
          // vuelve a pasar por parseUrl para bloquear destinos locales o privados.
          u=parseUrl(new URL(loc,u).href);
          continue;
        }
        if(!r.ok)throw m3UHttpError(r.status,1,null);
        const len=Number(r.headers.get("Content-Length")||0);
        if(len>33554432)throw Error("La lista supera 32 MB.");
        const bytes=new Uint8Array(await r.arrayBuffer());
        if(bytes.byteLength>33554432)throw Error("La lista supera 32 MB.");
        let body="";
        if(bytes.length>=2&&bytes[0]===0xff&&bytes[1]===0xfe){
          body=new TextDecoder("utf-16le").decode(bytes.slice(2));
        }else if(bytes.length>=2&&bytes[0]===0xfe&&bytes[1]===0xff){
          const swapped=new Uint8Array(bytes.length-2);
          for(let i=2;i+1<bytes.length;i+=2){swapped[i-2]=bytes[i+1];swapped[i-1]=bytes[i];}
          body=new TextDecoder("utf-16le").decode(swapped);
        }else{
          body=new TextDecoder("utf-8").decode(bytes);
          if(body.includes("\ufffd"))body=new TextDecoder("windows-1252").decode(bytes);
        }
        body=body.replace(/^\uFEFF/,"").replace(/\u0000/g,"").replace(/\r\n?/g,"\n");
        const hasExtinf=/#EXTINF:/i.test(body);
        const hasUrl=/(?:^|\n)\s*https?:\/\//im.test(body);
        if(!/^\s*#EXTM3U/im.test(body)&&!hasExtinf&&!hasUrl){
          throw Error("El proveedor respondió, pero el contenido no parece una lista M3U.");
        }
        return {body,base:new URL(".",u).href,finalUrl:u.href};
      }
      throw Error("El proveedor realizó más de 8 redirecciones al entregar la M3U.");
    };
    const attr=(s,n)=>{const q=s.match(new RegExp(n+'="([^"]*)"',"i"));if(q)return q[1];const b=s.match(new RegExp(n+"=([^,\\s]+)","i"));return b?b[1]:"";};
    const classify=(group,target)=>{
      const x=(group+" "+target).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      if(/series|serie|anime|episodio|temporada/.test(x)||/\/series\//.test(x))return "series";
      if(/movie|movies|pelicula|peliculas|cine|film|vod|\/movie\//.test(x)||/\.(mp4|mkv|avi|m4v|mov|webm)(?:$|\?)/.test(x))return "movie";
      return "live";
    };
    const imageUrl=raw=>{try{const u=parseUrl(raw);for(const p of ["username","password","token","auth","apikey","api_key","key"])u.searchParams.delete(p);return u.href.slice(0,1600);}catch{return "";}};
    const sourceEntries=(body,source,base,options={})=>{
      let pending=null,groupFallback="",totalEntries=0,streamLines=0,skipped=0,validCount=0;
      const out=[],invalidExamples=[],counts={movie:0,series:0,live:0};
      const onlyIndex=Number.isSafeInteger(options.onlyIndex)?options.onlyIndex:null;
      const collect=options.collect!==false;
      const onEntry=typeof options.onEntry==="function"?options.onEntry:null;
      const readAttrs=line=>{
        const attrs={};
        const pattern=/([A-Za-z0-9_-]+)=("(?:[^"]*)"|'(?:[^']*)'|[^\s,]+)/g;
        for(const match of line.matchAll(pattern)){
          const raw=match[2]||"";
          attrs[match[1].toLowerCase()]=raw.length>=2&&((raw[0]==='"'&&raw.at(-1)==='"')||(raw[0]==="'"&&raw.at(-1)==="'"))?raw.slice(1,-1):raw;
        }
        return attrs;
      };
      const cleanHeader=value=>String(value||"").replace(/[\r\n\0]/g,"").trim().slice(0,1000);
      const addHeader=(target,name,value)=>{
        const key=String(name||"").toLowerCase();
        if(key==="http-user-agent"||key==="user-agent")target.userAgent=cleanHeader(value);
        if(key==="http-referrer"||key==="http-referer"||key==="referer"||key==="referrer")target.referrer=cleanHeader(value);
      };
      const processStreamLine=line=>{
        streamLines++;
        try{
          let target=line,pipeHeaders={};
          const pipe=line.indexOf("|");
          if(pipe>=0){
            target=line.slice(0,pipe).trim();
            const options=new URLSearchParams(line.slice(pipe+1).replace(/^\?/,""));
            for(const [key,value] of options.entries())addHeader(pipeHeaders,key,value);
          }
          const u=parseUrl(new URL(target,base).href,true);
          let basic="";
          if(u.username||u.password){
            let user="",pass="";
            try{user=decodeURIComponent(u.username);pass=decodeURIComponent(u.password);}catch{user=u.username;pass=u.password;}
            basic="Basic "+btoa(unescape(encodeURIComponent(user+":"+pass)));
            u.username="";u.password="";
          }
          const meta=pending||{
            title:"Canal "+(validCount+1),group:groupFallback||"Sin categoría",
            tvgId:"",logo:"",userAgent:"",referrer:""
          };
          const headers={
            userAgent:pipeHeaders.userAgent||meta.userAgent||"",
            referrer:pipeHeaders.referrer||meta.referrer||""
          };
          const title=String(meta.title||"Contenido").replace(/[\r\n]/g," ").trim().slice(0,200)||"Contenido";
          const group=String(meta.group||"Sin categoría").slice(0,120);
          const type=classify(group,u.href);
          const index=validCount++;
          counts[type]=(counts[type]||0)+1;
          const item={
            id:source.id+":"+index,sourceId:source.id,sourceLabel:source.label,
            title,group,tvgId:String(meta.tvgId||"").slice(0,160),
            logo:imageUrl(meta.logo||""),type,url:u.href,basic,headers
          };
          if(collect&&(onlyIndex===null||onlyIndex===index))out.push(item);
          if(onEntry&&(onlyIndex===null||onlyIndex===index))onEntry(item,index);
        }catch(e){
          skipped++;
          if(invalidExamples.length<3)invalidExamples.push(String(e&&e.message||"Enlace no válido").slice(0,160));
        }
        pending=null;
      };
      const textBody=String(body||"");
      for(const match of textBody.matchAll(/[^\r\n]+/g)){
        const line=match[0].trim();
        if(!line)continue;
        if(/^#EXTINF:/i.test(line)){
          const comma=line.indexOf(",");
          const meta=comma<0?line:line.slice(0,comma);
          const attrs=readAttrs(meta);
          totalEntries++;
          pending={
            title:(comma>=0?line.slice(comma+1).trim():"")||attrs["tvg-name"]||attrs["tvg-id"]||"Contenido",
            group:attrs["group-title"]||groupFallback||"Sin categoría",
            tvgId:attrs["tvg-id"]||"",
            logo:attrs["tvg-logo"]||"",
            userAgent:cleanHeader(attrs["http-user-agent"]||""),
            referrer:cleanHeader(attrs["http-referrer"]||attrs["http-referer"]||"")
          };
          groupFallback="";
          continue;
        }
        if(/^#EXTGRP:/i.test(line)){
          groupFallback=line.slice(8).trim().slice(0,120);
          if(pending&&(!pending.group||pending.group==="Sin categoría"))pending.group=groupFallback;
          continue;
        }
        const option=line.match(/^#EXTVLCOPT:(http-user-agent|http-referrer|http-referer)=(.*)$/i);
        if(option){
          if(!pending)pending={title:"Contenido",group:groupFallback||"Sin categoría",tvgId:"",logo:"",userAgent:"",referrer:""};
          addHeader(pending,option[1],option[2]);
          continue;
        }
        if(line.startsWith("#"))continue;
        processStreamLine(line);
      }
      return {items:out,totalEntries,streamLines,skipped,invalidExamples,validCount,counts};
    };
    const validateM3U=async(url,source)=>{
      const fetched=await getM3U(url);
      const parsed=sourceEntries(fetched.body,source,fetched.base,{collect:false});
      const counts=parsed.counts;
      if(!parsed.validCount){
        const reason=parsed.streamLines
          ?"La M3U tiene "+parsed.streamLines+" enlaces, pero ninguno pudo procesarse. "+(parsed.invalidExamples[0]||"Revisá el formato de la lista.")
          :"La M3U respondió correctamente, pero no contiene enlaces de reproducción reconocibles.";
        throw Error(reason);
      }
      return {
        entryCount:Math.max(parsed.totalEntries,parsed.streamLines),
        extinfCount:parsed.totalEntries,streamLines:parsed.streamLines,
        usableCount:parsed.validCount,skippedCount:parsed.skipped,counts,
        warning:parsed.skipped?parsed.skipped+" enlace(s) no válidos se omitirán.":"",
        finalHost:(()=>{try{return new URL(fetched.finalUrl).host;}catch{return "";}})()
      };
    };
    const safeDiagnostic=message=>String(message||"No se pudo leer la lista.")
      .replace(/https?:\/\/[^\s)]+/gi,"[enlace privado]")
      .replace(/([?&](?:username|user|password|pass|token|auth|api_key|apikey)=)[^&\s]*/gi,"$1[oculto]")
      .slice(0,240);
    const proxyUrl=async(k,source,target,exp,origin,basic="",headers={})=>origin+"/stream?token="+encodeURIComponent(await seal(k,source,target,exp,basic,headers));
    const streamFingerprint=entry=>{
      const value=[entry.url,entry.basic||"",entry.headers&&entry.headers.userAgent||"",entry.headers&&entry.headers.referrer||""].join("\n");
      let hash=2166136261;
      for(let i=0;i<value.length;i++){hash^=value.charCodeAt(i);hash=Math.imul(hash,16777619);}
      return (hash>>>0).toString(36);
    };
    const sourceProxyUrl=(token,index,origin,entry)=>origin+"/stream?token="+encodeURIComponent(token)+"&i="+index+"&h="+streamFingerprint(entry);
    const buildCatalog=async(c,origin)=>{
      const k=await key(),exp=Date.now()+ttl,items=[],errors=[],sourceStats=[];
      // Procesar una fuente a la vez reduce el pico de memoria cuando una lista M3U es grande.
      for(const source of c.sources){
        const started=Date.now();
        try{
          const m=await getM3U(source.url);
          const sourceToken=await sealSource(k,source,exp);
          const parsed=sourceEntries(m.body,source,m.base,{
            collect:false,
            onEntry:(e,index)=>{
              items.push({
                id:e.id,sourceId:e.sourceId,sourceLabel:e.sourceLabel,title:e.title,group:e.group,
                tvgId:e.tvgId,logo:e.logo,type:e.type,
                streamUrl:sourceProxyUrl(sourceToken,index,origin,e)
              });
            }
          });
          if(!parsed.validCount){
            const reason=parsed.streamLines
              ?"La lista tiene "+parsed.streamLines+" enlaces, pero ninguno pudo procesarse. "+(parsed.invalidExamples[0]||"Revisá el formato de los enlaces.")
              :"La lista respondió correctamente, pero no contiene enlaces de reproducción reconocibles.";
            sourceStats.push({sourceId:source.id,sourceLabel:source.label,status:"empty",entryCount:0,streamLines:parsed.streamLines,usableCount:0,skippedCount:parsed.skipped,counts:{movie:0,series:0,live:0},warning:"",error:reason,durationMs:Date.now()-started});
            errors.push({sourceId:source.id,sourceLabel:source.label,message:reason});
            continue;
          }
          const counts=parsed.counts;
          const warning=parsed.skipped
            ?parsed.skipped+" enlace(s) se omitieron por tener una dirección no permitida o inválida"+(parsed.invalidExamples.length?": "+parsed.invalidExamples.join("; "):".")
            :"";
          sourceStats.push({
            sourceId:source.id,sourceLabel:source.label,status:warning?"partial":"ok",
            entryCount:Math.max(parsed.totalEntries,parsed.streamLines),streamLines:parsed.streamLines,
            usableCount:parsed.validCount,skippedCount:parsed.skipped,counts,warning,error:"",
            durationMs:Date.now()-started
          });
        }catch(e){
          const message=safeDiagnostic(e&&e.message);
          const retryable=Boolean(e&&e.retryable);
          const errorCode=Number(e&&e.status||0)||null;
          sourceStats.push({sourceId:source.id,sourceLabel:source.label,status:retryable?"retry":"error",errorCode,retryable,attempts:Number(e&&e.attempts||0),entryCount:0,streamLines:0,usableCount:0,skippedCount:0,counts:{movie:0,series:0,live:0},warning:"",error:message,durationMs:Date.now()-started});
          errors.push({sourceId:source.id,sourceLabel:source.label,code:errorCode,retryable,message});
        }
      }
      const counts={movie:0,series:0,live:0};
      for(const item of items)counts[item.type]=(counts[item.type]||0)+1;
      return {
        updatedAt:c.updatedAt,fetchedAt:new Date().toISOString(),
        sources:c.sources.map(s=>({id:s.id,label:s.label,updatedAt:s.updatedAt})),
        totalCount:items.length,counts,sourceStats,items,errors
      };
    };
    const streamCatalogResponse=async(c,origin)=>{
      const k=await key(),exp=Date.now()+ttl,encoder=new TextEncoder();
      const stream=new ReadableStream({
        async start(controller){
          let buffer="",totalCount=0,cancelled=false;
          const counts={movie:0,series:0,live:0},errors=[],sourceStats=[];
          const flush=()=>{
            if(!buffer||cancelled)return;
            const chunk=buffer;buffer="";
            controller.enqueue(encoder.encode(chunk));
          };
          const write=value=>{
            if(cancelled)return;
            buffer+=value;
            if(buffer.length>=65536)flush();
          };
          try{
            write("{\"updatedAt\":"+JSON.stringify(c.updatedAt)+
              ",\"fetchedAt\":"+JSON.stringify(new Date().toISOString())+
              ",\"sources\":"+JSON.stringify(c.sources.map(s=>({id:s.id,label:s.label,updatedAt:s.updatedAt})))+
              ",\"items\":[");
            for(const source of c.sources){
              if(cancelled)break;
              const started=Date.now();
              try{
                const m=await getM3U(source.url);
                const sourceToken=await sealSource(k,source,exp);
                const parsed=sourceEntries(m.body,source,m.base,{
                  collect:false,
                  onEntry:(e,index)=>{
                    const item={
                      id:e.id,sourceId:e.sourceId,sourceLabel:e.sourceLabel,title:e.title,group:e.group,
                      tvgId:e.tvgId,logo:e.logo,type:e.type,
                      streamUrl:sourceProxyUrl(sourceToken,index,origin,e)
                    };
                    if(totalCount)write(",");
                    write(JSON.stringify(item));
                    totalCount++;
                    counts[e.type]=(counts[e.type]||0)+1;
                  }
                });
                if(!parsed.validCount){
                  const reason=parsed.streamLines
                    ?"La lista tiene "+parsed.streamLines+" enlaces, pero ninguno pudo procesarse. "+(parsed.invalidExamples[0]||"Revisá el formato de los enlaces.")
                    :"La lista respondió correctamente, pero no contiene enlaces de reproducción reconocibles.";
                  sourceStats.push({sourceId:source.id,sourceLabel:source.label,status:"empty",entryCount:0,streamLines:parsed.streamLines,usableCount:0,skippedCount:parsed.skipped,counts:{movie:0,series:0,live:0},warning:"",error:reason,durationMs:Date.now()-started});
                  errors.push({sourceId:source.id,sourceLabel:source.label,message:reason});
                  continue;
                }
                const warning=parsed.skipped
                  ?parsed.skipped+" enlace(s) se omitieron por tener una dirección no permitida o inválida"+(parsed.invalidExamples.length?": "+parsed.invalidExamples.join("; "):".")
                  :"";
                sourceStats.push({
                  sourceId:source.id,sourceLabel:source.label,status:warning?"partial":"ok",
                  entryCount:Math.max(parsed.totalEntries,parsed.streamLines),streamLines:parsed.streamLines,
                  usableCount:parsed.validCount,skippedCount:parsed.skipped,counts:parsed.counts,
                  warning,error:"",durationMs:Date.now()-started
                });
              }catch(e){
                const message=safeDiagnostic(e&&e.message);
                const retryable=Boolean(e&&e.retryable);
                const errorCode=Number(e&&e.status||0)||null;
                sourceStats.push({sourceId:source.id,sourceLabel:source.label,status:retryable?"retry":"error",errorCode,retryable,attempts:Number(e&&e.attempts||0),entryCount:0,streamLines:0,usableCount:0,skippedCount:0,counts:{movie:0,series:0,live:0},warning:"",error:message,durationMs:Date.now()-started});
                errors.push({sourceId:source.id,sourceLabel:source.label,code:errorCode,retryable,message});
              }
            }
            write("],\"totalCount\":"+totalCount+
              ",\"counts\":"+JSON.stringify(counts)+
              ",\"sourceStats\":"+JSON.stringify(sourceStats)+
              ",\"errors\":"+JSON.stringify(errors)+"}");
            flush();
            if(!cancelled)controller.close();
          }catch(error){
            if(!cancelled)controller.error(error);
          }
        },
        cancel(){cancelled=true;}
      });
      return new Response(stream,{headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
    };
    const requestStream=async(target,incoming,basic,streamHeaders={})=>{
      let current=parseUrl(target,true),auth=basic;
      for(let n=0;n<8;n++){
        const headers=new Headers({ "User-Agent":streamHeaders.userAgent||"ZenPlay/1.0" });
        if(streamHeaders.referrer)headers.set("Referer",streamHeaders.referrer);
        const range=incoming.headers.get("Range");if(range)headers.set("Range",range);
        const accept=incoming.headers.get("Accept");if(accept)headers.set("Accept",accept);
        if(auth)headers.set("Authorization",auth);
        const r=await fetch(current,{method:incoming.method==="HEAD"?"HEAD":"GET",headers,redirect:"manual",signal:AbortSignal.timeout(60000)});
        if([301,302,303,307,308].includes(r.status)){
          const loc=r.headers.get("Location");if(!loc)throw Error("Redirección de video incompleta.");
          const next=parseUrl(new URL(loc,current).href,true);if(next.origin!==current.origin)auth="";current=next;continue;
        }
        return {r,url:current.href};
      }
      throw Error("Demasiadas redirecciones del servidor.");
    };
    const rewriteHls=async(body,base,source,k,exp,origin,inheritedHeaders={})=>{
      const proxy=async(raw)=>{
        try{const u=parseUrl(new URL(raw.trim(),base).href,true);let basic="";if(u.username||u.password){basic="Basic "+btoa(unescape(encodeURIComponent(decodeURIComponent(u.username)+":"+decodeURIComponent(u.password))));u.username="";u.password="";}return await proxyUrl(k,source,u.href,exp,origin,basic,inheritedHeaders);}
        catch{return "";}
      };
      let output=body;
      const attrs=Array.from(output.matchAll(/URI=(["'])(.*?)\1/gi));
      for(let i=attrs.length-1;i>=0;i--){const m=attrs[i],replacement=await proxy(m[2]);output=output.slice(0,m.index)+"URI="+m[1]+replacement+m[1]+output.slice(m.index+m[0].length);}
      const lines=[];for(const line of output.split(/\r?\n/)){const t=line.trim();lines.push(t&&!t.startsWith("#")?await proxy(t):line);}
      return lines.join("\n");
    };

    if(reqUrl.pathname==="/health"&&request.method==="GET")return json({ok:true,service:"zenplay-global-m3u",mode:"multi-source-secure"});
    if(reqUrl.pathname==="/catalog"&&request.method==="GET"){
      try{return await streamCatalogResponse(await config(),reqUrl.origin);}
      catch(e){return json({error:e.message||"No se pudo cargar el catálogo M3U."},502);}
    }
    if(reqUrl.pathname==="/playlist"&&request.method==="GET"){
      try{
        const c=await buildCatalog(await config(),reqUrl.origin),lines=["#EXTM3U"];
        for(const x of c.items){lines.push('#EXTINF:-1 group-title="'+String(x.group).replace(/"/g,"")+'",'+String(x.title).replace(/[\r\n]/g," "));lines.push(x.streamUrl);}
        return new Response(lines.join("\n"),{headers:{...cors,"Content-Type":"application/vnd.apple.mpegurl; charset=utf-8","Cache-Control":"public, max-age=30"}});
      }catch(e){return json({error:e.message||"No se pudo generar la lista."},502);}
    }
    if(reqUrl.pathname==="/stream"&&(request.method==="GET"||request.method==="HEAD")){
      try{
        const k=await key(),p=await unseal(k,reqUrl.searchParams.get("token")),c=await config(),source=c.sources.find(s=>s.id===p.sid);
        if(!source||source.updatedAt!==p.ver)return json({error:"Esta fuente cambió o fue eliminada. Actualizá el catálogo."},410);
        let target=p.url,basic=p.auth||"",headers=p.headers||{};
        if(p.mode==="source"){
          const indexRaw=reqUrl.searchParams.get("i"),index=Number(indexRaw);
          if(indexRaw===null||!Number.isSafeInteger(index)||index<0||index>1000000)return json({error:"El enlace de reproducción no tiene un índice válido."},400);
          const fetched=await getM3U(source.url);
          const selected=sourceEntries(fetched.body,source,fetched.base,{onlyIndex:index}).items[0];
          const expectedFingerprint=reqUrl.searchParams.get("h");
          if(!selected||!expectedFingerprint||streamFingerprint(selected)!==expectedFingerprint)return json({error:"La lista del proveedor cambió desde que se cargó el catálogo. Actualizá el catálogo."},409);
          target=selected.url;basic=selected.basic;headers=selected.headers;
        }
        const {r,url:finalUrl}=await requestStream(target,request,basic,headers);
        if(!r.ok&&r.status!==206)return json({error:"El proveedor respondió HTTP "+r.status+"."},r.status);
        const ct=r.headers.get("Content-Type")||"";
        if(request.method!=="HEAD"&&(/mpegurl/i.test(ct)||/\.m3u8?$/i.test(new URL(finalUrl).pathname))){
          const bytes=new Uint8Array(await r.arrayBuffer());
          const prefix=new TextDecoder().decode(bytes.slice(0,64)).replace(/^\uFEFF/,"");
          if(/^\s*#EXTM3U/i.test(prefix)){
            if(bytes.byteLength>4194304)return json({error:"La lista HLS supera 4 MB."},502);
            const body=new TextDecoder().decode(bytes);
            return new Response(await rewriteHls(body,finalUrl,source,k,p.exp,reqUrl.origin,p.headers||{}),{status:r.status,headers:{...cors,"Content-Type":"application/vnd.apple.mpegurl; charset=utf-8","Cache-Control":"no-store"}});
          }
          // Some providers return media bytes even when the URL ends in .m3u8.
          // Preserve the original bytes instead of consuming the response and
          // trying to reuse r.body (which would now fail with a disturbed stream).
          const fallbackHeaders=new Headers(cors);
          for(const n of ["Content-Type","Content-Range","Accept-Ranges","Last-Modified","ETag"]){
            const v=r.headers.get(n);if(v)fallbackHeaders.set(n,v);
          }
          fallbackHeaders.set("Content-Length",String(bytes.byteLength));
          fallbackHeaders.set("Cache-Control","no-store");
          return new Response(bytes,{status:r.status,headers:fallbackHeaders});
        }
        const h=new Headers(cors);for(const n of ["Content-Type","Content-Length","Content-Range","Accept-Ranges","Last-Modified","ETag"]){const v=r.headers.get(n);if(v)h.set(n,v);}h.set("Cache-Control","no-store");
        return new Response(request.method==="HEAD"?null:r.body,{status:r.status,headers:h});
      }catch(e){return json({error:e.message||"No se pudo reproducir desde este servidor."},502);}
    }
    const adminRoute=reqUrl.pathname==="/"||reqUrl.pathname==="/sources"||/^\/sources\/[^/]+$/.test(reqUrl.pathname);
    if(adminRoute){
      const auth=request.headers.get("Authorization")||"";
      if(!auth.startsWith("Bearer "))return json({error:"Iniciá sesión con la cuenta propietaria para administrar las M3U."},401);
      try{
        const res=await fetch(env.SUPABASE_URL+"/auth/v1/user",{headers:{apikey:env.SUPABASE_PUBLISHABLE_KEY,Authorization:auth},signal:AbortSignal.timeout(12000)});
        if(!res.ok)return json({error:"La sesión venció. Volvé a iniciar sesión."},401);
        const user=await res.json();if(!user.id||user.is_anonymous||user.id!==env.OWNER_USER_ID)return json({error:"Solo la cuenta propietaria puede administrar las listas M3U."},403);
      }catch(e){if(e instanceof Error&&e.message.includes("Solo la cuenta"))return json({error:e.message},403);return json({error:"No se pudo comprobar la sesión."},502);}
      try{await key();}catch(e){return json({error:e.message},503);}
    }
    if((reqUrl.pathname==="/"||reqUrl.pathname==="/sources")&&request.method==="GET"){
      const c=await config();return json({sources:c.sources.map(s=>({id:s.id,label:s.label,url:s.url,updatedAt:s.updatedAt})),updatedAt:c.updatedAt,canEdit:true});
    }
    if(reqUrl.pathname==="/sources"&&request.method==="POST"){
      const input=await request.json().catch(()=>({})),label=String(input.label||"").trim().slice(0,80),raw=String(input.url||"").trim();
      if(!label)return json({error:"Escribí un nombre para identificar el servidor."},400);
      if(!raw||raw.length>4096)return json({error:"Pegá un enlace M3U válido."},400);
      let u,validation,pending=false;
      try{
        u=parseUrl(raw).href;
        validation=await validateM3U(u,{id:"preview",label});
      }catch(e){
        if(!e||!e.retryable)return json({error:e&&e.message||"No se pudo validar la lista."},400);
        pending=true;
        validation={usableCount:0,entryCount:0,streamLines:0,skippedCount:0,counts:{movie:0,series:0,live:0},retryable:true,error:safeDiagnostic(e.message)};
      }
      const c=await config(),s={id:crypto.randomUUID(),label,url:u,updatedAt:new Date().toISOString()};
      c.sources.push(s);await persist(c);
      return json({ok:true,pending,source:{id:s.id,label:s.label,updatedAt:s.updatedAt},total:c.sources.length,validation},pending?202:200);
    }
    const match=reqUrl.pathname.match(/^\/sources\/([^/]+)$/);
    if(match&&request.method==="PUT"){
      const c=await config(),s=c.sources.find(x=>x.id===decodeURIComponent(match[1]));if(!s)return json({error:"No se encontró esa lista."},404);
      const input=await request.json().catch(()=>({})),label=input.label===undefined?s.label:String(input.label||"").trim().slice(0,80);
      if(!label)return json({error:"El nombre del servidor no puede quedar vacío."},400);
      let validation=null,pending=false;
      if(input.url!==undefined){
        const nextUrl=parseUrl(String(input.url).trim()).href;
        try{
          validation=await validateM3U(nextUrl,{id:s.id,label});
          s.url=nextUrl;
        }catch(e){
          if(!e||!e.retryable)return json({error:e&&e.message||"No se pudo validar la lista."},400);
          s.url=nextUrl;pending=true;
          validation={usableCount:0,entryCount:0,streamLines:0,skippedCount:0,counts:{movie:0,series:0,live:0},retryable:true,error:safeDiagnostic(e.message)};
        }
      }
      s.label=label;s.updatedAt=new Date().toISOString();await persist(c);
      return json({ok:true,pending,source:{id:s.id,label:s.label,updatedAt:s.updatedAt},validation},pending?202:200);
    }
    if(match&&request.method==="DELETE"){
      const c=await config(),before=c.sources.length;c.sources=c.sources.filter(x=>x.id!==decodeURIComponent(match[1]));
      if(before===c.sources.length)return json({error:"No se encontró esa lista."},404);await persist(c);return json({ok:true,total:c.sources.length});
    }
    if(reqUrl.pathname==="/"&&request.method==="PUT"){
      const input=await request.json().catch(()=>({})),raw=String(input.url||"").trim();if(!raw)return json({error:"Pegá un enlace M3U válido."},400);
      try{
        const u=parseUrl(raw).href;
        const validation=await validateM3U(u,{id:"legacy",label:"Lista M3U principal"});
        const c=await config();
        const first={id:c.sources[0]?.id||crypto.randomUUID(),label:c.sources[0]?.label||"Lista M3U principal",url:u,updatedAt:new Date().toISOString()};
        c.sources=[first,...c.sources.slice(1)];await persist(c);
        return json({ok:true,total:c.sources.length,validation});
      }catch(e){return json({error:e.message||"No se pudo guardar la lista."},400);}
    }
    return json({error:"Ruta o método no encontrado."},404);
  }
};