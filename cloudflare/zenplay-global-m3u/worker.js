// Per-isolate hot cache: the single KV value remains the shared durable copy.
const zenplayM3UMemoryCache = new Map();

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
    const providerCookieKey=source=>{
      let host="";
      try{host=new URL(source&&source.url||"").host.toLowerCase();}catch{}
      return "zenplay-provider-cookie:v2:"+String(source&&source.id||"")+":"+host;
    };
    const normalizeSetCookie=raw=>String(raw||"").split(/,(?=\s*[^;,=\s]+=[^;,]+)/)
      .map(part=>part.split(";")[0].trim()).filter(part=>/^[^=\s]+=/.test(part)).join("; ");
    const rememberProviderCookie=async(source,raw)=>{
      const cookie=normalizeSetCookie(raw);
      if(!source||!cookie)return;
      try{
        const k=await key(),iv=crypto.getRandomValues(new Uint8Array(12));
        const enc=new Uint8Array(await crypto.subtle.encrypt(
          {name:"AES-GCM",iv,additionalData:new TextEncoder().encode("zenplay-provider-cookie-v1")},
          k,new TextEncoder().encode(cookie)
        ));
        const all=new Uint8Array(iv.length+enc.length);all.set(iv);all.set(enc,iv.length);
        await kv.put(providerCookieKey(source),b64url(all),{expirationTtl:1800});
      }catch{}
    };
    const readProviderCookie=async source=>{
      try{
        const token=await kv.get(providerCookieKey(source));
        if(!token)return "";
        const all=un64(token);
        const plain=await crypto.subtle.decrypt(
          {name:"AES-GCM",iv:all.slice(0,12),additionalData:new TextEncoder().encode("zenplay-provider-cookie-v1")},
          await key(),all.slice(12)
        );
        return new TextDecoder().decode(plain);
      }catch{return "";}
    };

    // El Cache API es local a cada POP; el KV ya vinculado a ZenPlay
    // conserva el cuerpo completo entre ubicaciones y evita pedir Range al origen.
    const M3U_BODY_CHUNK_SIZE=1024*1024;
    // El valor KV puede almacenar hasta 25 MiB y su lectura hasta 25 MB.
    // La M3U real de ZenPlay mide ~23,18 MB: guardar todo en una sola clave
    // evita la inconsistencia eventual entre manifiesto y 24 bloques distintos.
    const M3U_BODY_SINGLE_VALUE_MAX_BYTES=24000000;
    const M3U_BODY_CACHE_TTL=3600;
    const m3uBodyPrefix=source=>"zenplay-global-m3u:body:v1:"+String(source&&source.id||"")+":"+
      encodeURIComponent(String(source&&source.updatedAt||""));
    const m3uWholeBodyKey=source=>m3uBodyPrefix(source)+":whole:v2";
    const getM3UMemoryValue=key=>{
      const entry=zenplayM3UMemoryCache.get(key);
      if(!entry)return null;
      if(entry.expiresAt<=Date.now()){zenplayM3UMemoryCache.delete(key);return null;}
      return entry.value;
    };
    const setM3UMemoryValue=(key,value)=>{
      zenplayM3UMemoryCache.delete(key);
      zenplayM3UMemoryCache.set(key,{value,expiresAt:Date.now()+M3U_BODY_CACHE_TTL*1000});
      while(zenplayM3UMemoryCache.size>2){
        const oldest=zenplayM3UMemoryCache.keys().next().value;
        zenplayM3UMemoryCache.delete(oldest);
      }
    };
    const M3U_POP_CACHE_CHUNK_SIZE=1024*1024;
    const m3uPopCacheRoot=source=>"https://zenplay-global-m3u.nxmollpy.workers.dev/__m3u_pop_v7/"+
      encodeURIComponent(String(source&&source.id||""))+"/"+
      encodeURIComponent(String(source&&source.updatedAt||""));
    const m3uPopMetaKey=source=>new Request(m3uPopCacheRoot(source)+"/meta");
    const m3uPopChunkKey=(source,index)=>new Request(m3uPopCacheRoot(source)+"/chunk/"+String(index));
    const warmM3UPopCache=async(cache,source,bodyBytes,finalUrl,contentType)=>{
      if(!cache||!source||!source.id||!bodyBytes)return false;
      const bytes=bodyBytes instanceof Uint8Array?bodyBytes:new Uint8Array(bodyBytes);
      if(!bytes.byteLength||bytes.byteLength>33554432)return false;
      const chunkCount=Math.ceil(bytes.byteLength/M3U_POP_CACHE_CHUNK_SIZE);
      try{
        for(let index=0;index<chunkCount;index++){
          const start=index*M3U_POP_CACHE_CHUNK_SIZE;
          const part=bytes.subarray(start,Math.min(bytes.byteLength,start+M3U_POP_CACHE_CHUNK_SIZE));
          const headers=new Headers({
            "Content-Type":"application/octet-stream",
            "Content-Length":String(part.byteLength),
            "Cache-Control":"public, max-age=1800"
          });
          await cache.put(m3uPopChunkKey(source,index),new Response(part,{status:200,headers}));
        }
        const meta={
          version:1,size:bytes.byteLength,chunkSize:M3U_POP_CACHE_CHUNK_SIZE,chunkCount,
          finalUrl,contentType:contentType||"application/vnd.apple.mpegurl"
        };
        await cache.put(m3uPopMetaKey(source),new Response(JSON.stringify(meta),{
          status:200,headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=1800"}
        }));
        return true;
      }catch{return false;}
    };
    const readM3UFromPopCache=async(cache,source,raw,offset)=>{
      if(!cache||!source||!source.id)return null;
      const metaResponse=await cache.match(m3uPopMetaKey(source));
      if(!metaResponse)return null;
      let meta;
      try{meta=await metaResponse.json();}catch{return null;}
      if(!meta||meta.version!==1||!Number.isSafeInteger(Number(meta.size))||
         !Number.isSafeInteger(Number(meta.chunkSize))||!Number.isSafeInteger(Number(meta.chunkCount))||
         Number(meta.size)<=0||Number(meta.size)>33554432||Number(meta.chunkCount)<1||
         Number(meta.chunkSize)!==M3U_POP_CACHE_CHUNK_SIZE||offset<0||offset>Number(meta.size))return null;
      const size=Number(meta.size),chunkSize=Number(meta.chunkSize),count=Number(meta.chunkCount);
      const finalUrl=String(meta.finalUrl||raw);
      if(offset===size){
        return {
          response:new Response(null,{status:200,headers:{
            "Content-Type":String(meta.contentType||"application/vnd.apple.mpegurl"),
            "Content-Length":"0","X-ZenPlay-Final-URL":finalUrl,"X-ZenPlay-Body-Cache":"POP_HIT"
          }}),
          base:new URL(".",finalUrl).href,finalUrl,actualOffset:offset,skipBytes:0,
          cacheStatus:"POP_HIT",rangeFallback:false,fullSize:size
        };
      }
      const firstIndex=Math.floor(offset/chunkSize),within=offset-firstIndex*chunkSize;
      const firstResponse=await cache.match(m3uPopChunkKey(source,firstIndex));
      if(!firstResponse)return null;
      const firstBytes=new Uint8Array(await firstResponse.arrayBuffer());
      if(within>firstBytes.byteLength)return null;
      let firstPending=firstBytes.subarray(within),nextIndex=firstIndex+1;
      const stream=new ReadableStream({
        async pull(controller){
          try{
            if(firstPending){
              const part=firstPending;firstPending=null;
              if(part.byteLength)controller.enqueue(part);
              return;
            }
            if(nextIndex>=count){controller.close();return;}
            const response=await cache.match(m3uPopChunkKey(source,nextIndex));
            if(!response){
              // Cache API puede desalojar un bloque aislado. Reponer la copia
              // POP desde el valor KV completo en vez de cortar la página.
              const chunkStart=nextIndex*chunkSize;
              const shared=await readM3UBodyFromKV(source,raw,chunkStart);
              if(!shared||!shared.cacheBytes)throw Object.assign(new Error("Falta un bloque de la caché POP y no se pudo recuperar desde KV."),{status:503,retryable:true});
              const all=shared.cacheBytes instanceof Uint8Array?shared.cacheBytes:new Uint8Array(shared.cacheBytes);
              await warmM3UPopCache(cache,source,all,shared.finalUrl||finalUrl,meta.contentType);
              const start=nextIndex*chunkSize;
              const part=all.subarray(start,Math.min(all.byteLength,start+chunkSize));
              nextIndex++;controller.enqueue(part);return;
            }
            const part=new Uint8Array(await response.arrayBuffer());
            nextIndex++;controller.enqueue(part);
          }catch(error){controller.error(error);}
        }
      });
      const headers=new Headers({
        "Content-Type":String(meta.contentType||"application/vnd.apple.mpegurl"),
        "Content-Length":String(size-offset),
        "Cache-Control":"no-store",
        "X-ZenPlay-Final-URL":finalUrl,
        "X-ZenPlay-Body-Cache":"POP_HIT"
      });
      return {
        response:new Response(stream,{status:200,headers}),
        base:new URL(".",finalUrl).href,finalUrl,
        actualOffset:offset,skipBytes:0,cacheStatus:"POP_HIT",rangeFallback:false,fullSize:size
      };
    };
    const kvGetWithRetry=async(key,options)=>{
      let lastError=null;
      for(let attempt=0;attempt<4;attempt++){
        try{return await kv.get(key,options);}
        catch(error){
          lastError=error;
          if(attempt<3)await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)));
        }
      }
      throw Object.assign(new Error("La caché compartida no respondió después de varios reintentos."),{
        status:503,retryable:true,cause:lastError||undefined
      });
    };
    const kvGetChunkWithRetry=async(key)=>{
      let lastError=null;
      for(let attempt=0;attempt<4;attempt++){
        try{
          const value=await kvGetWithRetry(key,{type:"arrayBuffer",cacheTtl:30});
          if(value)return value;
          lastError=new Error("No se encontró un bloque de la caché M3U compartida.");
        }catch(error){lastError=error;}
        if(attempt<3)await new Promise(resolve=>setTimeout(resolve,100*(attempt+1)));
      }
      throw Object.assign(new Error("La caché compartida no respondió después de varios reintentos."),{
        status:503,retryable:true,cause:lastError||undefined
      });
    };
    const chunkArrayStream=chunks=>{
      let index=0;
      return new ReadableStream({
        pull(controller){
          if(index>=chunks.length){controller.close();return;}
          controller.enqueue(chunks[index++]);
        }
      });
    };
    const persistM3UBody=async(response,source,finalUrl)=>{
      if(!source||!source.id||!response.body)return {response,cacheStatus:"UNCACHED",fullSize:0};
      const prefix=m3uBodyPrefix(source),reader=response.body.getReader();
      const chunks=[];
      let buffer=new Uint8Array(M3U_BODY_CHUNK_SIZE),used=0,total=0;
      const saveChunk=chunk=>{chunks.push(chunk);};
      try{
        while(true){
          const part=await reader.read();
          if(part.done)break;
          const bytes=part.value||new Uint8Array(0);
          if(total+bytes.length>33554432){
            try{await reader.cancel();}catch{}
            throw Error("La lista supera 32 MB.");
          }
          total+=bytes.length;
          let pos=0;
          while(pos<bytes.length){
            const take=Math.min(M3U_BODY_CHUNK_SIZE-used,bytes.length-pos);
            buffer.set(bytes.subarray(pos,pos+take),used);
            used+=take;pos+=take;
            if(used===M3U_BODY_CHUNK_SIZE){
              saveChunk(buffer);
              buffer=new Uint8Array(M3U_BODY_CHUNK_SIZE);used=0;
            }
          }
        }
        if(used>0)saveChunk(buffer.slice(0,used));
      }catch(error){
        try{await reader.cancel();}catch{}
        throw error;
      }
      const contentType=response.headers.get("Content-Type")||"application/vnd.apple.mpegurl";
      const meta={version:2,size:total,finalUrl,contentType,updatedAt:String(source.updatedAt||"")};
      let cacheStatus="MEMORY_ONLY",cacheBytes=null;
      if(total<=M3U_BODY_SINGLE_VALUE_MAX_BYTES){
        try{
          const headerBytes=new TextEncoder().encode(JSON.stringify(meta));
          const headerSize=new Uint8Array(4);
          new DataView(headerSize.buffer).setUint32(0,headerBytes.length,false);
          const whole=new Uint8Array(4+headerBytes.length+total);
          whole.set(headerSize,0);whole.set(headerBytes,4);
          let position=4+headerBytes.length;
          for(const chunk of chunks){whole.set(chunk,position);position+=chunk.length;}
          // Un único valor hace atómica la publicación de cuerpo + metadatos.
          cacheBytes=whole.subarray(4+headerBytes.length);
          const wholeBuffer=whole.buffer.slice(whole.byteOffset,whole.byteOffset+whole.byteLength);
          await kv.put(m3uWholeBodyKey(source),wholeBuffer,{expirationTtl:M3U_BODY_CACHE_TTL});
          setM3UMemoryValue(m3uWholeBodyKey(source),wholeBuffer);
          cacheStatus="KV_WHOLE_STORED";
        }catch{cacheStatus="MEMORY_ONLY";}
      }else{
        // Respaldo para listas por encima del tamaño de lectura de un único KV value.
        let writeOk=true,chunkIndex=0;
        for(const chunk of chunks){
          if(!writeOk)break;
          try{await kv.put(prefix+":chunk:"+chunkIndex,chunk,{expirationTtl:M3U_BODY_CACHE_TTL});}
          catch{writeOk=false;}
          chunkIndex++;
        }
        if(writeOk){
          try{
            const chunkMeta={version:1,size:total,chunkSize:M3U_BODY_CHUNK_SIZE,chunkCount:chunks.length,
              finalUrl,contentType,updatedAt:String(source.updatedAt||"")};
            await kv.put(prefix+":meta",JSON.stringify(chunkMeta),{expirationTtl:M3U_BODY_CACHE_TTL});
            cacheStatus="KV_CHUNKED_STORED";
          }catch{cacheStatus="MEMORY_ONLY";}
        }
      }
      const headers=new Headers(response.headers);
      headers.delete("Content-Range");
      headers.set("Content-Length",String(total));
      headers.set("X-ZenPlay-Final-URL",finalUrl);
      headers.set("X-ZenPlay-Body-Cache",cacheStatus);
      headers.set("Cache-Control","no-store");
      return {response:new Response(chunkArrayStream(chunks),{status:200,headers}),cacheStatus,fullSize:total,cacheBytes};
    };
    const readM3UBodyFromKV=async(source,raw,offset)=>{
      if(!source||!source.id)return null;
      const prefix=m3uBodyPrefix(source);
      // Primero leer el valor único. Si está, todo el contenido y sus metadatos
      // aparecen juntos en cualquier POP: no hay carrera de replicación por chunks.
      const wholeKey=m3uWholeBodyKey(source);
      let whole=getM3UMemoryValue(wholeKey),wholeCacheStatus=whole?"MEMORY_HIT":"KV_WHOLE_HIT";
      if(!whole){
        whole=await kvGetWithRetry(wholeKey,{type:"arrayBuffer",cacheTtl:30});
        if(whole)setM3UMemoryValue(wholeKey,whole);
      }
      if(whole){
        const all=new Uint8Array(whole);
        if(all.byteLength<5)throw Object.assign(new Error("La copia M3U compartida está incompleta; reintentá la lectura."),{status:503,retryable:true});
        const headerLength=new DataView(all.buffer,all.byteOffset,all.byteLength).getUint32(0,false);
        if(headerLength<2||headerLength>4096||4+headerLength>all.byteLength)throw Object.assign(new Error("Los metadatos de la copia M3U no son válidos."),{status:503,retryable:true});
        let wholeMeta;
        try{wholeMeta=JSON.parse(new TextDecoder().decode(all.subarray(4,4+headerLength)));}catch{
          throw Object.assign(new Error("Los metadatos de la copia M3U no se pudieron leer."),{status:503,retryable:true});
        }
        const body=all.subarray(4+headerLength),size=Number(wholeMeta&&wholeMeta.size);
        if(!wholeMeta||wholeMeta.version!==2||!Number.isSafeInteger(size)||size<=0||
           size>33554432||size!==body.byteLength||offset<0||offset>size){
          throw Object.assign(new Error("La copia M3U compartida no coincide con su tamaño publicado."),{status:503,retryable:true});
        }
        const finalUrl=String(wholeMeta.finalUrl||raw);
        // Start at the requested byte position. This avoids scanning millions
        // of bytes from the beginning on every subsequent catalog page.
        const pageBody=body.subarray(offset);
        const headers=new Headers({
          "Content-Type":String(wholeMeta.contentType||"application/vnd.apple.mpegurl"),
          "Content-Length":String(pageBody.byteLength),
          "Cache-Control":"no-store",
          "X-ZenPlay-Final-URL":finalUrl,
          "X-ZenPlay-Body-Cache":wholeCacheStatus
        });
        return {
          response:new Response(pageBody,{status:200,headers}),
          base:new URL(".",finalUrl).href,
          finalUrl,actualOffset:offset,skipBytes:0,
          cacheStatus:wholeCacheStatus,rangeFallback:false,fullSize:size,cacheBytes:body
        };
      }
      // Compatibilidad con las copias chunked de versiones anteriores y listas >24 MB.
      let meta;
      try{meta=await kvGetWithRetry(prefix+":meta",{type:"json",cacheTtl:30});}
      catch(error){throw error;}
      if(meta===null)return null;
      if(!meta||meta.version!==1||!Number.isSafeInteger(Number(meta.size))||
         !Number.isSafeInteger(Number(meta.chunkCount))||Number(meta.size)<=0||
         Number(meta.size)>33554432||Number(meta.chunkCount)<1){
        throw Object.assign(new Error("La copia M3U compartida está incompleta; reintentá la lectura."),{status:503,retryable:true});
      }
      const size=Number(meta.size),chunkSize=Number(meta.chunkSize)||M3U_BODY_CHUNK_SIZE;
      if(offset<0||offset>size)return null;
      const chunkIndex=Math.min(Math.floor(offset/chunkSize),Number(meta.chunkCount)-1);
      const actualOffset=chunkIndex*chunkSize,skipBytes=offset-actualOffset;
      let first=await kvGetChunkWithRetry(prefix+":chunk:"+chunkIndex);
      let nextIndex=chunkIndex+1,firstPending=new Uint8Array(first);
      const stream=new ReadableStream({
        async pull(controller){
          try{
            if(firstPending){
              const chunk=firstPending;firstPending=null;controller.enqueue(chunk);return;
            }
            if(nextIndex>=Number(meta.chunkCount)){controller.close();return;}
            const rawChunk=await kvGetChunkWithRetry(prefix+":chunk:"+nextIndex);
            nextIndex++;controller.enqueue(new Uint8Array(rawChunk));
          }catch(error){controller.error(error);}
        }
      });
      const headers=new Headers({
        "Content-Type":String(meta.contentType||"application/vnd.apple.mpegurl"),
        "Content-Length":String(size-actualOffset),
        "Cache-Control":"no-store",
        "X-ZenPlay-Final-URL":String(meta.finalUrl||raw),
        "X-ZenPlay-Body-Cache":"KV_HIT"
      });
      return {
        response:new Response(stream,{status:200,headers}),
        base:new URL(".",String(meta.finalUrl||raw)).href,
        finalUrl:String(meta.finalUrl||raw),
        actualOffset,skipBytes,cacheStatus:"KV_HIT",rangeFallback:false,fullSize:size
      };
    };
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
      if(Number.isFinite(seconds)&&value.trim()!=="")return Math.max(0,Math.min(30000,seconds*1000));
      const date=Date.parse(value);
      return Number.isFinite(date)?Math.max(0,Math.min(30000,date-Date.now())):null;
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
    const fetchM3UResponse=async (url,extraHeaders={},source=null,options={})=>{
      let lastNetworkError=null;
      for(let attempt=1;attempt<=3;attempt++){
        let response;
        try{
          const requestHeaders={
            "User-Agent":"ZenPlay/1.0",
            "Accept":"audio/x-mpegurl,application/vnd.apple.mpegurl,application/x-mpegurl,text/plain,*/*",
            ...extraHeaders
          };
          let sourceHost="",sourceOrigin="";
          try{const originUrl=new URL(source.url);sourceHost=originUrl.host;sourceOrigin=originUrl.origin;}catch{}
          let targetHost="";
          try{targetHost=new URL(url.href).host;}catch{}
          // Las cookies guardadas pertenecen al host original. Nunca enviarlas
          // a un CDN o redirección externa.
          if(source&&sourceHost&&targetHost===sourceHost){
            const cookie=await readProviderCookie(source);
            if(cookie)requestHeaders.Cookie=cookie;
          }
          if(sourceOrigin){
            requestHeaders.Referer=sourceOrigin+"/";
            requestHeaders.Origin=sourceOrigin;
          }
          const init={redirect:"manual",signal:AbortSignal.timeout(45000),headers:requestHeaders};
          // Las continuaciones de una M3U deben reutilizar la misma respuesta
          // completa en la caché distribuida de Cloudflare. caches.default es
          // local a un centro de datos y no garantiza un HIT entre distintos POP.
          if(options&&options.cachePlaylist){
            init.cf={
              cacheEverything:true,
              cacheTtlByStatus:{"200-299":1800,"301-302":60,"303-399":0,"400-599":0}
            };
          }
          response=await fetch(url,init);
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
        if(response.ok||[301,302,303,307,308].includes(response.status)){
          let sourceHost="",responseHost="";
          try{sourceHost=new URL(source.url).host;responseHost=new URL(url.href).host;}catch{}
          if(source&&sourceHost&&responseHost===sourceHost)await rememberProviderCookie(source,response.headers.get("Set-Cookie"));
          return response;
        }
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
    const getM3U=async(raw,source=null)=>{
      let cache=null,cacheKey=null;
      try{
        if(typeof caches!=="undefined"&&source&&source.id){
          cache=caches.default;
          cacheKey=new Request("https://zenplay-global-m3u.nxmollpy.workers.dev/__m3u_cache_v5/"+
            encodeURIComponent(source.id)+"/"+encodeURIComponent(source.updatedAt||""));
          const cached=await cache.match(cacheKey);
          if(cached){
            const finalUrl=cached.headers.get("X-ZenPlay-Final-URL")||raw;
            return {response:cached,base:new URL(".",finalUrl).href,finalUrl,actualOffset:0,skipBytes:0};
          }
        }
      }catch{cache=null;cacheKey=null;}
      let u=parseUrl(raw);
      for(let hop=0;hop<8;hop++){
        const r=await fetchM3UResponse(u,{},source);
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
    const classify=(group,target,meta={})=>{
      const normalize=value=>String(value||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
      const g=normalize(group).replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();
      const title=normalize(meta.title||"");
      let parsed=null,path="",queryType="";
      try{
        parsed=new URL(target);
        path=decodeURIComponent(parsed.pathname).toLowerCase();
        for(const key of ["tvg-type","type","media_type","media-type","content_type","content-type","stream_type","stream-type","kind"]){
          const value=parsed.searchParams.get(key);
          if(value){queryType=normalize(value);break;}
        }
      }catch{path=normalize(target);}
      const typeHint=normalize([
        meta.type,meta.mediaType,meta["media-type"],meta["tvg-type"],
        meta.contentType,meta.category,meta.streamType
      ].filter(Boolean).join(" "));
      // Los segmentos de Xtream son la señal más fiable: no confundir un canal
      // con un grupo llamado "Movies" ni una película con extensión .ts.
      if(/(?:^|\/)(?:series?|episode|episodes|tvshows?|shows?)(?:\/|\.php$)/.test(path))return "series";
      if(/(?:^|\/)(?:movie|movies|vod|film|films)(?:\/|\.php$)/.test(path))return "movie";
      if(/(?:^|\/)(?:live|channel|channels|linear|radio|tv)(?:\/|[._-]|$)/.test(path))return "live";
      // Algunos proveedores incluyen el tipo explícito en EXTINF o en la query.
      const explicit=typeHint+" "+queryType;
      if(/\b(movie|movies|film|films|vod|pelicula|peliculas|video on demand)\b/.test(explicit))return "movie";
      if(/\b(series|serie|show|shows|episode|episodio|anime|dorama)\b/.test(explicit))return "series";
      if(/\b(live|tv|television|channel|channels|canal|canales|radio|linear)\b/.test(explicit))return "live";
      // Detectar episodios aunque la categoría del proveedor sea genérica.
      if(/\bS\s*\d{1,2}\s*[-_. ]?\s*E\s*\d{1,3}\b|\b\d{1,2}\s*x\s*\d{1,3}\b|\b(?:temporada|season|capitulo|capítulo|episodio|episode)\s*\d{1,2}\b/.test(title))return "series";
      if(/\b(series|serie|anime|episodios?|temporadas?|tv shows?|dorama)\b/.test(g))return "series";
      if(/\b(vod|movies?|films?|peliculas?|cine|cinema|video on demand)\b/.test(g))return "movie";
      if(/\b(live|tv en vivo|en vivo|canales?|channels?|television|radio|deportes|sports|noticias|news)\b/.test(g))return "live";
      const ext=(path.match(/\.([a-z0-9]{2,5})$/i)||[])[1]||"";
      if(/^(mp4|mkv|avi|m4v|mov|webm|flv|wmv|mpeg|mpg|3gp|ogv|vob|m2ts)$/i.test(ext))return "movie";
      if(/^(m3u8?|ts|aac|mpd|m4s)$/i.test(ext))return "live";
      // tvg-id suele identificar canales EPG; si no hay EPG ni señales lineales,
      // conservar el elemento en VOD en lugar de ocultarlo entre los canales.
      if(meta.tvgId)return "live";
      return "movie";
    };
    const xtreamCredentials=raw=>{
      try{
        const u=new URL(String(raw||""));
        const username=u.searchParams.get("username")||u.searchParams.get("user")||"";
        const password=u.searchParams.get("password")||u.searchParams.get("pass")||"";
        if(!username||!password)return null;
        return {username,password,base:u};
      }catch{return null;}
    };
    const normalizePlayerApiUrl=(raw,playlistUrl)=>{
      const value=String(raw||"").trim();
      if(!value)return "";
      const api=parseUrl(value);
      const playlist=parseUrl(playlistUrl);
      if(api.origin!==playlist.origin)throw Error("La Player API debe pertenecer al mismo servidor que la lista M3U.");
      if(!xtreamCredentials(api.href)&&!xtreamCredentials(playlist.href)){
        throw Error("La Player API necesita usuario y contraseña en el enlace o en la M3U.");
      }
      return api.href;
    };
    const xtreamPlaybackTarget=(raw)=>{
      const u=parseUrl(raw,true);
      let basic="";
      if(u.username||u.password){
        let user="",pass="";
        try{user=decodeURIComponent(u.username);pass=decodeURIComponent(u.password);}catch{user=u.username;pass=u.password;}
        basic="Basic "+btoa(unescape(encodeURIComponent(user+":"+pass)));
        u.username="";u.password="";
      }
      return {url:u.href,basic};
    };
    const xtreamApiUrl=(source,action,extra={})=>{
      const explicitApi=String(source&&source.playerApiUrl||"").trim();
      const credentials=(explicitApi&&xtreamCredentials(explicitApi))||xtreamCredentials(source&&source.url);
      if(!credentials)throw Error("La fuente no contiene credenciales Xtream para consultar películas y series.");
      const u=new URL(explicitApi||credentials.base.href);
      if(!explicitApi){
        if(/\/get\.php$/i.test(u.pathname))u.pathname=u.pathname.replace(/get\.php$/i,"player_api.php");
        else u.pathname=u.pathname.replace(/[^/]+$/,"player_api.php");
      }else if(/\/get\.php$/i.test(u.pathname)){
        u.pathname=u.pathname.replace(/get\.php$/i,"player_api.php");
      }
      const playlistOrigin=new URL(source.url).origin;
      if(u.origin!==playlistOrigin)throw Error("La Player API debe pertenecer al mismo servidor que la lista M3U.");
      u.searchParams.set("username",credentials.username);
      u.searchParams.set("password",credentials.password);
      u.searchParams.delete("type");u.searchParams.delete("output");
      if(action)u.searchParams.set("action",action);else u.searchParams.delete("action");
      for(const [key,value] of Object.entries(extra))u.searchParams.set(key,String(value));
      return {url:u,credentials};
    };
    const xtreamJson=async(source,action,extra={})=>{
      const {url,credentials}=xtreamApiUrl(source,action,extra);
      const cacheKey=new Request("https://zenplay-global-m3u.nxmollpy.workers.dev/__xtream_cache_v2/"+
        encodeURIComponent(source.id)+"/"+encodeURIComponent(source.updatedAt||"")+"/"+encodeURIComponent(action)+
        "/"+encodeURIComponent(JSON.stringify(extra)));
      try{
        if(typeof caches!=="undefined"){
          const cached=await caches.default.match(cacheKey);
          if(cached)return await cached.json();
        }
      }catch{}
      const requestHeaders={"Accept":"application/json","User-Agent":"VLC/3.0.21 LibVLC/3.0.21",
        "Referer":credentials.base.origin+"/","Origin":credentials.base.origin};
      const providerCookie=await readProviderCookie(source);
      if(providerCookie)requestHeaders.Cookie=providerCookie;
      const response=await fetch(url.href,{headers:requestHeaders,signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error("El catálogo Xtream respondió HTTP "+response.status+".");
      await rememberProviderCookie(source,response.headers.get("Set-Cookie"));
      const clone=response.clone();
      let data;
      try{data=await response.json();}catch{throw Error("El proveedor no devolvió un catálogo Xtream JSON válido.");}
      if(data&&typeof data==="object"&&!Array.isArray(data)&&data.user_info&&data.user_info.auth===0){
        throw Error("El proveedor rechazó las credenciales Xtream de esta M3U.");
      }
      if(data&&data.error)throw Error(String(data.error).slice(0,180));
      try{
        if(typeof caches!=="undefined")await caches.default.put(cacheKey,new Response(clone.body,{status:200,headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=900"}}));
      }catch{}
      return data;
    };
    const xtreamList=value=>{
      if(Array.isArray(value))return value;
      if(!value||typeof value!=="object")return null;
      for(const key of ["data","items","streams","results","list","movies","series","channels","vod"]){
        if(Array.isArray(value[key]))return value[key];
      }
      if(value.data&&typeof value.data==="object"){
        for(const key of ["items","streams","results","list","movies","series","channels","vod"]){
          if(Array.isArray(value.data[key]))return value.data[key];
        }
      }
      return null;
    };
    const xtreamSourceInfo=source=>{
      const explicitApi=String(source&&source.playerApiUrl||"").trim();
      const raw=explicitApi||String(source&&source.url||"");
      const credentials=xtreamCredentials(raw)||xtreamCredentials(source&&source.url);
      try{
        const u=new URL(raw);
        const endpoint=/\/(?:get|player_api)\.php$/i.test(u.pathname)||/\.m3u8?$/i.test(u.pathname);
        return {available:Boolean(credentials),endpoint};
      }catch{return {available:false,endpoint:false};}
    };

    const imageUrl=raw=>{try{const u=parseUrl(raw);for(const p of ["username","password","token","auth","apikey","api_key","key"])u.searchParams.delete(p);return u.href.slice(0,1600);}catch{return "";}};
    const sourceEntries=(body,source,base,options={})=>{
      let pending=null,groupFallback="",totalEntries=0,streamLines=0,skipped=0,validCount=0;
      const out=[],invalidExamples=[],counts={movie:0,series:0,live:0};
      let sourceOrigin="";try{sourceOrigin=new URL(source.url).origin;}catch{}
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
            referrer:pipeHeaders.referrer||meta.referrer||(sourceOrigin?sourceOrigin+"/":"")
          };
          const title=String(meta.title||"Contenido").replace(/[\r\n]/g," ").trim().slice(0,200)||"Contenido";
          const group=String(meta.group||"Sin categoría").slice(0,120);
          const type=classify(group,u.href,meta);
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
            type:attrs["tvg-type"]||attrs["stream-type"]||attrs["media-type"]||attrs["content-type"]||attrs.type||"",category:attrs.category||attrs["content-category"]||"",mediaType:attrs["media-type"]||"",contentType:attrs["content-type"]||"",streamType:attrs["stream-type"]||"",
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

    // Lee la M3U por líneas y conserva un cursor en bytes. Si el proveedor no
    // admite Range, se descarta el prefijo sin analizarlo; solo se parsea el bloque solicitado.
    const fetchM3UStream=async(raw,offset=0,source=null)=>{
      let cache=null;
      try{
        if(typeof caches!=="undefined"&&source&&source.id){
          cache=caches.default;
          const local=await readM3UFromPopCache(cache,source,raw,offset);
          if(local)return local;
        }
      }catch{cache=null;}

      let sharedReadError=null;
      try{
        const shared=await readM3UBodyFromKV(source,raw,offset);
        if(shared){
          if(cache&&shared.cacheBytes){
            await warmM3UPopCache(cache,source,shared.cacheBytes,shared.finalUrl,shared.response.headers.get("Content-Type"));
          }
          return shared;
        }
      }catch(error){sharedReadError=error;}

      // Si KV no responde en un POP frío, reconstruir desde el origen con un GET
      // completo y sin Range. Luego publicar el valor KV y los bloques POP.
      let u=parseUrl(raw);
      for(let hop=0;hop<8;hop++){
        const r=await fetchM3UResponse(u,{},source);
        if([301,302,303,307,308].includes(r.status)){
          const loc=r.headers.get("Location");
          if(!loc)throw Error("El proveedor respondió una redirección incompleta.");
          u=parseUrl(new URL(loc,u).href);
          continue;
        }
        if(!r.ok)throw m3UHttpError(r.status,1,retryAfterMs(r));
        const length=Number(r.headers.get("Content-Length")||0);
        if(length>33554432)throw Error("La lista supera 32 MB.");
        const stored=await persistM3UBody(r,source,u.href);
        if(cache&&stored.cacheBytes){
          await warmM3UPopCache(cache,source,stored.cacheBytes,u.href,stored.response.headers.get("Content-Type"));
        }
        return {
          response:stored.response,base:new URL(".",u).href,finalUrl:u.href,
          actualOffset:0,skipBytes:offset,cacheStatus:stored.cacheStatus||"MEMORY_ONLY",
          rangeFallback:offset>0,fullSize:stored.fullSize
        };
      }
      if(sharedReadError)throw sharedReadError;
      throw Error("El proveedor realizó más de 8 redirecciones al entregar la M3U.");
    };
    const makeM3ULineReader=async(response,skipBytes,actualOffset)=>{
      if(!response.body)throw Error("El proveedor no entregó un cuerpo M3U legible.");
      const reader=response.body.getReader();
      let chunk=null,pos=0,absolute=actualOffset,ended=false,encoding="";
      while(skipBytes>0){
        const part=await reader.read();
        if(part.done){ended=true;break;}
        const bytes=part.value||new Uint8Array(0);
        if(skipBytes>=bytes.length){skipBytes-=bytes.length;absolute+=bytes.length;continue;}
        chunk=bytes;pos=skipBytes;absolute+=skipBytes;skipBytes=0;
      }
      const ensureChunk=async()=>{
        while(!chunk||pos>=chunk.length){
          if(ended)return false;
          const part=await reader.read();
          if(part.done){ended=true;chunk=null;pos=0;return false;}
          chunk=part.value||new Uint8Array(0);pos=0;
          if(!chunk.length)continue;
        }
        if(!encoding&&chunk.length-pos>=2){
          const a=chunk[pos],b=chunk[pos+1];
          if(absolute===0&&a===0xff&&b===0xfe){encoding="utf-16le";pos+=2;absolute+=2;}
          else if(absolute===0&&a===0xfe&&b===0xff){encoding="utf-16be";pos+=2;absolute+=2;}
          else if(b===0&&a!==0)encoding="utf-16le";
          else if(a===0&&b!==0)encoding="utf-16be";
          else encoding="utf-8";
          if(absolute===0&&encoding==="utf-8"&&chunk.length-pos>=3&&chunk[pos]===0xef&&chunk[pos+1]===0xbb&&chunk[pos+2]===0xbf){pos+=3;absolute+=3;}
        }
        return true;
      };
      const next=async()=>{
        if(!(await ensureChunk()))return null;
        const startOffset=absolute,parts=[];
        let total=0,sawNewline=false;
        while(true){
          if(!(await ensureChunk()))break;
          let newline=-1;
          if(encoding==="utf-16le"||encoding==="utf-16be"){
            for(let i=pos;i+1<chunk.length;i+=2){
              if((encoding==="utf-16le"&&chunk[i]===10&&chunk[i+1]===0)||(encoding==="utf-16be"&&chunk[i]===0&&chunk[i+1]===10)){newline=i;break;}
            }
          }else newline=chunk.indexOf(10,pos);
          const end=newline>=0?newline:chunk.length;
          if(end>pos){
            const part=chunk.subarray(pos,end);parts.push(part);total+=part.length;
          }
          absolute+=end-pos;pos=end;
          if(newline>=0){
            const width=encoding==="utf-16le"||encoding==="utf-16be"?2:1;
            pos+=width;absolute+=width;sawNewline=true;break;
          }
          chunk=null;pos=0;
          if(total>131072)throw Error("La lista contiene una línea M3U demasiado larga.");
        }
        if(total>131072)throw Error("La lista contiene una línea M3U demasiado larga.");
        if(!total&&!sawNewline&&ended)return null;
        const bytes=new Uint8Array(total);let cursor=0;
        for(const part of parts){bytes.set(part,cursor);cursor+=part.length;}
        let line="";
        try{line=new TextDecoder(encoding||"utf-8").decode(bytes);}
        catch{line=new TextDecoder("windows-1252").decode(bytes);}
        if(line.includes("\ufffd"))line=new TextDecoder("windows-1252").decode(bytes);
        if(line.endsWith("\r"))line=line.slice(0,-1);
        return {line,startOffset,endOffset:absolute};
      };
      return {next,cancel:async()=>{try{await reader.cancel();}catch{}}};
    };
    const readM3UPage=async(raw,source,offset=0,options={})=>{
      const limit=Math.max(1,Math.min(1000,Number(options.limit)||250));
      const baseIndex=Math.max(0,Number(options.baseIndex)||0);
      const maxLines=Math.max(limit,Math.min(10000,Number(options.maxLines)||5000));
      const fetched=await fetchM3UStream(raw,offset,source);
      const lines=await makeM3ULineReader(fetched.response,fetched.skipBytes,fetched.actualOffset);
      let pending=null,pendingOffset=null,groupFallback="",groupOffset=null;
      let validIndex=baseIndex,scannedLines=0,totalEntries=0,streamLines=0,skipped=0;
      let lastOffset=offset,done=false;
      const items=[],invalidExamples=[],counts={movie:0,series:0,live:0};
      let sourceOrigin="";try{sourceOrigin=new URL(source.url).origin;}catch{}
      const cleanHeader=value=>String(value||"").replace(/[\r\n\0]/g,"").trim().slice(0,1000);
      const addHeader=(target,name,value)=>{
        const key=String(name||"").toLowerCase();
        if(key==="http-user-agent"||key==="user-agent")target.userAgent=cleanHeader(value);
        if(key==="http-referrer"||key==="http-referer"||key==="referer"||key==="referrer")target.referrer=cleanHeader(value);
      };
      const readAttrs=line=>{
        const attrs={},pattern=/([A-Za-z0-9_-]+)=("(?:[^"]*)"|'(?:[^']*)'|[^\s,]+)/g;
        for(const match of line.matchAll(pattern)){
          const raw=match[2]||"";
          attrs[match[1].toLowerCase()]=raw.length>=2&&((raw[0]==='"'&&raw.at(-1)==='"')||(raw[0]==="'"&&raw.at(-1)==="'"))?raw.slice(1,-1):raw;
        }
        return attrs;
      };
      try{
        while(items.length<limit&&scannedLines<maxLines){
          const record=await lines.next();
          if(!record){done=true;break;}
          scannedLines++;
          lastOffset=record.endOffset;
          const line=record.line.trim();
          if(!line)continue;
          if(/^#EXTINF:/i.test(line)){
            const comma=line.indexOf(","),meta=comma<0?line:line.slice(0,comma),attrs=readAttrs(meta);
            totalEntries++;
            pendingOffset=record.startOffset;
            pending={
              title:(comma>=0?line.slice(comma+1).trim():"")||attrs["tvg-name"]||attrs["tvg-id"]||"Contenido",
              type:attrs["tvg-type"]||attrs["stream-type"]||attrs["media-type"]||attrs["content-type"]||attrs.type||"",category:attrs.category||attrs["content-category"]||"",mediaType:attrs["media-type"]||"",contentType:attrs["content-type"]||"",streamType:attrs["stream-type"]||"",
              group:attrs["group-title"]||groupFallback||"Sin categoría",
              tvgId:attrs["tvg-id"]||"",logo:attrs["tvg-logo"]||"",
              userAgent:cleanHeader(attrs["http-user-agent"]||""),
              referrer:cleanHeader(attrs["http-referrer"]||attrs["http-referer"]||"")
            };
            groupFallback="";groupOffset=null;
            continue;
          }
          if(/^#EXTGRP:/i.test(line)){
            groupFallback=line.slice(8).trim().slice(0,120);
            if(groupOffset===null)groupOffset=record.startOffset;
            if(pending&&(!pending.group||pending.group==="Sin categoría"))pending.group=groupFallback;
            continue;
          }
          const option=line.match(/^#EXTVLCOPT:(http-user-agent|http-referrer|http-referer)=(.*)$/i);
          if(option){
            if(!pending){pending={title:"Contenido",group:groupFallback||"Sin categoría",tvgId:"",logo:"",userAgent:"",referrer:""};pendingOffset=groupOffset===null?record.startOffset:groupOffset;}
            addHeader(pending,option[1],option[2]);
            continue;
          }
          if(line.startsWith("#"))continue;
          streamLines++;
          try{
            let target=line,pipeHeaders={};
            const pipe=line.indexOf("|");
            if(pipe>=0){
              target=line.slice(0,pipe).trim();
              const options=new URLSearchParams(line.slice(pipe+1).replace(/^\?/,""));
              for(const [name,value] of options.entries())addHeader(pipeHeaders,name,value);
            }
            const u=parseUrl(new URL(target,fetched.base).href,true);
            let basic="";
            if(u.username||u.password){
              let user="",pass="";
              try{user=decodeURIComponent(u.username);pass=decodeURIComponent(u.password);}catch{user=u.username;pass=u.password;}
              basic="Basic "+btoa(unescape(encodeURIComponent(user+":"+pass)));
              u.username="";u.password="";
            }
            const meta=pending||{title:"Canal "+(validIndex+1),group:groupFallback||"Sin categoría",tvgId:"",logo:"",userAgent:"",referrer:""};
            const headers={userAgent:pipeHeaders.userAgent||meta.userAgent||"",referrer:pipeHeaders.referrer||meta.referrer||(sourceOrigin?sourceOrigin+"/":"")};
            const title=String(meta.title||"Contenido").replace(/[\r\n]/g," ").trim().slice(0,200)||"Contenido";
            const group=String(meta.group||"Sin categoría").slice(0,120);
            const type=classify(group,u.href,meta),index=validIndex++;
            counts[type]=(counts[type]||0)+1;
            items.push({
              id:source.id+":"+index,index,sourceId:source.id,sourceLabel:source.label,
              title,group,tvgId:String(meta.tvgId||"").slice(0,160),
              logo:imageUrl(meta.logo||""),type,url:u.href,basic,headers,
              sourceOffset:pendingOffset===null?(groupOffset===null?record.startOffset:groupOffset):pendingOffset
            });
          }catch(error){
            skipped++;
            if(invalidExamples.length<3)invalidExamples.push(String(error&&error.message||"Enlace no válido").slice(0,160));
          }
          pending=null;pendingOffset=null;
        }
        let nextOffset=lastOffset;
        if(items.length>=limit&&!done){
          const lookahead=await lines.next();
          if(!lookahead)done=true;
          else nextOffset=lookahead.startOffset;
        }
        return {
          items,nextOffset,done,nextIndex:validIndex,scannedLines,totalEntries,streamLines,
          skipped,invalidExamples,counts,validCount:items.length,
          cacheStatus:fetched.cacheStatus||"UNKNOWN",
          rangeFallback:Boolean(fetched.rangeFallback),
          totalBytes:Number(fetched.fullSize||0),
          finalHost:(()=>{try{return new URL(fetched.finalUrl).host;}catch{return "";}})()
        };
      }finally{
        if(!done)await lines.cancel();
      }
    };

    const validateM3U=async(url,source)=>{
      const parsed=await readM3UPage(url,source,0,{limit:100,maxLines:3000});
      if(!parsed.validCount){
        const reason=parsed.streamLines
          ?"La M3U tiene "+parsed.streamLines+" enlaces, pero ninguno pudo procesarse. "+(parsed.invalidExamples[0]||"Revisá el formato de la lista.")
          :"La M3U respondió correctamente, pero no contiene enlaces de reproducción reconocibles en el bloque inicial.";
        throw Error(reason);
      }
      return {
        entryCount:Math.max(parsed.totalEntries,parsed.streamLines),
        extinfCount:parsed.totalEntries,streamLines:parsed.streamLines,
        usableCount:parsed.validCount,skippedCount:parsed.skipped,counts:parsed.counts,
        truncated:!parsed.done,
        warning:parsed.skipped?parsed.skipped+" enlace(s) no válidos se omitieron.":(parsed.done?"":"Se comprobó el bloque inicial; el catálogo continuará cargándose por páginas."),
        finalHost:parsed.finalHost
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
    const sourceProxyUrl=(token,index,origin,entry,offset)=>origin+"/stream?token="+encodeURIComponent(token)+"&i="+index+"&h="+streamFingerprint(entry)+(Number.isSafeInteger(offset)?"&o="+offset:"");
    const buildCatalog=async(c,origin)=>{
      const k=await key(),exp=Date.now()+ttl,items=[],errors=[],sourceStats=[];
      // Procesar una fuente a la vez reduce el pico de memoria cuando una lista M3U es grande.
      for(const source of c.sources){
        const started=Date.now();
        try{
          const m=await getM3U(source.url,source);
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
    const buildCatalogResponse=async(c,origin)=>{
      const k=await key(),exp=Date.now()+ttl;
      let itemsJson="",totalCount=0;
      const counts={movie:0,series:0,live:0},errors=[],sourceStats=[];
      // Serializar cada registro al procesarlo evita conservar 84.000 objetos
      // completos en memoria y después recorrerlos otra vez con JSON.stringify.
      for(const source of c.sources){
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
              itemsJson+=(totalCount?",":"")+JSON.stringify(item);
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
      const payload="{\"updatedAt\":"+JSON.stringify(c.updatedAt)+
        ",\"fetchedAt\":"+JSON.stringify(new Date().toISOString())+
        ",\"sources\":"+JSON.stringify(c.sources.map(s=>({id:s.id,label:s.label,updatedAt:s.updatedAt})))+
        ",\"items\":["+itemsJson+"]"+
        ",\"totalCount\":"+totalCount+
        ",\"counts\":"+JSON.stringify(counts)+
        ",\"sourceStats\":"+JSON.stringify(sourceStats)+
        ",\"errors\":"+JSON.stringify(errors)+"}";
      return new Response(payload,{headers:{...cors,"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store"}});
    };

    const requestStream=async(target,incoming,basic,streamHeaders={},cookieHost="",source=null)=>{
      let current=parseUrl(target,true),auth=basic;
      const explicitUserAgent=String(streamHeaders.userAgent||"").trim();
      // Smarters Pro 3.1.5.1 configura IJK con user_agent=IPTVSmartersPlayer.
      // Respetar primero cualquier #EXTVLCOPT de la lista y usar exactamente
      // ese User-Agent como predeterminado cuando la entrada no especifica uno.
      // Esto afecta solo la petición del stream; la descarga de la lista mantiene
      // su propio cliente HTTP y no hereda opciones de reproducción.
      const userAgents=Array.from(new Set([
        ...(explicitUserAgent?[explicitUserAgent]:[]),
        "IPTVSmartersPlayer",
        "ZenPlay/1.0",
        "VLC/3.0.21 LibVLC/3.0.21",
        "TiviMate/5.1.6",
        "okhttp/4.12.0",
        "IPTVSmartersPro",
        "ExoPlayerLib/2.18.7",
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
      ]));
      const isIpHost=host=>{
        const value=String(host||"").replace(/^\[|\]$/g,"");
        return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)||value.includes(":");
      };
      let lastDomainBase=isIpHost(current.hostname)?null:new URL(current.href);
      let triedCloudflareIpHostnameFallback=false;
      let requestStreamFallbackQueue=[];
      let originalAuthOrigin="",sourceOrigin="";
      try{originalAuthOrigin=new URL(target).origin;}catch{}
      try{sourceOrigin=new URL(source&&source.url).origin;}catch{}
      for(let n=0;n<8;n++){
        let r=null;
        for(let agentIndex=0;agentIndex<userAgents.length;agentIndex++){
          const headers=new Headers({"User-Agent":userAgents[agentIndex]});
          if(streamHeaders.cookie&&(!cookieHost||current.hostname===cookieHost))headers.set("Cookie",String(streamHeaders.cookie));
          if(streamHeaders.referrer){
            headers.set("Referer",streamHeaders.referrer);
            try{headers.set("Origin",new URL(streamHeaders.referrer).origin);}catch{}
          }else if(sourceOrigin){
            headers.set("Referer",sourceOrigin+"/");
            headers.set("Origin",sourceOrigin);
          }
          const range=incoming.headers.get("Range");if(range)headers.set("Range",range);
          const accept=incoming.headers.get("Accept");
          headers.set("Accept",accept&&!/text\/html/i.test(accept)?accept:"*/*");
          if(auth)headers.set("Authorization",auth);
          r=await fetch(current,{method:incoming.method==="HEAD"?"HEAD":"GET",headers,redirect:"manual",signal:AbortSignal.timeout(60000)});
          if(r.status===403&&isIpHost(current.hostname)&&lastDomainBase){
            let cloudflare1003=false;
            try{cloudflare1003=/error code:\s*1003\b/i.test(await r.clone().text());}catch{}
            if(cloudflare1003)break;
          }
          // Some IPTV gateways deliberately answer 404 for a blocked player
          // User-Agent. Retry only a small, bounded set of alternate clients
          // with the provider's own Referer before returning the 404 to ZenPlay.
          const retryBlocked403=r.status===403&&agentIndex<userAgents.length-1;
          const retryMasked404=r.status===404&&agentIndex<Math.min(2,userAgents.length-1);
          if(retryBlocked403||retryMasked404){
            try{await r.body?.cancel();}catch{}
            continue;
          }
          break;
        }
        if([301,302,303,307,308].includes(r.status)){
          const loc=r.headers.get("Location");if(!loc)throw Error("Redirección de video incompleta.");
          const next=parseUrl(new URL(loc,current).href,true);
          // Guardar el último hostname válido que emitió la redirección.
          // Si el destino es una IP de Cloudflare, se puede repetir la misma
          // ruta con ese hostname para conservar Host y TLS SNI.
          if(!isIpHost(current.hostname))lastDomainBase=new URL(current.href);
          if(next.origin!==current.origin)auth="";
          current=next;
          continue;
        }
        if(r.status===403&&isIpHost(current.hostname)&&lastDomainBase){
          let errorBody="";
          try{errorBody=await r.clone().text();}catch{}
          if(/error code:\s*1003\b/i.test(errorBody)){
            if(!triedCloudflareIpHostnameFallback){
              triedCloudflareIpHostnameFallback=true;
              const fallbackUrls=[];
              // Preferir los puertos que el propio player_api anuncia para
              // esta cuenta. Esto evita usar el redirect IP y no inventa
              // dominios ni puertos externos.
              if(source&&xtreamCredentials(source.url)){
                try{
                  const providerInfo=await xtreamJson(source,"");
                  const info=providerInfo&&providerInfo.server_info||{};
                  const rawHost=String(info.url||info.server_url||info.domain||"").trim();
                  let officialHost="";
                  try{
                    const parsed=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(rawHost)?rawHost:"http://"+rawHost);
                    officialHost=parsed.hostname.toLowerCase();
                  }catch{}
                  if(!officialHost||isIpHost(officialHost))officialHost=lastDomainBase.hostname;
                  const addOfficialPort=(protocol,value)=>{
                    const port=Number(value||0);
                    if(!officialHost||isIpHost(officialHost)||!Number.isInteger(port)||port<1||port>65535)return;
                    const candidate=new URL(current.href);
                    candidate.protocol=protocol+":";
                    candidate.hostname=officialHost;
                    candidate.port=String(port);
                    const parsed=parseUrl(candidate.href,true);
                    if(!fallbackUrls.includes(parsed.href))fallbackUrls.push(parsed.href);
                  };
                  addOfficialPort("https",info.https_port);
                  addOfficialPort("http",info.port);
                }catch{}
              }
              if(!fallbackUrls.length&&lastDomainBase.hostname&&!isIpHost(lastDomainBase.hostname)){
                const fallback=new URL(current.href);
                fallback.protocol=lastDomainBase.protocol;
                fallback.hostname=lastDomainBase.hostname;
                fallback.port=lastDomainBase.port;
                const parsed=parseUrl(fallback.href,true);
                if(!fallbackUrls.includes(parsed.href))fallbackUrls.push(parsed.href);
              }
              requestStreamFallbackQueue=fallbackUrls;
            }
            if(requestStreamFallbackQueue&&requestStreamFallbackQueue.length){
              const nextFallback=requestStreamFallbackQueue.shift();
              const fallback=new URL(nextFallback);
              // Reponer Basic únicamente si el origen coincide exactamente.
              if(basic&&fallback.origin===originalAuthOrigin)auth=basic;
              else auth="";
              current=parseUrl(nextFallback,true);
              continue;
            }
          }
        }
        // Si el HTTPS anunciado falla por certificado inválido (526), probar
        // el puerto HTTP que el propio servidor Xtream también publica.
        if(triedCloudflareIpHostnameFallback&&requestStreamFallbackQueue.length&&
           [401,403,421,429,500,502,503,504,525,526].includes(r.status)){
          current=parseUrl(requestStreamFallbackQueue.shift(),true);
          auth="";
          continue;
        }
        return {r,url:current.href,usedCloudflareIpHostnameFallback:triedCloudflareIpHostnameFallback};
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
      const c=await config();
      const sources=await Promise.all(c.sources.map(async source=>({
        id:source.id,label:source.label,updatedAt:source.updatedAt,
        xtream:xtreamSourceInfo(source),
        providerCookiePresent:Boolean(await readProviderCookie(source))
      })));
      return json({
        updatedAt:c.updatedAt,fetchedAt:new Date().toISOString(),
        sources,totalCount:0,counts:{movie:0,series:0,live:0},sourceStats:[],items:[],errors:[],paginated:true
      });
    }
    if(reqUrl.pathname==="/catalog/xtream/page"&&request.method==="GET"){
      try{
        const c=await config(),sourceId=String(reqUrl.searchParams.get("sourceId")||"");
        const source=c.sources.find(item=>item.id===sourceId);
        if(!source)return json({error:"No se encontró el servidor M3U solicitado."},404);
        const kind=String(reqUrl.searchParams.get("kind")||"movie");
        if(!["movie","series","live"].includes(kind))return json({error:"Tipo de catálogo Xtream no válido."},400);
        const offset=Number(reqUrl.searchParams.get("offset")||"0");
        const limit=Math.max(1,Math.min(300,Number(reqUrl.searchParams.get("limit")||"150")));
        if(!Number.isSafeInteger(offset)||offset<0||offset>1000000)return json({error:"La posición del catálogo Xtream no es válida."},400);
        const action=kind==="movie"?"get_vod_streams":kind==="series"?"get_series":"get_live_streams";
        const data=xtreamList(await xtreamJson(source,action));
        if(!data)return json({error:"El proveedor no devolvió una lista de "+(kind==="movie"?"películas":"series")+" válida."},502);
        const credentials=xtreamCredentials(source.playerApiUrl)||xtreamCredentials(source.url),k=await key(),exp=Date.now()+ttl;
        const categoryAction=kind==="movie"?"get_vod_categories":kind==="series"?"get_series_categories":"get_live_categories";
        let categoryMap=new Map();
        try{
          const categories=xtreamList(await xtreamJson(source,categoryAction));
          if(Array.isArray(categories))categoryMap=new Map(categories.map(category=>[
            String(category.category_id||category.id||""),String(category.category_name||category.name||"")
          ]));
        }catch{}
        const selected=data.slice(offset,offset+limit),items=[];
        for(const entry of selected){
          const id=String(kind==="series"?(entry.series_id||entry.id||""):(entry.stream_id||entry.id||""));
          const title=String(entry.name||entry.title||"").trim();
          if(!id||!title)continue;
          const group=String(entry.category_name||entry.category||categoryMap.get(String(entry.category_id||""))|| (kind==="movie"?"Películas":"Series")).slice(0,120);
          const logo=imageUrl(entry.stream_icon||entry.cover||entry.cover_big||entry.movie_image||"");
          let streamUrl="";
          if(kind!=="series"){
            const fallbackExtension=kind==="movie"?"mp4":"ts";
            const ext=String(entry.container_extension||fallbackExtension).replace(/[^a-z0-9]/gi,"")||fallbackExtension;
            const prefix=kind==="movie"?"movie":"live";
            const fallbackTarget=new URL("/"+prefix+"/"+encodeURIComponent(credentials.username)+"/"+encodeURIComponent(credentials.password)+"/"+encodeURIComponent(id)+"."+ext,credentials.base.origin).href;
            const target=xtreamPlaybackTarget(entry.direct_source||fallbackTarget);
            streamUrl=await proxyUrl(k,source,target.url,exp,reqUrl.origin,target.basic,{referrer:credentials.base.origin+"/"});
          }
          items.push({
            id:source.id+":xtream:"+kind+":"+id,sourceId:source.id,sourceLabel:source.label,
            title,group,tvgId:String(entry.epg_channel_id||entry.tvg_id||""),logo,type:kind,streamUrl,
            directSourceAvailable:Boolean(entry.direct_source),synopsis:String(entry.plot||entry.description||""),
            year:String(entry.releaseDate||entry.releasedate||entry.year||""),rating:String(entry.rating||""),
            providerType:kind==="series"?"global-xtream-series":kind==="live"?"global-xtream-live":"global-xtream-movie",
            seriesId:kind==="series"?id:""
          });
        }
        return json({items,kind,offset,nextOffset:offset+selected.length,totalCount:data.length,done:offset+selected.length>=data.length});
      }catch(e){return json({error:safeDiagnostic(e&&e.message||"No se pudo leer el catálogo Xtream.")},Number(e&&e.status)||502);}
    }
    if(reqUrl.pathname==="/catalog/xtream/status"&&request.method==="GET"){
      try{
        const c=await config(),sourceId=String(reqUrl.searchParams.get("sourceId")||"");
        const source=c.sources.find(item=>item.id===sourceId);
        if(!source)return json({error:"No se encontró el servidor M3U solicitado."},404);
        const data=await xtreamJson(source,"");
        const user=data&&data.user_info||{},server=data&&data.server_info||{};
        const expiration=Number(user.exp_date||0);
        let serverHost="",serverProtocol="";
        const rawServerUrl=String(server.url||server.server_url||server.domain||"").trim();
        try{
          const parsed=new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(rawServerUrl)?rawServerUrl:"https://"+rawServerUrl);
          serverHost=parsed.hostname.toLowerCase();
          serverProtocol=String(server.server_protocol||parsed.protocol.replace(":","")).toLowerCase();
        }catch{}
        const safePort=value=>{
          const port=Number(value||0);
          return Number.isInteger(port)&&port>0&&port<=65535?port:null;
        };
        return json({
          authenticated:Number(user.auth)===1,
          status:String(user.status||""),
          expiration:expiration>0?new Date(expiration*1000).toISOString():null,
          activeConnections:Number(user.active_cons||0),
          maxConnections:Number(user.max_connections||0),
          serverTime:String(server.time_now||""),
          serverHost,
          serverProtocol,
          serverPort:safePort(server.port),
          httpsPort:safePort(server.https_port),
          rtmpPort:safePort(server.rtmp_port)
        });
      }catch(e){return json({error:safeDiagnostic(e&&e.message||"No se pudo consultar el estado Xtream.")},502);}
    }
    if(reqUrl.pathname==="/catalog/xtream/detail"&&request.method==="GET"){
      try{
        const c=await config(),sourceId=String(reqUrl.searchParams.get("sourceId")||"");
        const source=c.sources.find(item=>item.id===sourceId);
        if(!source)return json({error:"No se encontró el servidor M3U solicitado."},404);
        const seriesId=String(reqUrl.searchParams.get("seriesId")||"");
        if(!/^\d{1,20}$/.test(seriesId))return json({error:"El identificador de la serie no es válido."},400);
        const data=await xtreamJson(source,"get_series_info",{series_id:seriesId});
        const credentials=xtreamCredentials(source.playerApiUrl)||xtreamCredentials(source.url),k=await key(),exp=Date.now()+ttl;
        const episodes={};
        for(const [season,list] of Object.entries(data&&data.episodes||{})){
          if(!Array.isArray(list))continue;
          episodes[season]=[];
          for(const episode of list){
            const id=String(episode.id||"");
            if(!id)continue;
            const ext=String(episode.container_extension||"mp4").replace(/[^a-z0-9]/gi,"")||"mp4";
            const fallbackTarget=new URL("/series/"+encodeURIComponent(credentials.username)+"/"+encodeURIComponent(credentials.password)+"/"+encodeURIComponent(id)+"."+ext,credentials.base.origin).href;
            const target=xtreamPlaybackTarget(episode.direct_source||fallbackTarget);
            episodes[season].push({
              id,title:String(episode.title||episode.name||("Episodio "+(episode.episode_num||""))),
              episode_num:Number(episode.episode_num||0),container_extension:ext,
              info:episode.info||{},directSourceAvailable:Boolean(episode.direct_source),streamUrl:await proxyUrl(k,source,target.url,exp,reqUrl.origin,target.basic,{referrer:credentials.base.origin+"/"})
            });
          }
        }
        return json({info:data&&data.info||{},episodes});
      }catch(e){return json({error:safeDiagnostic(e&&e.message||"No se pudieron cargar los episodios Xtream.")},Number(e&&e.status)||502);}
    }
    if(reqUrl.pathname==="/catalog/page"&&request.method==="GET"){
      try{
        const c=await config();
        const sourceId=String(reqUrl.searchParams.get("sourceId")||"");
        const source=c.sources.find(item=>item.id===sourceId);
        if(!source)return json({error:"No se encontró el servidor M3U solicitado."},404);
        const offsetRaw=reqUrl.searchParams.get("offset")||"0";
        const indexRaw=reqUrl.searchParams.get("index")||"0";
        const limitRaw=reqUrl.searchParams.get("limit")||"250";
        const offset=Number(offsetRaw),index=Number(indexRaw),limit=Number(limitRaw);
        if(!Number.isSafeInteger(offset)||offset<0||offset>33554432||
           !Number.isSafeInteger(index)||index<0||index>1000000||
           !Number.isSafeInteger(limit)||limit<1||limit>1000){
          return json({error:"El cursor del catálogo no es válido."},400);
        }
        const parsed=await readM3UPage(source.url,source,offset,{limit,baseIndex:index,maxLines:5000});
        const k=await key(),exp=Date.now()+ttl;
        // Store the resolved media URL and its per-item auth/headers in an encrypted
        // short-lived token. Playback must not re-download get.php when the user
        // presses Play: some providers invalidate that endpoint between requests.
        const items=await Promise.all(parsed.items.map(async item=>({
          id:item.id,sourceId:item.sourceId,sourceLabel:item.sourceLabel,title:item.title,group:item.group,
          tvgId:item.tvgId,logo:item.logo,type:item.type,
          streamUrl:await proxyUrl(k,source,item.url,exp,reqUrl.origin,item.basic,item.headers)
        })));
        return json({
          source:{id:source.id,label:source.label,updatedAt:source.updatedAt},
          items,nextOffset:parsed.nextOffset,nextIndex:parsed.nextIndex,done:parsed.done,
          scannedLines:parsed.scannedLines,totalEntries:parsed.totalEntries,streamLines:parsed.streamLines,
          skipped:parsed.skipped,invalidExamples:parsed.invalidExamples,counts:parsed.counts,
          usableCount:parsed.validCount,cacheStatus:parsed.cacheStatus,
          rangeFallback:parsed.rangeFallback,totalBytes:parsed.totalBytes,finalHost:parsed.finalHost
        });
      }catch(e){
        const status=Number(e&&e.status)||502;
        return json({error:safeDiagnostic(e&&e.message),retryable:Boolean(e&&e.retryable),attempts:Number(e&&e.attempts||0)},status);
      }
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
          const offsetRaw=reqUrl.searchParams.get("o");
          let selected=null;
          if(offsetRaw!==null){
            const offset=Number(offsetRaw);
            if(!Number.isSafeInteger(offset)||offset<0||offset>33554432)return json({error:"La posición del enlace no es válida."},400);
            const parsed=await readM3UPage(source.url,source,offset,{limit:1,baseIndex:index,maxLines:1000});
            selected=parsed.items[0]||null;
          }else{
            const fetched=await getM3U(source.url,source);
            selected=sourceEntries(fetched.body,source,fetched.base,{onlyIndex:index}).items[0]||null;
          }
          const expectedFingerprint=reqUrl.searchParams.get("h");
          if(!selected||!expectedFingerprint||streamFingerprint(selected)!==expectedFingerprint)return json({error:"La lista del proveedor cambió desde que se cargó el catálogo. Actualizá el catálogo."},409);
          target=selected.url;basic=selected.basic;headers=selected.headers;
        }
        const providerCookie=await readProviderCookie(source);
        let cookieHost="";
        try{cookieHost=new URL(source.url).hostname;}catch{}
        let targetHost="";
        try{targetHost=new URL(target).hostname;}catch{}
        if(providerCookie&&!headers.cookie&&cookieHost&&targetHost===cookieHost)headers=Object.assign({},headers,{cookie:providerCookie});
        const {r,url:finalUrl}=await requestStream(target,request,basic,headers,cookieHost,source);
        if(!r.ok&&r.status!==206){
          let upstreamError="";
          try{
            const clone=r.clone();
            const reader=clone.body&&clone.body.getReader();
            if(reader){
              const first=await reader.read();
              const raw=first.value?new TextDecoder().decode(first.value.slice(0,2048)):"";
              upstreamError=safeDiagnostic(raw.replace(/<[^>]*>/g," ").replace(/\s+/g," "));
              await reader.cancel().catch(()=>{});
            }
          }catch{}
          const upstreamHeaders={};
          for(const name of ["Server","WWW-Authenticate","Retry-After","Content-Type","CF-Ray"]){
            const value=r.headers.get(name);
            if(value)upstreamHeaders[name.toLowerCase()]=value.slice(0,120);
          }
          const hostOnly=value=>{
            try{return new URL(String(value||"")).hostname.toLowerCase().slice(0,180);}catch{return "";}
          };
          const sourceHost=hostOnly(source.url),targetHost=hostOnly(target),finalHost=hostOnly(finalUrl);
          const safeRoute=value=>{
            try{
              const url=new URL(String(value||"")),parts=url.pathname.split("/").filter(Boolean);
              if(!parts.length)return "/";
              const first=String(parts[0]).toLowerCase();
              const extension=(url.pathname.match(/\.([a-z0-9]{2,5})$/i)||[])[1]||"";
              const route=["get.php","player_api.php"].includes(first)?"/"+first:
                ["movie","series","live","stream","vod","hls"].includes(first)?"/"+first+"/[segmentos ocultos]":
                "/"+first+(parts.length>1?"/[segmentos ocultos]":"");
              return route+(extension?" · ."+extension.toLowerCase():"");
            }catch{return "[ruta no disponible]";}
          };
          const safeTransport=value=>{
            try{const u=new URL(String(value||""));return {scheme:u.protocol.replace(":",""),port:u.port||((u.protocol==="https:")?"443":"80")};}
            catch{return {scheme:"",port:""};}
          };
          const isIpHost=host=>{
            const value=String(host||"").replace(/^\[|\]$/g,"");
            return /^(?:\d{1,3}\.){3}\d{1,3}$/.test(value)||value.includes(":");
          };
          upstreamHeaders["source-host"]=sourceHost;
          upstreamHeaders["target-host"]=targetHost;
          upstreamHeaders["final-host"]=finalHost;
          upstreamHeaders["target-route"]=safeRoute(target);
          upstreamHeaders["final-route"]=safeRoute(finalUrl);
          const targetTransport=safeTransport(target),finalTransport=safeTransport(finalUrl);
          upstreamHeaders["target-scheme"]=targetTransport.scheme;
          upstreamHeaders["target-port"]=targetTransport.port;
          upstreamHeaders["final-scheme"]=finalTransport.scheme;
          upstreamHeaders["final-port"]=finalTransport.port;
          upstreamHeaders["auth-present"]=String(Boolean(basic||headers.cookie||headers.authorization));
          upstreamHeaders["stream-header-names"]=Object.keys(headers||{}).map(x=>String(x).toLowerCase()).filter(x=>["useragent","referrer","cookie","authorization","origin"].includes(x)).join(",");
          upstreamHeaders["target-is-ip"]=String(isIpHost(targetHost));
          upstreamHeaders["final-is-ip"]=String(isIpHost(finalHost));
          const cloudflareIpRedirect=r.status===403&&/error code:\s*1003\b/i.test(upstreamError)&&isIpHost(finalHost);
          return json({
            error:cloudflareIpRedirect
              ?"El proveedor redirigió la señal a una IP y su protección la rechazó (Cloudflare 1003). El proveedor debe corregir la redirección y entregar un hostname de reproducción válido."
              :"El proveedor respondió HTTP "+r.status+".",
            requiresProviderFix:Boolean(cloudflareIpRedirect),
            upstreamError:upstreamError||null,
            upstreamHeaders
          },r.status);
        }
        const ct=r.headers.get("Content-Type")||"";
        if(request.method!=="HEAD"&&(/mpegurl/i.test(ct)||/\.m3u8?$/i.test(new URL(finalUrl).pathname))){
          const bytes=new Uint8Array(await r.arrayBuffer());
          const prefix=new TextDecoder().decode(bytes.slice(0,64)).replace(/^\uFEFF/,"");
          if(/^\s*#EXTM3U/i.test(prefix)){
            if(bytes.byteLength>4194304)return json({error:"La lista HLS supera 4 MB."},502);
            const body=new TextDecoder().decode(bytes);
            return new Response(await rewriteHls(body,finalUrl,source,k,p.exp,reqUrl.origin,headers),{status:r.status,headers:{...cors,"Content-Type":"application/vnd.apple.mpegurl; charset=utf-8","Cache-Control":"no-store"}});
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
      const c=await config();return json({sources:c.sources.map(s=>({id:s.id,label:s.label,url:s.url,playerApiUrl:s.playerApiUrl||"",updatedAt:s.updatedAt})),updatedAt:c.updatedAt,canEdit:true});
    }
    if(reqUrl.pathname==="/sources"&&request.method==="POST"){
      const input=await request.json().catch(()=>({})),label=String(input.label||"").trim().slice(0,80),raw=String(input.url||"").trim();
      if(!label)return json({error:"Escribí un nombre para identificar el servidor."},400);
      if(!raw||raw.length>4096)return json({error:"Pegá un enlace M3U válido."},400);
      let u,playerApiUrl="";
      try{
        u=parseUrl(raw).href;
        playerApiUrl=normalizePlayerApiUrl(input.playerApiUrl,u);
      }catch(e){return json({error:e&&e.message||"El enlace M3U o Player API no es válido."},400);}
      const c=await config(),s={id:crypto.randomUUID(),label,url:u,...(playerApiUrl?{playerApiUrl}:{}),updatedAt:new Date().toISOString()};
      let validation,pending=false;
      try{
        // Validar con el ID y la URL definitivos: cookie y caché deben quedar
        // asociadas al mismo servidor que se usará en la paginación.
        validation=await validateM3U(u,s);
      }catch(e){
        if(!e||!e.retryable)return json({error:e&&e.message||"No se pudo validar la lista."},400);
        pending=true;
        validation={usableCount:0,entryCount:0,streamLines:0,skippedCount:0,counts:{movie:0,series:0,live:0},retryable:true,error:safeDiagnostic(e.message)};
      }
      c.sources.push(s);await persist(c);
      return json({ok:true,pending,source:{id:s.id,label:s.label,updatedAt:s.updatedAt},total:c.sources.length,validation},pending?202:200);
    }
    const match=reqUrl.pathname.match(/^\/sources\/([^/]+)$/);
    if(match&&request.method==="PUT"){
      const c=await config(),s=c.sources.find(x=>x.id===decodeURIComponent(match[1]));if(!s)return json({error:"No se encontró esa lista."},404);
      const input=await request.json().catch(()=>({})),label=input.label===undefined?s.label:String(input.label||"").trim().slice(0,80);
      if(!label)return json({error:"El nombre del servidor no puede quedar vacío."},400);
      let validation=null,pending=false,nextUrl=s.url;
      if(input.url!==undefined){
        try{nextUrl=parseUrl(String(input.url).trim()).href;}catch(e){return json({error:e&&e.message||"El enlace M3U no es válido."},400);}
        const nextUpdatedAt=new Date().toISOString();
        const validationSource={...s,label,url:nextUrl,updatedAt:nextUpdatedAt};
        try{
          validation=await validateM3U(nextUrl,validationSource);
        }catch(e){
          if(!e||!e.retryable)return json({error:e&&e.message||"No se pudo validar la lista."},400);
          pending=true;
          validation={usableCount:0,entryCount:0,streamLines:0,skippedCount:0,counts:{movie:0,series:0,live:0},retryable:true,error:safeDiagnostic(e.message)};
        }
        s.url=nextUrl;
        s.updatedAt=nextUpdatedAt;
      }
      if(input.playerApiUrl!==undefined){
        let nextPlayerApiUrl="";
        try{nextPlayerApiUrl=normalizePlayerApiUrl(input.playerApiUrl,nextUrl);}catch(e){return json({error:e&&e.message||"El enlace Player API no es válido."},400);}
        if(nextPlayerApiUrl!==String(s.playerApiUrl||"")){
          s.playerApiUrl=nextPlayerApiUrl;
          if(input.url===undefined)s.updatedAt=new Date().toISOString();
        }
      }else if(s.playerApiUrl){
        try{normalizePlayerApiUrl(s.playerApiUrl,nextUrl);}catch(e){
          return json({error:"La Player API guardada ya no corresponde al servidor M3U. Actualizá también el enlace Player API o dejalo vacío para detectarlo automáticamente."},400);
        }
      }
      if(!s.playerApiUrl)delete s.playerApiUrl;
      s.label=label;await persist(c);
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