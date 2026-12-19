export default {
  async fetch(request, env, ctx) {
    const cors = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
      "Access-Control-Allow-Headers": "Authorization, Content-Type, apikey",
      "Access-Control-Max-Age": "86400"
    };
    const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), {
      status,
      headers: { ...cors, ...extra, "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }
    });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const url = new URL(request.url);
    if (url.pathname === "/health" && request.method === "GET") return json({ ok: true, service: "zenplay-global-m3u" });
    if (!["/","/playlist"].includes(url.pathname)) return json({ error: "Ruta no encontrada." }, 404);
    if (!["GET","PUT"].includes(request.method)) return json({ error: "Método no permitido." }, 405);
    const storage = env.GLOBAL_CONFIG;
    if (!storage) return json({ error: "El almacenamiento de la lista global no está configurado." }, 503);
    const key = "zenplay-global-m3u:v1";

    const isBlockedHost = (hostname) => {
      const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
      if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host === "::1" || host === "0.0.0.0") return true;
      if (host.includes(":")) return host === "::" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80:");
      const parts = host.split(".");
      if (parts.length !== 4 || parts.some(part => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return false;
      const [a,b] = parts.map(Number);
      return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
    };
    const readM3U = async (rawUrl) => {
      let current;
      try { current = new URL(String(rawUrl || "")); } catch { throw new Error("El enlace M3U no es válido."); }
      const originalOrigin = current.origin;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (!["http:","https:"].includes(current.protocol) || current.username || current.password || current.hash || isBlockedHost(current.hostname)) {
          throw new Error("El servidor M3U no está permitido.");
        }
        const upstream = await fetch(current.toString(), {
          method: "GET",
          headers: { "Accept": "audio/x-mpegurl, application/vnd.apple.mpegurl, application/x-mpegURL, text/plain, */*" },
          redirect: "manual",
          signal: AbortSignal.timeout(25000)
        });
        if ([301,302,303,307,308].includes(upstream.status)) {
          const location = upstream.headers.get("Location");
          if (!location) throw new Error("El proveedor devolvió una redirección incompleta.");
          const next = new URL(location, current);
          if (next.origin !== originalOrigin) throw new Error("El proveedor redirigió a otro servidor; se bloqueó por seguridad.");
          current = next;
          continue;
        }
        if (!upstream.ok) throw new Error("El proveedor respondió HTTP " + upstream.status + ".");
        const length = Number(upstream.headers.get("Content-Length") || 0);
        if (length > 32 * 1024 * 1024) throw new Error("La lista M3U supera el límite de 32 MB.");
        const bytes = await upstream.arrayBuffer();
        if (bytes.byteLength > 32 * 1024 * 1024) throw new Error("La lista M3U supera el límite de 32 MB.");
        const body = new TextDecoder("utf-8").decode(bytes).replace(/^\uFEFF/, "");
        if (!/^\s*#EXTM3U/i.test(body)) throw new Error("El proveedor no devolvió una lista M3U válida (#EXTM3U).");
        return { body, baseUrl: new URL(".", current).href };
      }
      throw new Error("El proveedor realizó demasiadas redirecciones.");
    };


    // Lectura pública para que cualquier dispositivo que abre ZenPlay reciba el mismo catálogo.
    // El enlace M3U de administración sigue siendo privado y solo el propietario puede leerlo o cambiarlo.
    if (url.pathname === "/playlist" && request.method === "GET") {
      const config = await storage.get(key, "json");
      if (!config || typeof config.url !== "string") return json({ error: "Todavía no hay una lista M3U global configurada." }, 404);
      const cacheUrl = new URL("/__zenplay_cache/playlist", request.url);
      cacheUrl.searchParams.set("version", String(config.updatedAt || "current"));
      const cacheKey = new Request(cacheUrl.toString());
      const cached = await caches.default.match(cacheKey);
      if (cached) return new Response(cached.body, { status: cached.status, headers: cached.headers });
      let result;
      try { result = await readM3U(config.url); }
      catch (error) { return json({ error: error instanceof Error ? error.message : "No se pudo descargar la lista M3U." }, 502); }
      const headers = new Headers(cors);
      headers.set("Content-Type", "application/vnd.apple.mpegurl; charset=utf-8");
      headers.set("Cache-Control", "public, max-age=45");
      headers.set("Access-Control-Expose-Headers", "X-M3U-Base-URL");
      headers.set("X-M3U-Base-URL", result.baseUrl);
      const response = new Response(result.body, { status: 200, headers });
      ctx.waitUntil(caches.default.put(cacheKey, response.clone()));
      return response;
    }


    const authorization = request.headers.get("Authorization") || "";
    if (!authorization.startsWith("Bearer ")) return json({ error: "Iniciá sesión con una cuenta registrada de MediaChafa para administrar la M3U." }, 401);
    let user;
    try {
      const authResponse = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
        headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: authorization },
        signal: AbortSignal.timeout(12000)
      });
      if (!authResponse.ok) return json({ error: "La sesión de MediaChafa venció. Volvé a iniciar sesión." }, 401);
      user = await authResponse.json();
    } catch {
      return json({ error: "No se pudo comprobar la sesión de MediaChafa." }, 502);
    }
    if (!user?.id || user.is_anonymous) return json({ error: "Usá una cuenta registrada de MediaChafa." }, 403);
    const owner = user.id === env.OWNER_USER_ID;

    if (url.pathname === "/" && request.method === "GET") {
      if (!owner) return json({ error: "Solo la cuenta propietaria puede consultar o modificar el enlace M3U." }, 403);
      const config = await storage.get(key, "json");
      return json({ url: typeof config?.url === "string" ? config.url : "", updatedAt: config?.updatedAt || null, canEdit: true });
    }

    if (url.pathname === "/" && request.method === "PUT") {
      if (!owner) return json({ error: "Solo la cuenta propietaria puede cambiar la lista M3U global." }, 403);
      const input = await request.json().catch(() => ({}));
      const source = typeof input.url === "string" ? input.url.trim() : "";
      if (!source || source.length > 4096) return json({ error: "Pegá un enlace M3U válido (máximo 4096 caracteres)." }, 400);
      let parsed;
      try { parsed = new URL(source); } catch { return json({ error: "El enlace M3U no es válido." }, 400); }
      if (!["http:","https:"].includes(parsed.protocol) || parsed.username || parsed.password || parsed.hash || isBlockedHost(parsed.hostname)) {
        return json({ error: "El servidor indicado no está permitido." }, 400);
      }
      let validation;
      try { validation = await readM3U(source); }
      catch (error) { return json({ error: error instanceof Error ? error.message : "No se pudo validar la lista M3U." }, 502); }
      const updatedAt = new Date().toISOString();
      await storage.put(key, JSON.stringify({ url: source, updatedAt, size: validation.body.length }));
      return json({ ok: true, updatedAt, size: validation.body.length, message: "La lista M3U global quedó guardada y validada." });
    }


    return json({ error: "Ruta o método no encontrado." }, 404);
  }
};