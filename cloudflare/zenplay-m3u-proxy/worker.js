export default {
  async fetch(request) {
    const cors = {"Access-Control-Allow-Origin":"*","Access-Control-Allow-Methods":"GET, OPTIONS","Access-Control-Allow-Headers":"Content-Type","Access-Control-Max-Age":"86400"};
    if (request.method === "OPTIONS") return new Response(null,{headers:cors});
    if (request.method !== "GET") return new Response("Method not allowed",{status:405,headers:cors});
    const incoming=new URL(request.url); if(incoming.pathname!=="/m3u") return new Response("Not found",{status:404,headers:cors});
    const raw=incoming.searchParams.get("url"); if(!raw||raw.length>4096) return new Response("URL inválida",{status:400,headers:cors});
    let target; try{target=new URL(raw)}catch{return new Response("URL inválida",{status:400,headers:cors})}
    if(!["http:","https:"].includes(target.protocol)||target.username||target.password) return new Response("Destino no permitido",{status:400,headers:cors});
    const host=target.hostname.toLowerCase();
    if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||/^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(host)||host==="0.0.0.0"||host==="::1") return new Response("Destino no permitido",{status:403,headers:cors});
    try{
      const upstream=await fetch(target.toString(),{headers:{"Accept":"audio/x-mpegurl, application/vnd.apple.mpegurl, text/plain, */*"},redirect:"follow",signal:AbortSignal.timeout(20000)});
      if(!upstream.ok)return new Response("El proveedor respondió HTTP "+upstream.status,{status:upstream.status,headers:cors});
      const length=Number(upstream.headers.get("content-length")||0); if(length>33554432)return new Response("La lista supera 32 MB",{status:413,headers:cors});
      const body=await upstream.text(); if(body.length>33554432)return new Response("La lista supera 32 MB",{status:413,headers:cors});
      if(!/^\uFEFF?\s*#EXTM3U/i.test(body))return new Response("El proveedor no devolvió una lista M3U válida",{status:422,headers:cors});
      return new Response(body,{headers:{...cors,"Content-Type":"application/vnd.apple.mpegurl; charset=utf-8","Cache-Control":"no-store"}});
    }catch(error){return new Response(error?.name==="TimeoutError"?"Tiempo de espera agotado al conectar con el proveedor":"No se pudo conectar con el proveedor",{status:502,headers:cors})}
  }
};