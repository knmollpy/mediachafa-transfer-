const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, HEAD, PUT, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type, apikey, x-client-info",
  "Access-Control-Max-Age": "86400",
};

// R2 supports individual objects up to 5 TiB. Keep the UI aligned with the
// library quota; multipart uploads avoid sending large bodies through Worker.
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024 * 1024;
const SHARE_TTL_SECONDS = 30 * 24 * 60 * 60;
const GOOGLE_REDIRECT_URI = "https://mediachafa-storage.nxmollpy.workers.dev/google/callback";
const GOOGLE_SCOPE = "https://www.googleapis.com/auth/drive.file";

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, ...headers, "Content-Type": "application/json; charset=utf-8" },
  });
}

async function fetchWithTimeout(input, init = {}, timeoutMs = 15000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try { return await fetch(input, { ...init, signal: controller.signal }); }
  catch (error) {
    if (error?.name === "AbortError") throw new Error(`La conexión externa agotó el tiempo de espera (${Math.round(timeoutMs / 1000)} s).`);
    throw error;
  } finally { clearTimeout(timer); }
}

function withCors(response) {
  const headers = new Headers(response.headers);
  for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

function objectKey(pathname, prefix) {
  let key;
  try { key = decodeURIComponent(pathname.slice(prefix.length)); } catch { return null; }
  if (!key || key.length > 1024 || key.includes("\0") || key.split("/").some(part => part === "..")) return null;
  return key;
}

function encodePath(path) {
  return path.split("/").map(encodeURIComponent).join("/");
}

async function getUser(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  if (!authorization.startsWith("Bearer ")) return null;
  const response = await fetchWithTimeout(`${env.SUPABASE_URL}/auth/v1/user`, {
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: authorization },
  }, 12000);
  if (!response.ok) return null;
  return { user: await response.json(), authorization };
}

async function canUpload(session, env) {
  if (!session) return false;
  if (await isOwner(session, env)) return true;
  const url = `${env.SUPABASE_URL}/rest/v1/media_users?select=can_upload&id=eq.${encodeURIComponent(session.user.id)}&limit=1`;
  const response = await fetchWithTimeout(url, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } }, 12000);
  if (!response.ok) return false;
  const rows = await response.json();
  return rows[0]?.can_upload === true;
}

async function isRegisteredMediaChafaUser(session, env) {
  if (!session || await isOwner(session, env)) return false;
  const url = `${env.SUPABASE_URL}/rest/v1/media_users?select=id&id=eq.${encodeURIComponent(session.user.id)}&limit=1`;
  const response = await fetchWithTimeout(url, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } }, 12000);
  if (!response.ok) return false;
  return (await response.json()).length > 0;
}

const OWNER_EMAIL = "nxmollpy@gmail.com";

// Keep the backend owner check consistent with the login screen, which identifies
// the owner by the exact, non-anonymous nxmollpy account email.
function hasOwnerEmail(session) {
  const user = session?.user;
  const email = String(user?.email || "").trim().toLowerCase();
  return Boolean(user && !user.is_anonymous && email === OWNER_EMAIL);
}

async function isOwner(session, env) {
  return Boolean(session && (
    (env.OWNER_USER_ID && session.user.id === env.OWNER_USER_ID) ||
    hasOwnerEmail(session)
  ));
}

async function canTransfer(session, env) {
  return Boolean(await isOwner(session, env) || await canUpload(session, env));
}

async function sign(secret, value) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const signature = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
  let binary = "";
  for (const byte of signature) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let difference = 0;
  for (let i = 0; i < a.length; i++) difference |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return difference === 0;
}

function bytesToBase64(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function base64ToBytes(value) {
  return Uint8Array.from(atob(value), char => char.charCodeAt(0));
}

async function googleEncryptionKey(env) {
  return crypto.subtle.importKey("raw", base64ToBytes(env.GOOGLE_TOKEN_ENCRYPTION_KEY), { name: "AES-GCM" }, false, ["encrypt", "decrypt"]);
}

async function encryptGoogleToken(value, env) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await googleEncryptionKey(env), new TextEncoder().encode(value));
  return JSON.stringify({ iv: bytesToBase64(iv), data: bytesToBase64(new Uint8Array(encrypted)) });
}

async function decryptGoogleToken(value, env) {
  if (!value || !env.GOOGLE_TOKEN_ENCRYPTION_KEY) return null;
  const stored = JSON.parse(value);
  const decrypted = await crypto.subtle.decrypt({ name: "AES-GCM", iv: base64ToBytes(stored.iv) }, await googleEncryptionKey(env), base64ToBytes(stored.data));
  return new TextDecoder().decode(decrypted);
}

async function googleAccessToken(env) {
  const encrypted = await env.GOOGLE_OAUTH_STORE.get(`refresh:${env.OWNER_USER_ID}`);
  const refreshToken = await decryptGoogleToken(encrypted, env);
  if (!refreshToken) return null;
  return googleTokenFromRefresh(env, refreshToken);
}

async function googleQuota(env, accessToken = null) {
  accessToken = accessToken || await googleAccessToken(env);
  if (!accessToken) return null;
  const response = await fetchWithTimeout("https://www.googleapis.com/drive/v3/about?fields=storageQuota(limit,usage,usageInDrive)", { headers: { Authorization: `Bearer ${accessToken}` } }, 12000);
  if (!response.ok) throw new Error("No se pudo consultar el espacio de Google Drive.");
  return (await response.json()).storageQuota || null;
}

function googleFileId(path) {
  if (typeof path !== "string" || !path.startsWith("gdrive://")) return null;
  const id = path.slice("gdrive://".length);
  return /^[A-Za-z0-9_-]{10,200}$/.test(id) ? id : null;
}

async function findGoogleFileRecord(id, env, session = null) {
  const path = `gdrive://${id}`;
  const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=file_name,storage_path,is_private&storage_path=eq.${encodeURIComponent(path)}&limit=1`;
  const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
  if (session?.authorization) headers.Authorization = session.authorization;
  const response = await fetch(query, { headers });
  if (!response.ok) throw new Error(`No se pudo verificar el archivo en la biblioteca (Supabase ${response.status}).`);
  const rows = await response.json();
  return rows[0] || null;
}

function googleIdFromPublicUrl(rawUrl) {
  let url;
  try { url = new URL(rawUrl); } catch { return null; }
  if (!["drive.google.com", "docs.google.com"].includes(url.hostname.toLowerCase())) return null;
  const id = url.pathname.match(/\/(?:file|document|spreadsheets|presentation)\/d\/([^/]+)/)?.[1] || url.searchParams.get("id");
  return id && /^[A-Za-z0-9_-]{10,200}$/.test(id) ? id : null;
}

async function findPublicPs4Game(id, env) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return null;
  const query = `${env.SUPABASE_URL}/rest/v1/ps4_games?select=id,title,download_url&id=eq.${encodeURIComponent(id)}&limit=1`;
  const response = await fetchWithTimeout(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } }, 12000);
  if (!response.ok) throw new Error(`No se pudo comprobar el juego en el catálogo (Supabase ${response.status}).`);
  const rows = await response.json();
  return rows[0] || null;
}

async function findMediaFileByPath(path, env, session = null) {
  const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=id,storage_path,file_name,created_by,is_private,allowed_user_ids,folder&storage_path=eq.${encodeURIComponent(path)}&limit=1`;
  const headers = { apikey: env.SUPABASE_PUBLISHABLE_KEY };
  if (session?.authorization) headers.Authorization = session.authorization;
  const response = await fetch(query, { headers });
  if (!response.ok) return null;
  const rows = await response.json();
  return rows[0] || null;
}

async function canReadWallpaper(path, session, env) {
  if (!session) return false;
  const query = `${env.SUPABASE_URL}/rest/v1/media_preferences?select=background_image_path&user_id=eq.${encodeURIComponent(session.user.id)}&background_image_path=eq.${encodeURIComponent(path)}&limit=1`;
  const response = await fetch(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } });
  if (!response.ok) return false;
  return (await response.json()).length > 0;
}

async function serveObject(object, filename = "", disposition = "attachment") {
  if (!object) return json({ error: "Archivo no encontrado." }, 404);
  const headers = new Headers();
  if (object.httpMetadata?.contentType) headers.set("Content-Type", object.httpMetadata.contentType);
  else headers.set("Content-Type", "application/octet-stream");
  headers.set("Content-Length", String(object.size));
  headers.set("Cache-Control", "private, max-age=60");
  if (filename) headers.set("Content-Disposition", `${disposition}; filename*=UTF-8''${encodeURIComponent(filename)}`);
  for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
  return new Response(object.body, { headers });
}

async function migrate(files, env) {
  if (!Array.isArray(files) || files.length > 100) return { status: 400, body: { error: "Lista de migración inválida." } };
  const results = [];
  for (const item of files) {
    const path = typeof item?.path === "string" ? item.path : "";
    const expectedSize = Number(item?.size);
    if (!path || !Number.isFinite(expectedSize) || expectedSize < 0) {
      results.push({ path, ok: false, error: "Datos de archivo inválidos." });
      continue;
    }
    const existing = await env.MEDIA_BUCKET.head(path);
    if (existing && existing.size === expectedSize) {
      results.push({ path, ok: true, copied: false, size: existing.size });
      continue;
    }
    const sourceUrl = `${env.SUPABASE_URL}/storage/v1/object/games/${encodePath(path)}`;
    const source = await fetch(sourceUrl, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } });
    if (!source.ok || !source.body) {
      results.push({ path, ok: false, error: `El archivo de origen respondió ${source.status}.` });
      continue;
    }
    const contentType = source.headers.get("Content-Type") || "application/octet-stream";
    await env.MEDIA_BUCKET.put(path, source.body, { httpMetadata: { contentType } });
    const verified = await env.MEDIA_BUCKET.head(path);
    if (!verified || verified.size !== expectedSize) {
      results.push({ path, ok: false, error: "La verificación de tamaño no coincidió." });
      continue;
    }
    results.push({ path, ok: true, copied: true, size: verified.size });
  }
  return { status: 200, body: { results, copied: results.filter(item => item.ok && item.copied).length, verified: results.filter(item => item.ok).length } };
}

async function getMediaFile(id, session, env) {
  const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=id,storage_path,file_name,size_bytes,created_by&id=eq.${encodeURIComponent(id)}&limit=1`;
  const response = await fetch(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } });
  if (!response.ok) throw new Error("No se pudo consultar el archivo en la biblioteca.");
  const rows = await response.json();
  return rows[0] || null;
}

async function updateMediaFile(session, env, id, storagePath) {
  const response = await fetch(`${env.SUPABASE_URL}/rest/v1/media_files?id=eq.${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization, "Content-Type": "application/json", Prefer: "return=representation" },
    body: JSON.stringify({ storage_path: storagePath, updated_at: new Date().toISOString() }),
  });
  if (!response.ok) throw new Error("La copia terminó, pero la biblioteca no permitió actualizar el archivo.");
  const rows = await response.json();
  if (!rows.length) throw new Error("La biblioteca no confirmó el cambio de almacenamiento.");
}

async function saveTransfer(env, id, state) {
  state.updatedAt = Date.now();
  try { await env.GOOGLE_OAUTH_STORE.put(`transfer:${id}`, JSON.stringify(state), { expirationTtl: 24 * 60 * 60 }); }
  catch (error) { console.error("Transfer progress could not be saved", error instanceof Error ? error.message : "unknown error"); }
}

async function startGoogleTransfer(id, record, session, env) {
  const size = Number(record.size_bytes);
  if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES) throw new Error("El tamaño del archivo no es válido para transferirlo.");
  const source = await env.MEDIA_BUCKET.head(record.storage_path);
  if (!source || source.size !== size) throw new Error("El archivo de origen no está en Cloudflare R2 o su tamaño cambió.");
  const accessToken = await googleAccessToken(env);
  if (!accessToken) throw new Error("Google Drive todavía no está conectado.");
  const contentType = source.httpMetadata?.contentType || "application/octet-stream";
  const initiation = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType", {
    method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": contentType, "X-Upload-Content-Length": String(size) },
    body: JSON.stringify({ name: record.file_name, mimeType: contentType }),
  });
  const uploadUrl = initiation.headers.get("Location");
  if (!initiation.ok || !uploadUrl) throw new Error("Google Drive no pudo preparar la transferencia.");
  const state = { userId: session.user.id, fileId: record.id, fileName: record.file_name, size, done: 0, status: "running", phase: "Transfiriendo de Cloudflare R2 a Google Drive", target: "google", source: "r2", sourcePath: record.storage_path, uploadUrl, contentType };
  await saveTransfer(env, id, state);
  return state;
}

async function advanceGoogleTransfer(id, state, session, env) {
  if (!state || state.status !== "running" || state.target !== "google" || !state.uploadUrl) throw new Error("La transferencia no está activa.");
  const accessToken = await googleAccessToken(env);
  if (!accessToken) throw new Error("Google Drive todavía no está conectado.");
  const start = Number(state.done || 0);
  if (start >= state.size) throw new Error("Google Drive no confirmó la transferencia completa.");
  const length = Math.min(8 * 1024 * 1024, state.size - start);
  const source = await env.MEDIA_BUCKET.get(state.sourcePath, { range: { offset: start, length } });
  if (!source?.body || source.size !== state.size) throw new Error("No se pudo leer el siguiente fragmento desde Cloudflare R2.");
  const end = start + length - 1;
  const chunk = await new Response(source.body).arrayBuffer();
  if (chunk.byteLength !== length) throw new Error("El fragmento leído desde Cloudflare R2 está incompleto.");
  let uploadedResponse;
  try {
    uploadedResponse = await fetch(state.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": state.contentType, "Content-Length": String(length), "Content-Range": `bytes ${start}-${end}/${state.size}` }, body: chunk });
  } catch (error) {
    throw new Error(`La conexión se interrumpió durante el fragmento ${formatTransferOffset(start)}. Podés reintentar; Google verificará los bytes recibidos.`);
  }
  if (uploadedResponse.status === 308) {
    const range = uploadedResponse.headers.get("Range");
    const lastByte = range?.match(/bytes=0-(\d+)/)?.[1];
    state.done = lastByte ? Math.min(state.size, Number(lastByte) + 1) : 0;
    state.phase = "Transfiriendo de Cloudflare R2 a Google Drive";
    await saveTransfer(env, id, state);
    return state;
  }
  if (uploadedResponse.status === 200 || uploadedResponse.status === 201) {
    const uploaded = await uploadedResponse.json().catch(() => ({}));
    if (!uploaded.id || (uploaded.size != null && Number(uploaded.size) !== state.size)) throw new Error("Google Drive no confirmó una copia completa del archivo.");
    state.phase = "Actualizando la biblioteca"; await saveTransfer(env, id, state);
    try { await updateMediaFile(session, env, state.fileId, `gdrive://${uploaded.id}`); }
    catch (error) {
      await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } }).catch(() => {});
      throw error;
    }
    state.phase = "Quitando el original de Cloudflare R2"; await saveTransfer(env, id, state);
    let sourceRemoved = true;
    try { await env.MEDIA_BUCKET.delete(state.sourcePath); } catch { sourceRemoved = false; }
    state.status = "complete"; state.done = state.size; state.sourceRemoved = sourceRemoved;
    state.message = sourceRemoved ? "Archivo transferido a Google Drive." : "La copia está en Google Drive; el original de R2 quedó conservado.";
    delete state.uploadUrl; delete state.sourcePath; delete state.contentType;
    await saveTransfer(env, id, state);
    return state;
  }
  const body = await uploadedResponse.json().catch(() => ({}));
  if (uploadedResponse.status >= 500 || uploadedResponse.status === 429) throw new Error(`Google Drive respondió ${uploadedResponse.status}; podés reintentar el fragmento.`);
  throw new Error(body.error?.message || `Google Drive devolvió ${uploadedResponse.status} durante la transferencia.`);
}

function formatTransferOffset(value) { return `${Math.floor(value / (1024 * 1024))} MB`; }

function publicTransferState(state) {
  return { fileName: state.fileName, size: state.size, done: state.done, status: state.status, phase: state.phase, error: state.error || null, message: state.message || null, sourceRemoved: state.sourceRemoved };
}

function trackTransferStream(stream, env, id, state) {
  let done = 0, lastSavedBytes = 0, lastSavedAt = Date.now();
  const persist = async force => {
    const now = Date.now();
    if (!force && done - lastSavedBytes < 8 * 1024 * 1024 && now - lastSavedAt < 1000) return;
    state.done = done; state.updatedAt = now; lastSavedBytes = done; lastSavedAt = now;
    await saveTransfer(env, id, state);
  };
  return stream.pipeThrough(new TransformStream({
    async transform(chunk, controller) { done += chunk.byteLength; controller.enqueue(chunk); await persist(false); },
    async flush() { state.done = done; await persist(true); },
  }));
}

async function runStorageTransfer(id, record, target, session, env) {
  const sourcePath = record.storage_path;
  const sourceIsGoogle = sourcePath.startsWith("gdrive://");
  const size = Number(record.size_bytes);
  const state = { userId: session.user.id, fileId: record.id, fileName: record.file_name, size, done: 0, status: "running", phase: "Preparando transferencia", target, source: sourceIsGoogle ? "google" : "r2" };
  let createdGoogleId = null, createdR2Path = null;
  await saveTransfer(env, id, state);
  try {
    if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES) throw new Error("El tamaño del archivo no es válido para transferirlo.");
    if (target === "google") {
      if (sourceIsGoogle) throw new Error("El archivo ya está en Google Drive.");
      const source = await env.MEDIA_BUCKET.get(sourcePath);
      if (!source || source.size !== size) throw new Error("El archivo de origen no está en Cloudflare R2 o su tamaño cambió.");
      const accessToken = await googleAccessToken(env);
      if (!accessToken) throw new Error("Google Drive todavía no está conectado.");
      const contentType = source.httpMetadata?.contentType || "application/octet-stream";
      const initiation = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType", {
        method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": contentType, "X-Upload-Content-Length": String(size) },
        body: JSON.stringify({ name: record.file_name, mimeType: contentType }),
      });
      const uploadUrl = initiation.headers.get("Location");
      if (!initiation.ok || !uploadUrl) throw new Error("Google Drive no pudo preparar la transferencia.");
      state.phase = "Transfiriendo de Cloudflare R2 a Google Drive"; await saveTransfer(env, id, state);
      const upload = await fetch(uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": contentType, "Content-Length": String(size), "Content-Range": `bytes 0-${Math.max(0, size - 1)}/${size}` }, body: trackTransferStream(source.body, env, id, state) });
      const uploaded = await upload.json().catch(() => ({}));
      if ((upload.status !== 200 && upload.status !== 201) || !uploaded.id) throw new Error(uploaded.error?.message || `Google Drive devolvió ${upload.status} durante la transferencia.`);
      createdGoogleId = uploaded.id;
      if (uploaded.size != null && Number(uploaded.size) !== size) throw new Error("El tamaño de la copia en Google Drive no coincide con el original.");
      state.phase = "Actualizando la biblioteca"; await saveTransfer(env, id, state);
      await updateMediaFile(session, env, record.id, `gdrive://${uploaded.id}`);
      state.phase = "Quitando el original de Cloudflare R2"; await saveTransfer(env, id, state);
      let sourceRemoved = true;
      try { await env.MEDIA_BUCKET.delete(sourcePath); } catch { sourceRemoved = false; }
      state.status = "complete"; state.done = size; state.sourceRemoved = sourceRemoved;
      state.message = sourceRemoved ? "Archivo transferido a Google Drive." : "La copia está en Google Drive; el original de R2 quedó conservado.";
    } else if (target === "r2") {
      if (!sourceIsGoogle) throw new Error("El archivo ya está en Cloudflare R2.");
      const googleId = sourcePath.slice("gdrive://".length);
      if (!/^[A-Za-z0-9_-]{10,200}$/.test(googleId)) throw new Error("El identificador de Google Drive no es válido.");
      state.phase = "Descargando desde Google Drive"; await saveTransfer(env, id, state);
      const lookup = await driveFileFetch(env, googleId, "alt=media");
      if (!lookup.connected) throw new Error("Google Drive todavía no está conectado.");
      const accessToken = lookup.token;
      const source = lookup.response;
      if (!source.ok || !source.body) throw new Error("Google Drive no pudo entregar el archivo para transferirlo.");
      const contentType = source.headers.get("Content-Type") || "application/octet-stream";
      const safeName = String(record.file_name || "archivo").replace(/[\\/:*?"<>|]+/g, "_").slice(0, 180);
      createdR2Path = `${session.user.id}/${Date.now()}_${crypto.randomUUID()}_${safeName}`;
      state.phase = "Guardando en Cloudflare R2"; await saveTransfer(env, id, state);
      const copied = await env.MEDIA_BUCKET.put(createdR2Path, trackTransferStream(source.body, env, id, state), { httpMetadata: { contentType } });
      if (!copied || copied.size !== size) throw new Error("El tamaño de la copia en Cloudflare R2 no coincide con el original.");
      state.phase = "Actualizando la biblioteca"; await saveTransfer(env, id, state);
      await updateMediaFile(session, env, record.id, createdR2Path);
      createdR2Path = null;
      state.phase = "Quitando el original de Google Drive"; await saveTransfer(env, id, state);
      let sourceRemoved = true;
      try {
        const deleted = await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(lookup.id)}`, { method: "DELETE", headers: { Authorization: `Bearer ${accessToken}` } });
        if (!deleted.ok && deleted.status !== 404) sourceRemoved = false;
      } catch { sourceRemoved = false; }
      state.status = "complete"; state.done = size; state.sourceRemoved = sourceRemoved;
      state.message = sourceRemoved ? "Archivo transferido a Cloudflare R2." : "La copia está en Cloudflare R2; el original de Google Drive quedó conservado.";
    } else throw new Error("El destino de almacenamiento no es válido.");
  } catch (error) {
    if (createdGoogleId) {
      const token = await googleAccessToken(env).catch(() => null);
      if (token) await fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(createdGoogleId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } }).catch(() => {});
    }
    if (createdR2Path) await env.MEDIA_BUCKET.delete(createdR2Path).catch(() => {});
    state.status = "error"; state.phase = "Transferencia interrumpida"; state.error = error instanceof Error ? error.message : "No se pudo completar la transferencia.";
  }
  await saveTransfer(env, id, state);
}

// ---------------------------------------------------------------------------
// Cambio de cuenta de Google Drive y mudanza de archivos.
// Cuando el dueño conecta otra cuenta de Drive, la cuenta anterior queda
// guardada (cifrada) como "previa". La mudanza copia cada archivo de la
// biblioteca desde la cuenta previa a la nueva, actualiza media_files y
// guarda un alias del id viejo al nuevo para que los enlaces ya compartidos
// (y los juegos PS4 que apuntan al id viejo) sigan funcionando.
// El navegador avanza la mudanza llamando a /google/migration/step.
// ---------------------------------------------------------------------------
const DRIVE_FILES = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3/files";
// Multiple of 256 KiB, as required by Drive resumable uploads.
const MIGRATION_CHUNK_BYTES = 64 * 1024 * 1024;
const MIGRATION_STEP_MS = 20000;
const MIGRATION_STEP_FETCHES = 38;
const MIGRATION_STEP_BYTES = MIGRATION_CHUNK_BYTES;

async function googleTokenFromRefresh(env, refreshToken) {
  if (!refreshToken) return null;
  const body = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, refresh_token: refreshToken, grant_type: "refresh_token" });
  const response = await fetchWithTimeout("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body }, 12000);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const reason = result.error_description || result.error || `HTTP ${response.status}`;
    throw new Error(`Google rechazó la sesión de Drive (${reason}). Volvé a conectar Google Drive desde la app.`);
  }
  return result.access_token || null;
}

async function driveAccountInfo(accessToken) {
  if (!accessToken) return null;
  const response = await fetchWithTimeout("https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,displayName,permissionId)", { headers: { Authorization: `Bearer ${accessToken}` } }, 12000);
  if (!response.ok) return null;
  const user = (await response.json().catch(() => ({}))).user || {};
  if (!user.permissionId && !user.emailAddress) return null;
  return { email: String(user.emailAddress || ""), name: String(user.displayName || ""), permissionId: String(user.permissionId || user.emailAddress || "") };
}

function sameDriveAccount(a, b) {
  if (!a || !b) return false;
  if (a.permissionId && b.permissionId) return a.permissionId === b.permissionId;
  return Boolean(a.email && b.email && a.email.toLowerCase() === b.email.toLowerCase());
}

async function currentDriveAccount(env, accessToken = null) {
  const stored = await env.GOOGLE_OAUTH_STORE.get(`drive-account:${env.OWNER_USER_ID}`, "json").catch(() => null);
  if (stored) return stored;
  const token = accessToken || await googleAccessToken(env).catch(() => null);
  const account = await driveAccountInfo(token).catch(() => null);
  if (account) await env.GOOGLE_OAUTH_STORE.put(`drive-account:${env.OWNER_USER_ID}`, JSON.stringify(account));
  return account;
}

async function previousDriveAccounts(env) {
  const list = await env.GOOGLE_OAUTH_STORE.get(`drive-previous:${env.OWNER_USER_ID}`, "json").catch(() => null);
  return Array.isArray(list) ? list : [];
}

async function savePreviousDriveAccounts(env, list) {
  if (list.length) await env.GOOGLE_OAUTH_STORE.put(`drive-previous:${env.OWNER_USER_ID}`, JSON.stringify(list.slice(0, 5)));
  else await env.GOOGLE_OAUTH_STORE.delete(`drive-previous:${env.OWNER_USER_ID}`);
}

async function previousAccessTokens(env) {
  const tokens = [];
  for (const account of await previousDriveAccounts(env)) {
    try {
      const token = await googleTokenFromRefresh(env, await decryptGoogleToken(account.refresh, env));
      if (token) tokens.push({ account: { email: account.email, name: account.name, permissionId: account.permissionId }, token });
    } catch (error) { console.warn("Previous Drive account unavailable", account.email, error instanceof Error ? error.message : "unknown"); }
  }
  return tokens;
}

async function driveAliases(env) {
  const map = await env.GOOGLE_OAUTH_STORE.get(`drive-aliases:${env.OWNER_USER_ID}`, "json").catch(() => null);
  return map && typeof map === "object" ? map : {};
}

async function resolveDriveId(env, id) {
  const aliases = await driveAliases(env);
  let resolved = id;
  for (let i = 0; i < 5 && aliases[resolved]; i++) resolved = aliases[resolved];
  return /^[A-Za-z0-9_-]{10,200}$/.test(resolved) ? resolved : id;
}

// Fetch a Drive file using the connected account. Old ids are resolved through
// the alias map, and while a mudanza is pending the previous accounts are used
// as a fallback so nothing stops working mid-way.
async function driveFileFetch(env, id, query = "alt=media", init = {}) {
  const current = await googleAccessToken(env);
  if (!current) return { connected: false, response: null };
  const resolved = await resolveDriveId(env, id);
  const target = fileId => `${DRIVE_FILES}/${encodeURIComponent(fileId)}${query ? `?${query}` : ""}`;
  const withAuth = token => ({ ...init, headers: { ...(init.headers || {}), Authorization: `Bearer ${token}` } });
  const response = await fetch(target(resolved), withAuth(current));
  if (response.ok || ![403, 404].includes(response.status)) return { connected: true, response, token: current, id: resolved };
  const previous = await previousAccessTokens(env);
  for (const candidate of new Set([id, resolved])) {
    for (const { token } of previous) {
      const fallback = await fetch(target(candidate), withAuth(token));
      if (fallback.ok) return { connected: true, response: fallback, token, id: candidate, previous: true };
    }
  }
  return { connected: true, response, token: current, id: resolved };
}

function migrationKey(env) { return `drive-migration:${env.OWNER_USER_ID}`; }

async function loadMigration(env) {
  return await env.GOOGLE_OAUTH_STORE.get(migrationKey(env), "json").catch(() => null);
}

async function saveMigration(env, state) {
  state.updatedAt = Date.now();
  await env.GOOGLE_OAUTH_STORE.put(migrationKey(env), JSON.stringify(state));
}

function publicMigration(state) {
  if (!state) return null;
  const items = Array.isArray(state.items) ? state.items : [];
  const current = state.current && items[state.index] ? items[state.index] : null;
  const count = kind => items.filter(item => item.state === kind).length;
  return {
    status: state.status,
    from: state.from || null,
    to: state.to || null,
    deleteOriginals: state.deleteOriginals !== false,
    total: items.length,
    processed: Math.min(items.length, Number(state.index || 0)),
    moved: count("done"),
    skipped: count("skipped"),
    failed: count("failed"),
    totalBytes: Number(state.totalBytes || 0),
    movedBytes: Number(state.movedBytes || 0) + Number(state.current?.done || 0),
    currentName: current?.name || (items[state.index]?.name ?? null),
    currentDone: Number(state.current?.done || 0),
    currentSize: Number(state.current?.size || current?.size || 0),
    errors: items.filter(item => item.state === "failed").slice(-20).map(item => ({ name: item.name, error: item.error })),
    lastError: state.lastError || null,
    createdAt: state.createdAt || null,
    finishedAt: state.finishedAt || null,
  };
}

async function listDriveLibraryFiles(env, session) {
  const items = [];
  for (let offset = 0; offset < 100000; offset += 1000) {
    const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=id,file_name,storage_path,size_bytes&storage_path=like.${encodeURIComponent("gdrive://*")}&order=created_at.asc&limit=1000&offset=${offset}`;
    const response = await fetchWithTimeout(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } }, 20000);
    if (!response.ok) throw new Error(`No se pudo leer la biblioteca para la mudanza (Supabase ${response.status}).`);
    const rows = await response.json();
    for (const row of rows) {
      const oldId = googleFileId(row.storage_path);
      if (oldId) items.push({ id: row.id, name: String(row.file_name || "archivo"), oldId, size: Math.max(0, Number(row.size_bytes) || 0), state: "queued" });
    }
    if (rows.length < 1000) break;
  }
  return items;
}

async function startDriveMigration(env, session, options = {}) {
  const existing = await loadMigration(env);
  if (existing && ["running", "paused"].includes(existing.status) && !options.restart && Array.isArray(existing.items) && existing.items.length) {
    existing.status = "running";
    if (typeof options.deleteOriginals === "boolean") existing.deleteOriginals = options.deleteOriginals;
    existing.lastError = null;
    await saveMigration(env, existing);
    return existing;
  }
  const previous = await previousDriveAccounts(env);
  if (!previous.length) throw new Error("No hay una cuenta de Drive anterior de la que mover archivos. Primero cambiá de cuenta con el botón Drive conectado.");
  const account = await currentDriveAccount(env);
  const items = await listDriveLibraryFiles(env, session);
  const state = {
    status: items.length ? "running" : "complete",
    from: previous.map(item => item.email).filter(Boolean).join(", ") || existing?.from || null,
    to: account?.email || existing?.to || null,
    deleteOriginals: typeof options.deleteOriginals === "boolean" ? options.deleteOriginals : existing?.deleteOriginals !== false,
    createdAt: existing?.createdAt || new Date().toISOString(),
    startedAt: new Date().toISOString(),
    items,
    index: 0,
    current: null,
    movedBytes: 0,
    totalBytes: items.reduce((sum, item) => sum + item.size, 0),
    finishedAt: items.length ? null : new Date().toISOString(),
  };
  await saveMigration(env, state);
  return state;
}

class MigrationItemError extends Error {
  constructor(message, retryable = false) { super(message); this.retryable = retryable; }
}

async function driveMetadata(token, id, budget) {
  budget.fetches++;
  const response = await fetchWithTimeout(`${DRIVE_FILES}/${encodeURIComponent(id)}?fields=id,name,size,mimeType,trashed`, { headers: { Authorization: `Bearer ${token}` } }, 20000);
  if (response.ok) return await response.json().catch(() => null);
  if ([403, 404].includes(response.status)) return null;
  if (response.status === 429 || response.status >= 500) throw new MigrationItemError(`Google Drive respondió ${response.status}; se reintentará.`, true);
  return null;
}

async function finishMigratedItem(env, session, state, item, newId, ctx) {
  ctx.budget.fetches++;
  try { await updateMediaFile(session, env, item.id, `gdrive://${newId}`); }
  catch (error) {
    ctx.budget.fetches++;
    await fetch(`${DRIVE_FILES}/${encodeURIComponent(newId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${ctx.currentToken}` } }).catch(() => {});
    throw new MigrationItemError(error instanceof Error ? error.message : "La biblioteca no aceptó el cambio.", false);
  }
  for (const [oldKey, value] of Object.entries(ctx.aliases)) if (value === item.oldId) ctx.aliases[oldKey] = newId;
  ctx.aliases[item.oldId] = newId;
  ctx.aliasesChanged = true;
  item.newId = newId;
  item.state = "done";
  // Persist aliases before deleting the source: old shared URLs and PS4 links
  // must resolve to the new Drive ID even if this Worker invocation is interrupted.
  let aliasesPersisted = false;
  try {
    await env.GOOGLE_OAUTH_STORE.put(`drive-aliases:${env.OWNER_USER_ID}`, JSON.stringify(ctx.aliases));
    ctx.aliasesChanged = false;
    aliasesPersisted = true;
  } catch (error) {
    item.aliasWarning = "No se pudo guardar todavía la compatibilidad de enlaces antiguos; se conserva el original.";
    console.warn("Drive migration alias persistence failed", error instanceof Error ? error.message : "unknown error");
  }
  if (state.deleteOriginals !== false && state.current?.source && aliasesPersisted) {
    const source = ctx.previous.find(entry => entry.account.permissionId === state.current.source);
    if (source) {
      ctx.budget.fetches++;
      const deleted = await fetch(`${DRIVE_FILES}/${encodeURIComponent(item.oldId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${source.token}` } }).catch(() => null);
      item.originalRemoved = Boolean(deleted && (deleted.ok || deleted.status === 404));
    }
  } else if (state.deleteOriginals !== false && !aliasesPersisted) {
    item.originalRemoved = false;
  }
  state.movedBytes = Number(state.movedBytes || 0) + Number(state.current?.size ?? item.size);
  state.current = null;
  state.index++;
}

async function migrateOneUnit(env, session, state, ctx) {
  const item = state.items[state.index];
  const { budget } = ctx;
  if (!state.current) {
    const alreadyThere = await driveMetadata(ctx.currentToken, item.oldId, budget);
    if (alreadyThere && !alreadyThere.trashed) {
      item.state = "skipped"; item.note = "Ya estaba en la cuenta nueva.";
      state.movedBytes = Number(state.movedBytes || 0) + item.size; state.index++;
      return;
    }
    let source = null, metadata = null;
    for (const entry of ctx.previous) {
      metadata = await driveMetadata(entry.token, item.oldId, budget);
      if (metadata) { source = entry; break; }
    }
    if (!source) throw new MigrationItemError("No se encontró en ninguna cuenta de Drive conectada (quizás se borró).", false);
    if (String(metadata.mimeType || "").startsWith("application/vnd.google-apps.")) throw new MigrationItemError("Es un documento nativo de Google; no se puede copiar entre cuentas.", false);
    const size = Number(metadata.size ?? item.size);
    if (!Number.isSafeInteger(size) || size < 0) throw new MigrationItemError("Google Drive no informó un tamaño válido.", false);
    const contentType = metadata.mimeType || "application/octet-stream";
    const name = metadata.name || item.name;
    if (size === 0) {
      budget.fetches++;
      const created = await fetch(`${DRIVE_FILES}?fields=id`, { method: "POST", headers: { Authorization: `Bearer ${ctx.currentToken}`, "Content-Type": "application/json; charset=UTF-8" }, body: JSON.stringify({ name, mimeType: contentType }) });
      const body = await created.json().catch(() => ({}));
      if (!created.ok || !body.id) throw new MigrationItemError(body.error?.message || `Google Drive devolvió ${created.status}.`, created.status === 429 || created.status >= 500);
      state.current = { itemId: item.id, size: 0, done: 0, source: source.account.permissionId };
      await finishMigratedItem(env, session, state, item, body.id, ctx);
      return;
    }
    budget.fetches++;
    const initiation = await fetchWithTimeout(`${DRIVE_UPLOAD}?uploadType=resumable&fields=id,name,size,mimeType`, {
      method: "POST",
      headers: { Authorization: `Bearer ${ctx.currentToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": contentType, "X-Upload-Content-Length": String(size) },
      body: JSON.stringify({ name, mimeType: contentType }),
    }, 20000);
    const uploadUrl = initiation.headers.get("Location");
    if (!initiation.ok || !uploadUrl) throw new MigrationItemError(`La cuenta nueva de Drive no pudo preparar la copia (${initiation.status}).`, initiation.status === 429 || initiation.status >= 500);
    state.current = { itemId: item.id, uploadUrl, size, done: 0, contentType, source: source.account.permissionId };
  }
  const current = state.current;
  const source = ctx.previous.find(entry => entry.account.permissionId === current.source);
  if (!source) throw new MigrationItemError("La cuenta anterior de Drive ya no está disponible para leer este archivo.", false);
  if (current.resync) {
    // A previous fragment was interrupted: ask Drive how many bytes it kept.
    budget.fetches++;
    const probe = await fetch(current.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${ctx.currentToken}`, "Content-Length": "0", "Content-Range": `bytes */${current.size}` } });
    if (probe.status === 200 || probe.status === 201) {
      const body = await probe.json().catch(() => ({}));
      if (!body.id) throw new MigrationItemError("La cuenta nueva no confirmó la copia.", true);
      current.done = current.size;
      await finishMigratedItem(env, session, state, item, body.id, ctx);
      return;
    }
    if (probe.status === 404 || probe.status === 410) { state.current = null; throw new MigrationItemError("La sesión de copia venció; se reinicia este archivo.", true); }
    if (probe.status !== 308) throw new MigrationItemError(`Google Drive respondió ${probe.status} al retomar la copia.`, true);
    const lastByte = probe.headers.get("Range")?.match(/bytes=0-(\d+)/)?.[1];
    current.done = lastByte ? Math.min(current.size, Number(lastByte) + 1) : 0;
    current.resync = false;
  }
  const length = Math.min(MIGRATION_CHUNK_BYTES, current.size - current.done);
  const end = current.done + length - 1;
  budget.fetches++;
  const download = await fetch(`${DRIVE_FILES}/${encodeURIComponent(item.oldId)}?alt=media`, { headers: { Authorization: `Bearer ${source.token}`, Range: `bytes=${current.done}-${end}` } });
  const fullBody = download.status === 200 && current.done === 0 && length === current.size;
  if ((download.status !== 206 && !fullBody) || !download.body) throw new MigrationItemError(`La cuenta anterior no entregó el archivo (${download.status}).`, download.status === 429 || download.status >= 500);
  const fixed = new FixedLengthStream(length);
  const piping = download.body.pipeTo(fixed.writable).catch(() => {});
  budget.fetches++;
  let uploaded;
  try {
    uploaded = await fetch(current.uploadUrl, { method: "PUT", headers: { Authorization: `Bearer ${ctx.currentToken}`, "Content-Type": current.contentType, "Content-Length": String(length), "Content-Range": `bytes ${current.done}-${end}/${current.size}` }, body: fixed.readable });
  } catch {
    current.resync = true;
    throw new MigrationItemError("La conexión con Drive se cortó en medio de un fragmento; se reintentará.", true);
  }
  await piping;
  budget.bytes += length;
  if (uploaded.status === 308) {
    const lastByte = uploaded.headers.get("Range")?.match(/bytes=0-(\d+)/)?.[1];
    current.done = lastByte ? Math.min(current.size, Number(lastByte) + 1) : 0;
    return;
  }
  if (uploaded.status === 200 || uploaded.status === 201) {
    const body = await uploaded.json().catch(() => ({}));
    if (!body.id || (body.size != null && Number(body.size) !== current.size)) throw new MigrationItemError("La cuenta nueva no confirmó una copia completa.", false);
    current.done = current.size;
    await finishMigratedItem(env, session, state, item, body.id, ctx);
    return;
  }
  if (uploaded.status === 404 || uploaded.status === 410) {
    state.current = null; // the upload session expired; start this file again
    throw new MigrationItemError("La sesión de copia venció; se reinicia este archivo.", true);
  }
  const failure = await uploaded.json().catch(() => ({}));
  if (uploaded.status === 429 || uploaded.status >= 500) current.resync = true;
  throw new MigrationItemError(failure.error?.message || `Google Drive devolvió ${uploaded.status} durante la copia.`, uploaded.status === 429 || uploaded.status >= 500);
}

async function advanceDriveMigration(env, session) {
  const state = await loadMigration(env);
  if (!state || state.status !== "running") return state;
  const ctx = { budget: { fetches: 0, bytes: 0, startedAt: Date.now() }, aliases: await driveAliases(env), aliasesChanged: false, previous: [], currentToken: null };
  ctx.currentToken = await googleAccessToken(env); ctx.budget.fetches++;
  if (!ctx.currentToken) throw new Error("Google Drive no está conectado.");
  ctx.previous = await previousAccessTokens(env); ctx.budget.fetches += Math.max(1, ctx.previous.length);
  if (!ctx.previous.length) {
    state.status = "error";
    state.lastError = "No se pudo abrir la cuenta anterior de Drive. Si revocaste el acceso, volvé a conectar esa cuenta y después la nueva.";
    await saveMigration(env, state);
    return state;
  }
  state.lastError = null;
  while (state.index < state.items.length
    && ctx.budget.fetches < MIGRATION_STEP_FETCHES
    && ctx.budget.bytes < MIGRATION_STEP_BYTES
    && Date.now() - ctx.budget.startedAt < MIGRATION_STEP_MS) {
    const item = state.items[state.index];
    try { await migrateOneUnit(env, session, state, ctx); }
    catch (error) {
      const message = error instanceof Error ? error.message : "No se pudo mover el archivo.";
      item.attempts = Number(item.attempts || 0) + 1;
      if (error instanceof MigrationItemError && error.retryable && item.attempts < 5) { state.lastError = `${item.name}: ${message}`; break; }
      item.state = "failed"; item.error = message;
      state.movedBytes = Number(state.movedBytes || 0) + Number(item.size || 0);
      state.current = null; state.index++;
    }
  }
  if (state.index >= state.items.length) {
    const failedCount = state.items.filter(item => item.state === "failed").length;
    state.status = failedCount ? "error" : "complete";
    state.lastError = failedCount ? `Quedaron ${failedCount} archivo(s) sin migrar. Podés reintentar desde el panel de Google Drive; los originales no se borraron.` : null;
    state.finishedAt = new Date().toISOString();
    state.current = null;
  }
  if (ctx.aliasesChanged) {
    try { await env.GOOGLE_OAUTH_STORE.put(`drive-aliases:${env.OWNER_USER_ID}`, JSON.stringify(ctx.aliases)); }
    catch (error) { state.lastError = state.lastError || "No se pudieron guardar todos los enlaces antiguos; los originales se conservaron cuando correspondía."; console.warn("Drive alias map save failed", error instanceof Error ? error.message : "unknown error"); }
  }
  await saveMigration(env, state);
  return state;
}

async function handleDriveMigrationRoutes(request, env, url) {
  if (!url.pathname.startsWith("/google/migration/")) return null;
  const session = await getUser(request, env);
  if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión." }, 401);
  if (!await isOwner(session, env)) return json({ error: "Solo el dueño puede mover los archivos entre cuentas de Drive." }, 403);
  if (!env.GOOGLE_OAUTH_STORE) return json({ error: "Falta configurar el almacenamiento seguro de Google Drive." }, 503);
  if (url.pathname === "/google/migration/status" && request.method === "GET") {
    return json({ migration: publicMigration(await loadMigration(env)), previousAccounts: (await previousDriveAccounts(env)).map(({ email, name, replacedAt }) => ({ email, name, replacedAt })) });
  }
  if (url.pathname === "/google/migration/start" && request.method === "POST") {
    const input = await request.json().catch(() => ({}));
    const state = await startDriveMigration(env, session, { deleteOriginals: typeof input.deleteOriginals === "boolean" ? input.deleteOriginals : undefined, restart: input.restart === true });
    return json({ migration: publicMigration(state) });
  }
  if (url.pathname === "/google/migration/step" && request.method === "POST") {
    return json({ migration: publicMigration(await advanceDriveMigration(env, session)) });
  }
  if (url.pathname === "/google/migration/pause" && request.method === "POST") {
    const state = await loadMigration(env);
    if (state && state.status === "running") { state.status = "paused"; await saveMigration(env, state); }
    return json({ migration: publicMigration(state) });
  }
  return json({ error: "Ruta de mudanza no encontrada." }, 404);
}


function isAftvnewsHost(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/\.$/, "");
  return host === "aftv.news" || host.endsWith(".aftv.news") ||
    host === "aftvnews.com" || host.endsWith(".aftvnews.com");
}

function decodeAftvHtml(value) {
  return String(value || "")
    .replace(/\\u0026/gi, "&").replace(/\\u003a/gi, ":")
    .replace(/\\u002f/gi, "/").replace(/\\\//g, "/")
    .replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'").replace(/&colon;/gi, ":")
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function safeAftvDestination(candidate, baseUrl) {
  if (typeof candidate !== "string" || !candidate.trim()) return null;
  const cleaned = decodeAftvHtml(candidate.trim()).replace(/^[\s"']+|[\s"']+$/g, "").replace(/[),.;]+$/g, "");
  try {
    const destination = new URL(cleaned, baseUrl);
    if (!["http:", "https:"].includes(destination.protocol) || destination.username || destination.password) return null;
    if (isAftvnewsHost(destination.hostname)) return null;
    return destination.href;
  } catch {
    return null;
  }
}

function extractAftvDestination(html, baseUrl) {
  const source = decodeAftvHtml(html);
  const patterns = [
    /<meta[^>]+http-equiv\s*=\s*["']?refresh["']?[^>]+content\s*=\s*["'][^"']*?url\s*=\s*([^"';>]+)/i,
    /(?:window\.)?location(?:\.href)?\s*=\s*["']([^"']+)["']/i,
    /location\.(?:replace|assign)\(\s*["']([^"']+)["']\s*\)/i,
    /(?:redirectUrl|redirect_url|destinationUrl|destination_url|targetUrl)\s*[:=]\s*["']([^"']+)["']/i,
    /redirecting\s+in\s+\d+\s+seconds?\s+to\s*:\s*(https?:\/\/[^\s<>"']+)/i
  ];
  for (const pattern of patterns) {
    const match = source.match(pattern);
    const destination = match ? safeAftvDestination(match[1], baseUrl) : null;
    if (destination) return destination;
  }
  const visibleText = source.replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
  const textMatch = visibleText.match(/redirecting\s+in\s+\d+\s+seconds?\s+to\s*:\s*(https?:\/\/[^\s<>"']+)/i);
  if (textMatch) {
    const destination = safeAftvDestination(textMatch[1], baseUrl);
    if (destination) return destination;
  }
  for (const match of source.matchAll(/<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>/gi)) {
    const destination = safeAftvDestination(match[1], baseUrl);
    if (destination) return destination;
  }
  return null;
}

function isBlockedIptvHost(hostname) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") ||
      host.endsWith(".internal") || host.endsWith(".test") || host.endsWith(".invalid") ||
      host.endsWith(".example")) return true;
  if (host.includes(":")) {
    // IPv6 loopback, unspecified, unique-local, link-local and multicast ranges.
    return host === "::" || host === "::1" || host.startsWith("fc") || host.startsWith("fd") ||
      /^fe[89ab]/.test(host) || host.startsWith("ff") || host.startsWith("::ffff:");
  }
  const parts = host.split(".");
  if (parts.length === 4 && parts.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255)) {
    const [a,b] = parts.map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  }
  return false;
}
function isSafeIptvServer(value) {
  try {
    const url = value instanceof URL ? value : new URL(String(value || ""));
    return (url.protocol === "http:" || url.protocol === "https:") &&
      !url.username && !url.password && !url.search && !url.hash &&
      !isBlockedIptvHost(url.hostname);
  } catch {
    return false;
  }
}
function normalizeXtreamServer(value) {
  let raw = String(value || "").trim();
  if (!raw) return null;
  if (!/^https?:\/\//i.test(raw)) raw = "http://" + raw;
  let source;
  try { source = new URL(raw); } catch { return null; }
  if (!["http:", "https:"].includes(source.protocol) || source.username || source.password ||
      isBlockedIptvHost(source.hostname)) return null;
  // Acepta tanto la URL base como un enlace get.php/player_api.php completo.
  // La query (que puede contener credenciales) se descarta y nunca se almacena.
  const path = source.pathname
    .replace(/\/(?:get\.php|player_api\.php)\/?$/i, "")
    .replace(/\/+$/, "");
  const server = source.origin + path;
  return isSafeIptvServer(server) ? server : null;
}

function parseXtreamAccountUrl(value) {
  let source;
  try { source = new URL(value); } catch { return null; }
  if (!["http:", "https:"].includes(source.protocol) || source.username || source.password || isBlockedIptvHost(source.hostname) || !/\/get\.php\/?$/i.test(source.pathname)) return null;
  const username = source.searchParams.get("username") || "";
  const password = source.searchParams.get("password") || "";
  const type = source.searchParams.get("type") || "";
  if (!username || !password || (type && !["m3u_plus", "m3u", "m3u8"].includes(type))) return null;
  const serverPath = source.pathname.replace(/\/get\.php\/?$/i, "").replace(/\/$/, "");
  const server = source.origin + serverPath;
  if (!isSafeIptvServer(server)) return null;
  return {
    server,
    username,
    password,
    fingerprint: server.toLowerCase() + "\n" + username + "\n" + password,
    hostname: source.hostname
  };
}



function stripXtreamSecrets(value, depth = 0) {
  if (depth > 8 || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(item => stripXtreamSecrets(item, depth + 1));
  if (typeof value !== "object") return value;
  const blocked = /^(username|password|server|server_info|user_info|direct_source|stream_url|url|host|port)$/i;
  const clean = {};
  for (const [key, item] of Object.entries(value)) {
    if (!blocked.test(key)) clean[key] = stripXtreamSecrets(item, depth + 1);
  }
  return clean;
}

async function xtreamAction(account, action, extra = {}) {
  const u = new URL("player_api.php", String(account.server).replace(/\/+$/, "") + "/");
  u.searchParams.set("username", String(account.username || ""));
  u.searchParams.set("password", String(account.password || ""));
  u.searchParams.set("action", action);
  for (const [k,v] of Object.entries(extra)) if (v !== null && v !== undefined) u.searchParams.set(k, String(v));
  const r = await fetchWithTimeout(u.href, { headers: { Accept: "application/json" }, redirect: "error" }, 15000);
  if (!r.ok) throw new Error("Proveedor HTTP " + r.status);
  return r.json();
}
async function xtreamPool(list, limit, fn) {
  const out = new Array(list.length); let next = 0;
  await Promise.all(Array.from({length:Math.min(limit,list.length)}, async () => {
    while (true) { const i = next++; if (i >= list.length) break;
      try { out[i] = await fn(list[i]); } catch (e) { out[i] = {error:String(e?.message || "Error")}; }
    }
  }));
  return out;
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    const url = new URL(request.url);
    try {

      if (url.pathname === "/xupertv/stream" && request.method === "GET") {
        const ticket=String(url.searchParams.get("ticket")||"");
        if(!/^[0-9a-f-]{60,80}$/i.test(ticket)) return json({error:"Enlace de reproducción inválido o vencido."},403);
        const payload=await env.GOOGLE_OAUTH_STORE?.get("xuper-iptv-ticket:"+ticket,"json");
        if(!payload) return json({error:"El enlace de reproducción venció."},410);
        const encrypted=await env.GOOGLE_OAUTH_STORE.get("xuper-iptv-accounts:v1");
        if(!encrypted) return json({error:"No hay cuentas privadas guardadas."},404);
        const decoded=await decryptGoogleToken(encrypted,env);
        const stored=decoded?JSON.parse(decoded):null;
        const account=(Array.isArray(stored?.accounts)?stored.accounts:[]).find(x=>String(x.id)===String(payload.accountId));
        if(!account||!isSafeIptvServer(account.server)) return json({error:"La cuenta privada ya no está disponible."},404);
        if(!["movie","series","live"].includes(payload.type)||!/^\d{1,20}$/.test(String(payload.id||""))) return json({error:"Solicitud de reproducción inválida."},400);
        const folder=payload.type==="movie"?"movie":payload.type==="series"?"series":"live";
        const ext=String(payload.ext||"mp4").replace(/[^a-z0-9]/gi,"").slice(0,8)||"mp4";
        const target=new URL(folder+"/"+encodeURIComponent(account.username)+"/"+encodeURIComponent(account.password)+"/"+encodeURIComponent(String(payload.id))+"."+ext,String(account.server).replace(/\/+$/,"")+"/");
        const h=new Headers({Accept:request.headers.get("Accept")||"*/*"});
        if(request.headers.get("Range"))h.set("Range",request.headers.get("Range"));
        let upstream;
        try{upstream=await fetchWithTimeout(target.href,{headers:h,redirect:"error"},30000);}
        catch{return json({error:"El proveedor no pudo abrir este contenido."},502);}
        if(!upstream.ok&&upstream.status!==206)return json({error:"El proveedor respondió HTTP "+upstream.status+"."},502);
        const headers=new Headers(corsHeaders);
        for(const k of ["Content-Type","Content-Length","Content-Range","Accept-Ranges","Last-Modified"])if(upstream.headers.get(k))headers.set(k,upstream.headers.get(k));
        headers.set("Cache-Control","private, no-store");
        return new Response(upstream.body,{status:upstream.status,headers});
      }
      const xuperIptvRoute = ["/xupertv/accounts","/xupertv/manual","/xupertv/playlist","/xupertv/catalog","/xupertv/detail","/xupertv/ticket"].includes(url.pathname);
      if (xuperIptvRoute) {
        const session = await getUser(request, env);
        if (!session || !session.user?.id || session.user.is_anonymous) {
          return json({ error: "Iniciá sesión en MediaChafa para acceder a tus listas privadas." }, 401);
        }
        if (!await isOwner(session, env)) {
          return json({ error: "El catálogo IPTV privado solo está disponible para la cuenta dueña." }, 403);
        }
        if (!env.GOOGLE_OAUTH_STORE || !env.GOOGLE_TOKEN_ENCRYPTION_KEY) {
          return json({ error: "El almacenamiento cifrado privado no está configurado." }, 503);
        }
        const storeKey = "xuper-iptv-accounts:v1";
        if (url.pathname === "/xupertv/manual") {
          if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
          const input = await request.json().catch(() => null);
          const server = normalizeXtreamServer(input?.server);
          const username = String(input?.username || "").trim();
          const password = String(input?.password || "");
          if (!server) {
            return json({ error: "Ingresá la dirección del servidor de esta cuenta (el host que aparece en su enlace Xtream)." }, 400);
          }
          if (!username || !password || username.length > 200 || password.length > 300) {
            return json({ error: "Ingresá un usuario y una contraseña válidos." }, 400);
          }
          const checkUrl = new URL("player_api.php", server.replace(/\/+$/, "") + "/");
          checkUrl.searchParams.set("username", username);
          checkUrl.searchParams.set("password", password);
          let checkResponse;
          try {
            checkResponse = await fetchWithTimeout(checkUrl.href, {
              headers: { Accept: "application/json" },
              redirect: "error"
            }, 12000);
          } catch {
            return json({ error: "No se pudo conectar con el servidor de esta cuenta. Revisá el host y el puerto del enlace Xtream." }, 502);
          }
          if (!checkResponse.ok) {
            return json({ error: "El servidor IPTV respondió HTTP " + checkResponse.status + " al verificar la cuenta." }, 502);
          }
          const accountInfo = await checkResponse.json().catch(() => null);
          const userInfo = accountInfo && accountInfo.user_info;
          if (!userInfo || String(userInfo.auth) !== "1") {
            return json({ error: "El usuario o la contraseña no son válidos en el servidor principal configurado." }, 401);
          }
          const status = String(userInfo.status || "").trim().toLowerCase();
          if (status && !["active", "trial"].includes(status)) {
            return json({ error: "El proveedor informa que esta cuenta no está activa." }, 401);
          }
          const expiresAt = Number(userInfo.exp_date || 0);
          if (Number.isFinite(expiresAt) && expiresAt > 0 && expiresAt * 1000 <= Date.now()) {
            return json({ error: "La suscripción de esta cuenta está vencida." }, 401);
          }
          const existingEncrypted = await env.GOOGLE_OAUTH_STORE.get(storeKey);
          let accounts = [];
          if (existingEncrypted) {
            try {
              const decrypted = await decryptGoogleToken(existingEncrypted, env);
              const stored = decrypted ? JSON.parse(decrypted) : null;
              accounts = Array.isArray(stored?.accounts) ? stored.accounts.slice(0, 500) : [];
            } catch {
              return json({ error: "No se pudo leer el catálogo privado anterior; no se modificó." }, 500);
            }
          }
          const fingerprint = server.toLowerCase() + "\n" + username + "\n" + password;
          const duplicate = accounts.find(item =>
            String(item.server || "").toLowerCase() + "\n" + String(item.username || "") + "\n" + String(item.password || "") === fingerprint
          );
          let account = duplicate || null;
          if (!account) {
            if (accounts.length >= 500) return json({ error: "El catálogo llegó al máximo de 500 cuentas." }, 409);
            account = {
              id: "iptv-" + crypto.randomUUID(),
              label: "Cuenta manual · " + new URL(server).hostname,
              server,
              username,
              password
            };
            accounts.push(account);
            const encrypted = await encryptGoogleToken(JSON.stringify({
              version: 1,
              accounts,
              importedAt: new Date().toISOString()
            }), env);
            await env.GOOGLE_OAUTH_STORE.put(storeKey, encrypted);
          }
          return json({
            ok: true,
            duplicate: Boolean(duplicate),
            added: duplicate ? 0 : 1,
            total: accounts.length,
            accounts: accounts.map(item => ({ id: String(item.id || ""), label: String(item.label || "Cuenta") }))
          });
        }
        if (url.pathname === "/xupertv/accounts" && request.method === "POST") {
          const rawText = await request.text();
          if (!rawText.trim() || rawText.length > 2 * 1024 * 1024) {
            return json({ error: "El TXT está vacío o supera el límite de 2 MB." }, 413);
          }
          const encryptedExisting = await env.GOOGLE_OAUTH_STORE.get(storeKey);
          let existingAccounts = [];
          if (encryptedExisting) {
            try {
              const decryptedExisting = await decryptGoogleToken(encryptedExisting, env);
              const existingStore = decryptedExisting ? JSON.parse(decryptedExisting) : null;
              existingAccounts = Array.isArray(existingStore?.accounts) ? existingStore.accounts : [];
            } catch {
              return json({ error: "No se pudo leer el catálogo privado anterior; no se modificó ni se reemplazó." }, 500);
            }
          }
          const accounts = existingAccounts.slice(0, 500);
          const unique = new Set(accounts.map(item =>
            String(item.server || "").toLowerCase() + "\n" + String(item.username || "") + "\n" + String(item.password || "")
          ));
          const candidates = rawText.match(/https?:\/\/[^\s"'<>]+/gi) || [];
          let duplicates = 0;
          let rejected = 0;
          let imported = 0;
          for (const candidate of candidates) {
            const clean = candidate.replace(/[),;\]}]+$/g, "");
            const parsed = parseXtreamAccountUrl(clean);
            if (!parsed) { rejected++; continue; }
            if (unique.has(parsed.fingerprint)) { duplicates++; continue; }
            if (accounts.length >= 500) break;
            unique.add(parsed.fingerprint);
            const number = accounts.length + 1;
            accounts.push({
              id: "iptv-" + crypto.randomUUID(),
              label: "Cuenta " + String(number).padStart(3, "0") + " · " + parsed.hostname,
              server: parsed.server,
              username: parsed.username,
              password: parsed.password,
            });
            imported++;
          }
          if (!imported && !duplicates) {
            return json({
              error: "No se encontró ningún enlace Xtream válido. El TXT debe incluir URL de servidor/get.php?username=…&password=… usando HTTP o HTTPS.",
              rejected
            }, 400);
          }
          if (imported) {
            const encrypted = await encryptGoogleToken(JSON.stringify({
              version: 1, accounts, importedAt: new Date().toISOString()
            }), env);
            await env.GOOGLE_OAUTH_STORE.put(storeKey, encrypted);
          }
          return json({
            ok: true,
            imported,
            added: imported,
            duplicates,
            rejected,
            total: accounts.length,
            accounts: accounts.map(item => ({ id: item.id, label: item.label })),
          });
        }
        if (url.pathname === "/xupertv/accounts" && request.method !== "GET") {
          return json({ error: "Método no permitido." }, 405);
        }
        if (url.pathname === "/xupertv/playlist" && request.method !== "GET") {
          return json({ error: "Método no permitido." }, 405);
        }
        const encryptedAccounts = await env.GOOGLE_OAUTH_STORE.get(storeKey);
        if (!encryptedAccounts) return json({ error: "Todavía no hay cuentas IPTV cargadas. Importá tu TXT privado desde XuperTV." }, 404);
        let accountStore;
        try {
          const decrypted = await decryptGoogleToken(encryptedAccounts, env);
          accountStore = decrypted ? JSON.parse(decrypted) : null;
        } catch {
          return json({ error: "No se pudo descifrar el catálogo IPTV privado." }, 500);
        }

        const accounts = Array.isArray(accountStore?.accounts) ? accountStore.accounts : [];
        if (!accounts.length) return json({ error: "El catálogo IPTV privado está vacío." }, 404);
        if (url.pathname === "/xupertv/catalog") {
          if (request.method !== "GET") return json({error:"Método no permitido."},405);
          const force = url.searchParams.get("refresh") === "1";
          const offset = Math.max(0, Math.min(accounts.length, Number(url.searchParams.get("offset") || 0)));
          const batch = accounts.slice(offset, offset + 4);
          const rows = await xtreamPool(batch, 4, async account => {
            if (!account?.id || !isSafeIptvServer(account.server)) throw new Error("Servidor no válido");
            const key = "xuper-iptv-catalog:v1:" + String(account.id);
            if (!force) {
              const saved = await env.GOOGLE_OAUTH_STORE.get(key);
              if (saved) try {
                const decoded = await decryptGoogleToken(saved, env);
                const value = decoded ? JSON.parse(decoded) : null;
                if (value && value.accountId === String(account.id)) return value;
              } catch {}
            }
            const a = await Promise.all([
              xtreamAction(account,"get_vod_categories"), xtreamAction(account,"get_vod_streams"),
              xtreamAction(account,"get_series_categories"), xtreamAction(account,"get_series"),
              xtreamAction(account,"get_live_categories").catch(()=>[]), xtreamAction(account,"get_live_streams").catch(()=>[])
            ]);
            const value = {accountId:String(account.id),label:String(account.label||"Cuenta"),
              movieCategories:Array.isArray(a[0])?a[0]:[], movies:Array.isArray(a[1])?a[1].slice(0,4000):[],
              seriesCategories:Array.isArray(a[2])?a[2]:[], series:Array.isArray(a[3])?a[3].slice(0,2500):[],
              liveCategories:Array.isArray(a[4])?a[4]:[], live:Array.isArray(a[5])?a[5].slice(0,1500):[]};
            try { await env.GOOGLE_OAUTH_STORE.put(key, await encryptGoogleToken(JSON.stringify(value),env), {expirationTtl:1800}); } catch {}
            return value;
          });
          const good=rows.filter(x=>x&&!x.error);
          const flat=k=>good.flatMap(c=>(c[k]||[]).map(x=>({...stripXtreamSecrets(x),accountId:c.accountId,accountLabel:c.label})));
          return json({totalAccounts:accounts.length,offset,nextOffset:offset+batch.length<accounts.length?offset+batch.length:null,successfulAccounts:good.length,failedAccounts:rows.length-good.length,
            movies:flat("movies"),series:flat("series"),live:flat("live"),
            categories:{movies:flat("movieCategories"),series:flat("seriesCategories"),live:flat("liveCategories")}},
            200,{"Cache-Control":"private, no-store"});
        }
        if (url.pathname === "/xupertv/detail" || url.pathname === "/xupertv/ticket") {
          if (request.method !== "GET") return json({error:"Método no permitido."},405);
          const aid=String(url.searchParams.get("account")||"");
          const account=accounts.find(x=>String(x.id)===aid);
          if (!account || !isSafeIptvServer(account.server)) return json({error:"Cuenta privada no encontrada."},404);
          const type=String(url.searchParams.get("type")||"");
          const id=String(url.searchParams.get("id")||"");
          if (!/^\\d{1,20}$/.test(id)) return json({error:"Identificador inválido."},400);
          if (url.pathname === "/xupertv/detail") {
            if (type!=="movie"&&type!=="series") return json({error:"Tipo inválido."},400);
            return json(stripXtreamSecrets(await xtreamAction(account,type==="series"?"get_series_info":"get_vod_info",
              type==="series"?{series_id:id}:{vod_id:id})),200,{"Cache-Control":"private, no-store"});
          }

          if (url.pathname === "/xupertv/ticket") {
            if (!["movie","series","live"].includes(type)) return json({error:"Tipo de reproducción inválido."},400);
            const ext=String(url.searchParams.get("ext")||(type==="live"?"ts":"mp4")).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8)||"mp4";
            const ticket=crypto.randomUUID()+crypto.randomUUID().replace(/-/g,"");
            await env.GOOGLE_OAUTH_STORE.put("xuper-iptv-ticket:"+ticket,JSON.stringify({accountId:String(account.id),type,id,ext}),{expirationTtl:21600});
            return json({url:"https://mediachafa-storage.nxmollpy.workers.dev/xupertv/stream?ticket="+encodeURIComponent(ticket)});
          }
          if (!["movie","series","live"].includes(type)) return json({error:"Tipo inválido."},400);
          const ext=String(url.searchParams.get("ext")||(type==="live"?"ts":"mp4")).toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,8)||"mp4";
          const folder=type==="movie"?"movie":type==="series"?"series":"live";
          const target=new URL(folder+"/"+encodeURIComponent(account.username)+"/"+encodeURIComponent(account.password)+"/"+encodeURIComponent(id)+"."+ext,String(account.server).replace(/\/+$/,"")+"/");
          const h=new Headers({Accept:request.headers.get("Accept")||"*/*"});
          if(request.headers.get("Range"))h.set("Range",request.headers.get("Range"));
          let upstream;
          try { upstream=await fetchWithTimeout(target.href,{headers:h,redirect:"error"},30000); }
          catch { return json({error:"El proveedor no pudo abrir el contenido."},502); }
          if(!upstream.ok&&upstream.status!==206)return json({error:"El proveedor respondió HTTP "+upstream.status+"."},502);
          const headers=new Headers(corsHeaders);
          for(const k of ["Content-Type","Content-Length","Content-Range","Accept-Ranges"])if(upstream.headers.get(k))headers.set(k,upstream.headers.get(k));
          headers.set("Cache-Control","private, no-store");
          return new Response(upstream.body,{status:upstream.status,headers});
        }
        if (url.pathname === "/xupertv/accounts") {
          return json({
            accounts: accounts.map(item => ({ id: String(item.id || ""), label: String(item.label || "Cuenta") })),
            total: accounts.length,
            importedAt: accountStore?.importedAt || null,
          });
        }
        const accountId = String(url.searchParams.get("account") || "");
        const account = accounts.find(item => String(item.id) === accountId);
        if (!account) return json({ error: "La cuenta seleccionada no existe." }, 404);
        let server;
        try { server = new URL(String(account.server || "")); }
        catch { return json({ error: "La dirección del proveedor no es válida." }, 400); }
        if (!isSafeIptvServer(server)) {
          return json({ error: "El servidor guardado no es una dirección pública HTTP o HTTPS válida." }, 400);
        }
        const playlistUrl = new URL("get.php", server.href.replace(/\/?$/, "/"));
        playlistUrl.searchParams.set("username", String(account.username || ""));
        playlistUrl.searchParams.set("password", String(account.password || ""));
        playlistUrl.searchParams.set("type", "m3u_plus");
        let upstream;
        try {
          upstream = await fetchWithTimeout(playlistUrl.href, {
            headers: { Accept: "application/vnd.apple.mpegurl, audio/x-mpegurl, text/plain, */*;q=0.5" },
            redirect: "error",
          }, 30000);
        } catch {
          return json({ error: "No se pudo conectar con el proveedor de la cuenta seleccionada." }, 502);
        }
        if (!upstream.ok) return json({ error: "El proveedor respondió con un error HTTP " + upstream.status + "." }, 502);
        const contentType = upstream.headers.get("Content-Type") || "application/vnd.apple.mpegurl; charset=utf-8";
        return new Response(upstream.body, {
          status: 200,
          headers: {
            ...corsHeaders,
            "Content-Type": contentType,
            "Cache-Control": "private, no-store, max-age=0",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
          },
        });
      }

      const migrationResponse = await handleDriveMigrationRoutes(request, env, url);
      if (migrationResponse) return migrationResponse;

      const downloaderMatch = url.pathname.match(/^\/downloader\/resolve\/(\d{3,12})$/);
      if (downloaderMatch && request.method === "GET") {
        const code = downloaderMatch[1];
        let upstreamUrl = "https://go.aftvnews.com/" + code;
        try {
          for (let hop = 0; hop < 4; hop++) {
            const upstream = await fetchWithTimeout(upstreamUrl, {
              method: "GET",
              redirect: "manual",
              headers: { "User-Agent": "Mozilla/5.0 (compatible; MediaChafaDownloader/1.0)", "Accept": "text/html,application/xhtml+xml,*/*;q=0.8" }
            }, 12000);
            const location = upstream.headers.get("Location");
            if (location) {
              let nextUrl;
              try { nextUrl = new URL(location, upstreamUrl); } catch { return json({ ok: false, error: "AFTVnews devolvió una redirección inválida." }, 502); }
              if (!["http:", "https:"].includes(nextUrl.protocol) || nextUrl.username || nextUrl.password) {
                return json({ ok: false, error: "AFTVnews devolvió un destino no compatible." }, 502);
              }
              if (!isAftvnewsHost(nextUrl.hostname)) {
                return json({ ok: true, code, destinationUrl: nextUrl.href, sourceUrl: "https://go.aftvnews.com/" + code });
              }
              upstreamUrl = nextUrl.href;
              continue;
            }
            if (!upstream.ok) {
              return json({ ok: false, error: upstream.status === 404 ? "Ese código no existe o fue desactivado en AFTVnews." : "AFTVnews respondió con el error " + upstream.status + "." }, upstream.status === 404 ? 404 : 502);
            }
            const contentType = upstream.headers.get("Content-Type") || "";
            if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
              return json({ ok: false, error: "AFTVnews no devolvió una página de destino reconocible para ese código." }, 502);
            }
            const html = await upstream.text();
            const destinationUrl = extractAftvDestination(html, upstreamUrl);
            if (destinationUrl) {
              return json({ ok: true, code, destinationUrl, sourceUrl: "https://go.aftvnews.com/" + code });
            }
            return json({ ok: false, error: "No se pudo leer el destino. El código puede ser inválido, estar desactivado o usar un formato que AFTVnews no muestra." }, 404);
          }
          return json({ ok: false, error: "AFTVnews realizó demasiadas redirecciones para este código." }, 502);
        } catch (error) {
          const message = error instanceof Error ? error.message : "No se pudo conectar con AFTVnews.";
          return json({ ok: false, error: message }, 502);
        }
      }


      // Every registered MediaChafa account can read the shared TXT catalogs.
      // Full TXT replacement stays owner-only; account removal requires a valid
      // registered account and an exact, unique full-block match.
      function hasAccountsAiServiceAccess(request, env) {
        const expected = String(env.ACCOUNTS_AI_SECRET || "");
        const supplied = String(request.headers.get("X-MediaChafa-Accounts-Service") || "");
        return Boolean(expected && supplied && safeEqual(expected, supplied));
      }
      const accountNoteProviders = ["crunchyroll", "netflix", "hbomax", "primevideo", "paramountplus"];
      const isAccountNoteRoute = url.pathname.startsWith("/accounts/");
      if (url.pathname === "/accounts" && request.method === "GET") {
        const serviceAccess = hasAccountsAiServiceAccess(request, env);
        const session = serviceAccess ? null : await getUser(request, env);
        if (!serviceAccess && !session) return json({ error: "Iniciá sesión para ver las cuentas compartidas." }, 401);
        if (!serviceAccess && (!session.user?.id || session.user.is_anonymous)) return json({ error: "Usá una cuenta registrada de MediaChafa para consultar Cuentas." }, 403);
        // The AI service reads only after independently validating the registered chat user.
        // Direct browser sessions remain available to every registered MediaChafa account.
        const owner = serviceAccess ? false : await isOwner(session, env);
        if (!env.GOOGLE_OAUTH_STORE) return json({ error: "El almacenamiento de Cuentas no está configurado." }, 503);
        const pairs = await Promise.all(accountNoteProviders.map(async provider => {
          const stored = await env.GOOGLE_OAUTH_STORE.get("xuper-account-note:" + provider, "json");
          return [provider, stored && typeof stored.text === "string" ? stored : { text: "", updatedAt: null }];
        }));
        return json({ accounts: Object.fromEntries(pairs), canEdit: owner, canRemove: true });
      }
      if (isAccountNoteRoute && request.method === "POST") {
        const serviceAccess = hasAccountsAiServiceAccess(request, env);
        const session = serviceAccess ? null : await getUser(request, env);
        if (!serviceAccess && !session) return json({ error: "Iniciá sesión para pedir que Gemini retire una cuenta." }, 401);
        if (!serviceAccess && (!session.user?.id || session.user.is_anonymous)) {
          return json({ error: "Usá una cuenta registrada de MediaChafa para pedir retiros a Gemini." }, 403);
        }
        // The AI service may request one exact entry removal only after authenticating its chat user.
        if (!env.GOOGLE_OAUTH_STORE) return json({ error: "El almacenamiento de Cuentas no está configurado." }, 503);
        const segments = url.pathname.split("/").filter(Boolean);
        const provider = segments.length === 3 && segments[2] === "remove" ? segments[1] : "";
        if (!accountNoteProviders.includes(provider)) return json({ error: "Servicio no válido." }, 404);
        const input = await request.json().catch(() => null);
        if (!input || typeof input.entry !== "string") return json({ error: "No se recibió una cuenta válida para retirar." }, 400);
        const candidate = input.entry.replace(/\r\n/g, "\n").trim();
        if (!candidate || candidate.length > 5000) return json({ error: "La entrada a retirar está vacía o es demasiado larga." }, 400);
        const emailCount = (candidate.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || []).length;
        if (emailCount > 1) return json({ error: "La solicitud contiene más de una cuenta. Gemini solo puede retirar una entrada por vez." }, 400);

        const stored = await env.GOOGLE_OAUTH_STORE.get("xuper-account-note:" + provider, "json");
        const source = String(stored && typeof stored.text === "string" ? stored.text : "").replace(/\r\n/g, "\n");
        const start = source.indexOf(candidate);
        if (start < 0 || source.indexOf(candidate, start + candidate.length) >= 0) {
          return json({ error: "No encontré una coincidencia única y exacta en el TXT. No se borró nada." }, 409);
        }
        const before = source.slice(0, start);
        const after = source.slice(start + candidate.length);
        const startsAtRecord = !before.trim() || /\n[ \t]*\n$/.test(before);
        const endsAtRecord = !after.trim() || /^\n[ \t]*\n/.test(after);
        let updatedText = "";
        if (startsAtRecord && endsAtRecord) {
          // Standard format: each account is a complete block separated by a blank line.
          const left = before.replace(/\n[ \t]*\n$/, "").trimEnd();
          const right = after.replace(/^\n[ \t]*\n/, "").trimStart();
          const remaining = [left, right].filter(Boolean).join("\n\n");
          updatedText = remaining ? remaining + (/\n$/.test(source) ? "\n" : "") : "";
        } else {
          // Legacy list format: one complete account per line, with no blank lines.
          // Accept only an exact, unique whole line containing exactly one email.
          const lineStart = source.lastIndexOf("\n", Math.max(0, start - 1)) + 1;
          const nextNewline = source.indexOf("\n", start + candidate.length);
          const lineEnd = nextNewline < 0 ? source.length : nextNewline;
          const wholeLine = source.slice(lineStart, lineEnd).trim();
          const candidateEmails = candidate.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
          if (wholeLine !== candidate || candidateEmails.length !== 1) {
            return json({ error: "La entrada no coincide con un bloque o una línea completa del TXT. No se borró nada." }, 409);
          }
          const prefix = source.slice(0, lineStart);
          const suffix = nextNewline < 0 ? "" : source.slice(nextNewline + 1);
          updatedText = prefix + suffix;
        }
        const note = { text: updatedText, updatedAt: new Date().toISOString() };
        await env.GOOGLE_OAUTH_STORE.put("xuper-account-note:" + provider, JSON.stringify(note));
        return json({ ok: true, provider, note, removed: true });
      }
      if (isAccountNoteRoute && request.method === "PUT") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para editar estas notas." }, 401);
        if (!await isOwner(session, env)) return json({ error: "Solo la cuenta dueña nxmollpy puede editar los archivos de Cuentas." }, 403);
        if (!env.GOOGLE_OAUTH_STORE) return json({ error: "El almacenamiento de Cuentas no está configurado." }, 503);
        const provider = url.pathname.slice("/accounts/".length);
        if (!accountNoteProviders.includes(provider)) return json({ error: "Servicio no válido." }, 404);
        const input = await request.json().catch(() => null);
        if (!input || typeof input.text !== "string") return json({ error: "El contenido del archivo no es válido." }, 400);
        if (input.text.length > 15000) return json({ error: "El archivo no puede superar los 15.000 caracteres." }, 413);
        const note = { text: input.text, updatedAt: new Date().toISOString() };
        await env.GOOGLE_OAUTH_STORE.put("xuper-account-note:" + provider, JSON.stringify(note));
        return json({ ok: true, provider, note });
      }

      if (url.pathname === "/health" && request.method === "GET") {
        return json({ ok: true, storage: Boolean(env.MEDIA_BUCKET), configured: Boolean(env.SUPABASE_URL && env.SUPABASE_PUBLISHABLE_KEY && env.OWNER_USER_ID && env.SHARE_SIGNING_SECRET), googleConfigured: Boolean(env.GOOGLE_CLIENT_SECRET && env.GOOGLE_TOKEN_ENCRYPTION_KEY && env.GOOGLE_OAUTH_STORE) });
      }

      if (url.pathname === "/google/connect" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión y conectá Drive de nuevo." }, 401);
        if (!await isOwner(session, env)) return json({ error: "Solo el dueño puede conectar Google Drive." }, 403);
        if (!env.GOOGLE_CLIENT_SECRET || !env.GOOGLE_TOKEN_ENCRYPTION_KEY || !env.GOOGLE_OAUTH_STORE) return json({ error: "Falta configurar el almacenamiento seguro de Google Drive." }, 503);
        const stateBytes = crypto.getRandomValues(new Uint8Array(32));
        const state = bytesToBase64(stateBytes).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
        await env.GOOGLE_OAUTH_STORE.put(`state:${state}`, session.user.id, { expirationTtl: 600 });
        const connectInput = await request.json().catch(() => ({}));
        if (connectInput.switchAccount === true) await env.GOOGLE_OAUTH_STORE.put(`drive-switch:${session.user.id}`, JSON.stringify({ deleteOriginals: connectInput.deleteOriginals !== false, requestedAt: Date.now() }), { expirationTtl: 1800 });
        const authorize = new URL("https://accounts.google.com/o/oauth2/v2/auth");
        authorize.search = new URLSearchParams({ client_id: env.GOOGLE_CLIENT_ID, redirect_uri: GOOGLE_REDIRECT_URI, response_type: "code", scope: GOOGLE_SCOPE, access_type: "offline", prompt: "select_account consent", include_granted_scopes: "true", state }).toString();
        return json({ url: authorize.toString() });
      }

      if (url.pathname === "/google/callback" && request.method === "GET") {
        const state = url.searchParams.get("state") || "";
        const code = url.searchParams.get("code") || "";
        if (url.searchParams.has("error")) return new Response("La autorización de Google fue cancelada. Podés cerrar esta ventana.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        if (!/^[A-Za-z0-9_-]{40,60}$/.test(state) || !code) return new Response("No se pudo validar la autorización. Volvé a intentarlo desde MediaChafa.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const ownerId = await env.GOOGLE_OAUTH_STORE.get(`state:${state}`);
        await env.GOOGLE_OAUTH_STORE.delete(`state:${state}`);
        if (!ownerId || ownerId !== env.OWNER_USER_ID) return new Response("El inicio de sesión expiró. Volvé a intentarlo desde MediaChafa.", { status: 400, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const tokenResponse = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ code, client_id: env.GOOGLE_CLIENT_ID, client_secret: env.GOOGLE_CLIENT_SECRET, redirect_uri: GOOGLE_REDIRECT_URI, grant_type: "authorization_code" }) });
        const tokens = await tokenResponse.json().catch(() => ({}));
        if (!tokenResponse.ok || !tokens.access_token) return new Response("Google no pudo completar la conexión. Volvé a intentarlo desde MediaChafa.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const existing = await env.GOOGLE_OAUTH_STORE.get(`refresh:${ownerId}`);
        const switchRequest = await env.GOOGLE_OAUTH_STORE.get(`drive-switch:${ownerId}`, "json").catch(() => null);
        if (switchRequest && !tokens.refresh_token) return new Response("Google no entregó un permiso persistente para el Gmail nuevo. La cuenta anterior sigue conectada. Revocá el acceso de MediaChafa en el Gmail nuevo y volvé a intentar la migración.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        if (!tokens.refresh_token && !existing) return new Response("Google no entregó un permiso persistente. Revocá la conexión de MediaChafa en tu cuenta de Google y volvé a conectar.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        const newAccount = await driveAccountInfo(tokens.access_token).catch(() => null);
        if (switchRequest && existing && !newAccount) return new Response("No se pudo identificar el Gmail nuevo. La cuenta anterior sigue conectada; volvé a intentar.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        await env.GOOGLE_OAUTH_STORE.delete(`drive-switch:${ownerId}`);
        let switched = false;
        let previous = await previousDriveAccounts(env);
        if (existing && tokens.refresh_token && newAccount) {
          let oldAccount = await env.GOOGLE_OAUTH_STORE.get(`drive-account:${ownerId}`, "json").catch(() => null);
          if (!oldAccount) {
            try { oldAccount = await driveAccountInfo(await googleTokenFromRefresh(env, await decryptGoogleToken(existing, env))); }
            catch { oldAccount = null; }
          }
          if (!oldAccount && switchRequest) return new Response("No se pudo verificar la cuenta anterior. No se cambió el Gmail conectado. Volvé a intentarlo.", { status: 502, headers: { "Content-Type": "text/plain; charset=utf-8" } });
          if (oldAccount && !sameDriveAccount(oldAccount, newAccount)) {
            previous = previous.filter(entry => !sameDriveAccount(entry, oldAccount));
            previous.unshift({ ...oldAccount, refresh: existing, replacedAt: new Date().toISOString() });
            switched = true;
          }
        }
        if (newAccount) previous = previous.filter(entry => !sameDriveAccount(entry, newAccount));
        await savePreviousDriveAccounts(env, previous);
        if (tokens.refresh_token) await env.GOOGLE_OAUTH_STORE.put(`refresh:${ownerId}`, await encryptGoogleToken(tokens.refresh_token, env));
        if (newAccount) await env.GOOGLE_OAUTH_STORE.put(`drive-account:${ownerId}`, JSON.stringify(newAccount));
        if (switched) {
          await env.GOOGLE_OAUTH_STORE.put(`drive-migration:${ownerId}`, JSON.stringify({
            status: "pending", from: previous[0]?.email || null, to: newAccount.email || null,
            deleteOriginals: switchRequest ? switchRequest.deleteOriginals !== false : true,
            createdAt: new Date().toISOString(), items: [], index: 0, current: null, movedBytes: 0, totalBytes: 0, updatedAt: Date.now(),
          }));
        }
        return Response.redirect(`https://mediachafa-transfer.pages.dev/?drive=connected${switched ? "&migrate=1" : ""}`, 302);
      }

      if (url.pathname === "/google/status" && request.method === "GET") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión." }, 401);
        if (!await isOwner(session, env) && !await isRegisteredCollaborator(session, env)) return json({ error: "No tenés permiso para usar el Drive compartido." }, 403);
        const connected = Boolean(await env.GOOGLE_OAUTH_STORE?.get(`refresh:${env.OWNER_USER_ID}`));
        if (!connected) return json({ configured: Boolean(env.GOOGLE_CLIENT_SECRET && env.GOOGLE_OAUTH_STORE), connected: false });
        // Collaborators use the owner's connected Drive, so expose its quota to
        // them as well. The quota describes the shared Google account pool.
        const accessToken = await googleAccessToken(env);
        let quota = null;
        try { quota = await googleQuota(env, accessToken); }
        catch (error) { console.warn("Google Drive quota lookup failed", error instanceof Error ? error.message : "unknown error"); }
        const owner = await isOwner(session, env);
        const account = await currentDriveAccount(env, accessToken).catch(() => null);
        const previousAccounts = owner ? (await previousDriveAccounts(env)).map(({ email, name, replacedAt }) => ({ email, name, replacedAt })) : [];
        const migration = owner ? publicMigration(await loadMigration(env)) : null;
        return json({ configured: true, connected: true, quota, account: account ? { email: account.email, name: account.name } : null, previousAccounts, migration });
      }

      if (url.pathname === "/transfer" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión para transferir." }, 401);
        if (!await canTransfer(session, env)) return json({ error: "Solo el dueño y los colaboradores habilitados pueden transferir archivos." }, 403);
        if (!await env.GOOGLE_OAUTH_STORE?.get(`refresh:${env.OWNER_USER_ID}`)) return json({ error: "Conectá Google Drive antes de transferir archivos." }, 409);
        const input = await request.json().catch(() => ({}));
        const fileId = typeof input.fileId === "string" ? input.fileId : "";
        const target = input.target;
        const requestId = typeof input.requestId === "string" && /^[0-9a-f-]{36}$/i.test(input.requestId) ? input.requestId : null;
        if (!fileId || fileId.length > 100 || !["google", "r2"].includes(target)) return json({ error: "Archivo o destino inválido." }, 400);
        const requestKey = requestId ? `transfer-start:${session.user.id}:${requestId}` : null;
        if (requestKey) {
          const priorId = await env.GOOGLE_OAUTH_STORE.get(requestKey);
          if (priorId) return json({ transferId: priorId, status: "running" }, 202);
        }
        const record = await getMediaFile(fileId, session, env);
        if (!record) return json({ error: "El archivo no existe en la biblioteca." }, 404);
        const source = String(record.storage_path || "").startsWith("gdrive://") ? "google" : "r2";
        if (source === target) return json({ error: "El archivo ya está guardado en ese servicio." }, 409);
        const transferId = crypto.randomUUID();
        if (target === "google") {
          await startGoogleTransfer(transferId, record, session, env);
          if (requestKey) await env.GOOGLE_OAUTH_STORE.put(requestKey, transferId, { expirationTtl: 24 * 60 * 60 });
          return json({ transferId, status: "running" }, 202);
        }
        const initial = { userId: session.user.id, fileId, fileName: record.file_name, size: Number(record.size_bytes), done: 0, status: "running", phase: "Preparando transferencia", source, target };
        await saveTransfer(env, transferId, initial);
        ctx.waitUntil(runStorageTransfer(transferId, record, target, session, env));
        return json({ transferId, status: "running" }, 202);
      }

      if (url.pathname === "/transfer/step" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión para transferir." }, 401);
        if (!await canTransfer(session, env)) return json({ error: "No tenés permiso para transferir archivos." }, 403);
        const id = url.searchParams.get("id") || "";
        if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Transferencia inválida." }, 400);
        const state = await env.GOOGLE_OAUTH_STORE.get(`transfer:${id}`, "json");
        if (!state || state.userId !== session.user.id) return json({ error: "Transferencia no encontrada." }, 404);
        try {
          await advanceGoogleTransfer(id, state, session, env);
          return json({ transferId: id, ...publicTransferState(state) });
        } catch (error) {
          const message = error instanceof Error ? error.message : "No se pudo avanzar la transferencia.";
          const retryable = /conexión se interrumpió|podés reintentar|NetworkError|fetch failed/i.test(message);
          if (!retryable) { state.status = "error"; state.phase = "Transferencia interrumpida"; state.error = message; delete state.uploadUrl; delete state.sourcePath; delete state.contentType; await saveTransfer(env, id, state); }
          return json({ transferId: id, ...publicTransferState(state), retryable }, retryable ? 503 : 502);
        }
      }

      if (url.pathname === "/transfer/status" && request.method === "GET") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "La sesión venció. Volvé a iniciar sesión para consultar la transferencia." }, 401);
        if (!await canTransfer(session, env)) return json({ error: "No tenés permiso para consultar estas transferencias." }, 403);
        const id = url.searchParams.get("id") || "";
        if (!/^[0-9a-f-]{36}$/i.test(id)) return json({ error: "Transferencia inválida." }, 400);
        const state = await env.GOOGLE_OAUTH_STORE.get(`transfer:${id}`, "json");
        if (!state || state.userId !== session.user.id) return json({ error: "Transferencia no encontrada." }, 404);
        return json({ transferId: id, ...publicTransferState(state) });
      }

      if (url.pathname === "/google/upload-session" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const input = await request.json().catch(() => ({}));
        const name = typeof input.name === "string" ? input.name.trim().slice(0, 240) : "";
        const size = Number(input.size);
        const contentType = typeof input.contentType === "string" ? input.contentType.slice(0, 160) : "application/octet-stream";
        if (!name || !Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES) return json({ error: "Nombre o tamaño de archivo inválido." }, 400);
        const accessToken = await googleAccessToken(env);
        if (!accessToken) return json({ error: "Google Drive todavía no está conectado por el dueño." }, 409);
        const response = await fetchWithTimeout("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name,size,mimeType", { method: "POST", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": contentType, "X-Upload-Content-Length": String(size) }, body: JSON.stringify({ name, mimeType: contentType }) }, 20000);
        if (!response.ok || !response.headers.get("Location")) {
          const failure = await response.json().catch(() => ({}));
          const reason = failure.error?.message || failure.error_description || `HTTP ${response.status}`;
          console.error("Google Drive resumable session rejected", response.status, reason);
          return json({ error: `Google Drive no pudo iniciar la subida: ${reason}` }, 502);
        }
        const uploadId = crypto.randomUUID();
        const uploadState = JSON.stringify({ url: response.headers.get("Location"), userId: session.user.id, size, contentType });
        await env.GOOGLE_OAUTH_STORE.put(`upload:${uploadId}`, await encryptGoogleToken(uploadState, env), { expirationTtl: 7 * 24 * 60 * 60 });
        return json({ uploadId, partSize: 8 * 1024 * 1024, expiresIn: 7 * 24 * 60 * 60 });
      }

      if (url.pathname === "/google/upload-part" && request.method === "PUT") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const uploadId = url.searchParams.get("id") || "";
        const probe=url.searchParams.get("probe")==="1";
        const start = Number(url.searchParams.get("start")), end = Number(url.searchParams.get("end")), total = Number(url.searchParams.get("total"));
        if (!/^[0-9a-f-]{36}$/i.test(uploadId) || !Number.isSafeInteger(total) || total<=0 || (!probe&&(!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || end < start || end >= total || end - start + 1 > 8 * 1024 * 1024))) return json({ error: "Parte de subida inválida." }, 400);
        const rawState = await env.GOOGLE_OAUTH_STORE.get(`upload:${uploadId}`);
        if (!rawState) return json({ error: "La sesión de subida expiró. Iniciá la subida nuevamente." }, 410);
        const state = JSON.parse(await decryptGoogleToken(rawState, env));
        if (state.userId !== session.user.id || state.size !== total) return json({ error: "La sesión de subida no pertenece a este usuario o archivo." }, 403);
        const accessToken = await googleAccessToken(env);
        if (!accessToken) return json({ error: "Google Drive todavía no está conectado por el dueño." }, 409);
        const bytes = probe ? new ArrayBuffer(0) : await request.arrayBuffer();
        if (!probe&&bytes.byteLength !== end - start + 1) return json({ error: "El tamaño de la parte no coincide." }, 400);
        const response = await fetchWithTimeout(state.url, { method: "PUT", headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": state.contentType, "Content-Length": String(bytes.byteLength), "Content-Range": probe?`bytes */${total}`:`bytes ${start}-${end}/${total}` }, body: bytes }, 120000);
        if (response.status === 308) {
          const last=response.headers.get("Range")?.match(/bytes=0-(\d+)/i)?.[1];
          return json({ ok:true, complete:false, next:last?Number(last)+1:0 });
        }
        if (response.status !== 200 && response.status !== 201) {
          const failure = await response.json().catch(() => ({}));
          return json({ error: failure.error?.message || `Google Drive devolvió ${response.status}.`, retryable:response.status>=500||response.status===429 }, response.status>=500||response.status===429?503:502);
        }
        await env.GOOGLE_OAUTH_STORE.delete(`upload:${uploadId}`);
        const file = await response.json().catch(() => ({}));
        if (!file.id) return json({ error: "Google Drive finalizó, pero no devolvió el identificador del archivo." }, 502);
        return json({ ok: true, complete: true, file });
      }

      if (url.pathname === "/ps4/sign" && request.method === "POST") {
        if (!env.SHARE_SIGNING_SECRET) return json({ error: "El servicio de descargas no está configurado." }, 503);
        const input = await request.json().catch(() => ({}));
        const gameId = String(input.gameId || "");
        const game = await findPublicPs4Game(gameId, env);
        if (!game) return json({ error: "El juego no está disponible públicamente en el catálogo." }, 404);
        const id = googleIdFromPublicUrl(game.download_url);
        if (!id) return json({ error: "El enlace de Drive no contiene un archivo descargable válido." }, 400);
        const metadataLookup = await driveFileFetch(env, id, "fields=id,name,mimeType,size&supportsAllDrives=true");
        if (!metadataLookup.connected) return json({ error: "Google Drive no está conectado en MediaChafa." }, 503);
        const metadataResponse = metadataLookup.response;
        const metadata = await metadataResponse.json().catch(() => ({}));
        if (!metadataResponse.ok) return json({ error: metadata.error?.message || "MediaChafa no tiene acceso de lectura a ese archivo de Drive. Revisá que el enlace sea de un archivo de tu Drive conectado." }, metadataResponse.status === 404 ? 404 : 502);
        const fileName = String(metadata.name || game.title || "descarga").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").slice(0, 255);
        const signature = await sign(env.SHARE_SIGNING_SECRET, `ps4:${gameId}\n${id}\n${fileName}`);
        const shareUrl = new URL(`/ps4/download/${encodeURIComponent(gameId)}`, url.origin);
        shareUrl.searchParams.set("file", id);
        shareUrl.searchParams.set("name", fileName);
        shareUrl.searchParams.set("signature", signature);
        return json({ url: shareUrl.toString(), fileName, permanent: true });
      }

      if (url.pathname.startsWith("/ps4/download/") && request.method === "GET") {
        const gameId = decodeURIComponent(url.pathname.slice("/ps4/download/".length));
        const id = url.searchParams.get("file") || "";
        const fileName = url.searchParams.get("name") || "descarga";
        const signature = url.searchParams.get("signature") || "";
        if (!env.SHARE_SIGNING_SECRET || !/^[A-Za-z0-9_-]{10,200}$/.test(id)) return json({ error: "Este enlace de descarga no es válido." }, 403);
        const game = await findPublicPs4Game(gameId, env);
        const catalogId = game ? googleIdFromPublicUrl(game.download_url) : null;
        if (!game || (catalogId !== id && await resolveDriveId(env, catalogId || "") !== await resolveDriveId(env, id))) return json({ error: "El juego ya no está disponible en el catálogo." }, 404);
        if (!safeEqual(await sign(env.SHARE_SIGNING_SECRET, `ps4:${gameId}\n${id}\n${fileName}`), signature)) return json({ error: "Este enlace de descarga no es válido." }, 403);
        const download = await driveFileFetch(env, id, "alt=media&supportsAllDrives=true");
        if (!download.connected) return json({ error: "Google Drive no está conectado en MediaChafa." }, 503);
        const response = download.response;
        if (!response.ok || !response.body) return json({ error: response.status === 404 ? "El archivo ya no existe o MediaChafa no tiene acceso de lectura en Drive." : "Google Drive no pudo entregar el archivo." }, response.status === 404 ? 404 : 502);
        const headers = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/octet-stream", "Cache-Control": "private, no-store", "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(fileName)}` });
        const length = response.headers.get("Content-Length");
        if (length) headers.set("Content-Length", length);
        for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
        return new Response(response.body, { headers });
      }

      if (url.pathname === "/google/sign" && request.method === "POST") {
        if (!env.SHARE_SIGNING_SECRET) return json({ error: "El servicio de enlaces no está configurado." }, 503);
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para compartir este archivo." }, 401);
        const input = await request.json().catch(() => ({}));
        const id = googleFileId(input.path);
        if (!id) return json({ error: "El identificador del archivo de Google Drive no es válido." }, 400);
        const record = await findGoogleFileRecord(id, env, session);
        if (!record) return json({ error: "No encontramos el archivo en la biblioteca. Actualizá la lista y volvé a intentar." }, 404);
        if (record.is_private) return json({ error: "Los archivos privados no generan enlaces públicos." }, 403);
        const preview = input.preview === true;
        const fileName = String(record.file_name || "archivo").slice(0, 255);
        const mode = preview ? "inline" : "attachment";
        const signature = await sign(env.SHARE_SIGNING_SECRET, `gdrive:${id}\npermanent\n${mode}\n${fileName}`);
        const shareUrl = new URL(`/google/download/${encodeURIComponent(id)}`, url.origin);
        shareUrl.searchParams.set("signature", signature);
        shareUrl.searchParams.set("name", fileName);
        if (preview) shareUrl.searchParams.set("preview", "1");
        return json({ url: shareUrl.toString(), permanent: true });
      }

      if (url.pathname.startsWith("/google/download/") && request.method === "GET") {
        const id = decodeURIComponent(url.pathname.slice("/google/download/".length));
        const expiresValue = url.searchParams.get("expires");
        const expires = expiresValue === null ? null : Number(expiresValue);
        const preview = url.searchParams.get("preview") === "1";
        const fileName = url.searchParams.get("name") || "archivo";
        const mode = preview ? "inline" : "attachment";
        const suppliedSignature = url.searchParams.get("signature") || "";
        const now = Math.floor(Date.now() / 1000);
        if (!googleFileId(`gdrive://${id}`)) return json({ error: "El identificador del archivo no es válido." }, 400);
        if (expires !== null && (!Number.isInteger(expires) || expires <= now || expires > now + SHARE_TTL_SECONDS + 60)) return json({ error: "Este enlace venció o no es válido." }, 410);
        const signedValue = expires === null
          ? `gdrive:${id}\npermanent\n${mode}\n${fileName}`
          : `gdrive:${id}\n${expires}\n${mode}\n${fileName}`;
        if (!safeEqual(await sign(env.SHARE_SIGNING_SECRET, signedValue), suppliedSignature)) return json({ error: "Este enlace no es válido." }, 403);
        const download = await driveFileFetch(env, id, "alt=media");
        if (!download.connected) return json({ error: "Google Drive no está conectado." }, 503);
        const response = download.response;
        if (!response.ok || !response.body) return json({ error: response.status === 404 || response.status === 410 ? "El archivo ya no existe en Google Drive." : "Google Drive no pudo entregar el archivo." }, response.status === 404 || response.status === 410 ? 404 : 502);
        const headers = new Headers({ "Content-Type": response.headers.get("Content-Type") || "application/octet-stream", "Cache-Control": "private, no-store", "Content-Disposition": `${mode}; filename*=UTF-8''${encodeURIComponent(fileName)}` });
        for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
        return new Response(response.body, { headers });
      }

      if (url.pathname.startsWith("/google/delete/") && request.method === "DELETE") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para eliminar archivos." }, 401);
        const id = decodeURIComponent(url.pathname.slice("/google/delete/".length));
        if (!googleFileId(`gdrive://${id}`)) return json({ error: "Archivo inválido." }, 400);
        const path = `gdrive://${id}`;
        const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=id,created_by&storage_path=eq.${encodeURIComponent(path)}&limit=1`;
        const recordResponse = await fetch(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } });
        if (!recordResponse.ok) return json({ error: "No se pudo verificar quién subió este archivo." }, 502);
        const rows = await recordResponse.json();
        const owner = await isOwner(session, env);
        if (!rows.length) return json({ error: "El archivo no existe en la biblioteca." }, 404);
        if (!owner && rows[0].created_by !== session.user.id) return json({ error: "Solo podés borrar los archivos que subiste." }, 403);
        const removal = await driveFileFetch(env, id, "", { method: "DELETE" });
        if (!removal.connected) return json({ error: "Google Drive no está conectado." }, 503);
        const response = removal.response;
        if (!response.ok && response.status !== 404) return json({ error: "No se pudo eliminar en Google Drive." }, 502);
        return json({ ok: true });
      }

      if (url.pathname === "/sign" && request.method === "POST") {
        if (!env.SHARE_SIGNING_SECRET) return json({ error: "El servicio de enlaces no está configurado." }, 503);
        const input = await request.json().catch(() => ({}));
        const path = typeof input.path === "string" ? input.path : "";
        if (!path || path.length > 1024 || path.split("/").some(part => part === "..")) return json({ error: "Archivo inválido." }, 400);
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para crear un enlace compartido." }, 401);
        const fileRecord = await findMediaFileByPath(path, env, session);
        if (!fileRecord || fileRecord.is_private) return json({ error: "Solo se pueden compartir archivos públicos." }, 403);
        if (!await env.MEDIA_BUCKET.head(path)) return json({ error: "Archivo no encontrado en R2." }, 404);
        const signature = await sign(env.SHARE_SIGNING_SECRET, `${path}\npermanent`);
        const shareUrl = new URL("/share/" + encodePath(path), url.origin);
        shareUrl.searchParams.set("signature", signature);
        return json({ url: shareUrl.toString(), permanent: true });
      }

      if (url.pathname.startsWith("/share/") && request.method === "GET") {
        if (!env.SHARE_SIGNING_SECRET) return json({ error: "El servicio de enlaces no está configurado." }, 503);
        const path = objectKey(url.pathname, "/share/");
        const expiresValue = url.searchParams.get("expires");
        const expires = expiresValue === null ? null : Number(expiresValue);
        const suppliedSignature = url.searchParams.get("signature") || "";
        const now = Math.floor(Date.now() / 1000);
        if (!path) return json({ error: "Archivo inválido." }, 400);
        if (expires !== null && (!Number.isInteger(expires) || expires <= now || expires > now + SHARE_TTL_SECONDS + 60)) return json({ error: "Este enlace venció o no es válido." }, 410);
        const expected = await sign(env.SHARE_SIGNING_SECRET, expires === null ? `${path}\npermanent` : `${path}\n${expires}`);
        if (!safeEqual(expected, suppliedSignature)) return json({ error: "Este enlace no es válido." }, 403);
        if (!await env.MEDIA_BUCKET.head(path)) return json({ error: "El archivo ya no existe." }, 404);
        const object = await env.MEDIA_BUCKET.get(path);
        return withCors(await serveObject(object, path.split("/").pop()));
      }

      if (url.pathname.startsWith("/apps/file/") && request.method === "GET") {
        const id = decodeURIComponent(url.pathname.slice("/apps/file/".length));
        const kind = url.searchParams.get("kind");
        if (!/^[0-9a-f-]{36}$/i.test(id) || !["apk", "icon"].includes(kind)) return json({ error: "Aplicación o archivo inválido." }, 400);
        const lookup = await fetchWithTimeout(`${env.SUPABASE_URL}/rest/v1/android_apps?select=id,name,apk_path,icon_path&id=eq.${encodeURIComponent(id)}&limit=1`, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY } }, 12000);
        if (!lookup.ok) return json({ error: "No se pudo consultar el catálogo." }, 502);
        const app = (await lookup.json())[0];
        if (!app) return json({ error: "Aplicación no encontrada." }, 404);
        const path = kind === "apk" ? app.apk_path : app.icon_path;
        const object = await env.MEDIA_BUCKET.get(path);
        if (!object) return json({ error: "Archivo no encontrado en Cloudflare R2." }, 404);
        const filename = kind === "apk" ? `${app.name}.apk` : `${app.name}-icon`;
        return withCors(await serveObject(object, filename, kind === "icon" ? "inline" : "attachment"));
      }

      if (url.pathname.startsWith("/object/") && request.method === "GET") {
        const path = objectKey(url.pathname, "/object/");
        if (!path) return json({ error: "Archivo inválido." }, 400);
        const session = await getUser(request, env);
        const fileRecord = await findMediaFileByPath(path, env, session);
        if (!fileRecord && !await canReadWallpaper(path, session, env)) return json({ error: "Archivo no encontrado o no tenés permiso para verlo." }, 404);
        const object = await env.MEDIA_BUCKET.get(path);
        const mode = url.searchParams.get("preview") === "1" ? "inline" : "attachment";
        return withCors(await serveObject(object, path.split("/").pop(), mode));
      }

      if (url.pathname.startsWith("/google/private/") && request.method === "GET") {
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para ver este archivo privado." }, 401);
        const id = decodeURIComponent(url.pathname.slice("/google/private/".length));
        if (!googleFileId(`gdrive://${id}`)) return json({ error: "Archivo inválido." }, 400);
        const record = await findGoogleFileRecord(id, env, session);
        if (!record) return json({ error: "Archivo no encontrado o no tenés permiso para verlo." }, 404);
        const download = await driveFileFetch(env, id, "alt=media");
        if (!download.connected) return json({ error: "Google Drive no está conectado." }, 503);
        const response = download.response;
        if (!response.ok || !response.body) return json({ error: "Google Drive no pudo entregar el archivo." }, 502);
        const preview = url.searchParams.get("preview") === "1";
        const headers = new Headers({
          "Content-Type": response.headers.get("Content-Type") || "application/octet-stream",
          "Cache-Control": "private, no-store",
          "Content-Disposition": `${preview ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(record.file_name || "archivo")}`
        });
        const length = response.headers.get("Content-Length");
        if (length) headers.set("Content-Length", length);
        for (const [name, value] of Object.entries(corsHeaders)) headers.set(name, value);
        return new Response(response.body, { headers });
      }

      if (url.pathname === "/migrate" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!await isOwner(session, env)) return json({ error: "Solo el dueño puede migrar archivos." }, 403);
        const input = await request.json().catch(() => ({}));
        const result = await migrate(input.files, env);
        return json(result.body, result.status);
      }

      if (url.pathname.startsWith("/object/") && request.method === "PUT") {
        const path = objectKey(url.pathname, "/object/");
        if (!path) return json({ error: "Archivo inválido." }, 400);
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        if (session.user.id !== env.OWNER_USER_ID && !path.startsWith(`${session.user.id}/`)) return json({ error: "Ruta de archivo no autorizada." }, 403);
        const size = Number(request.headers.get("Content-Length") || 0);
        if (size > MAX_UPLOAD_BYTES) return json({ error: "El máximo por archivo es 10 GB." }, 413);
        if (size > 100 * 1024 * 1024) return json({ error: "Para archivos mayores a 100 MB usá carga multipart." }, 413);
        if (!request.body) return json({ error: "El archivo está vacío." }, 400);
        const contentType = request.headers.get("Content-Type") || "application/octet-stream";
        const object = await env.MEDIA_BUCKET.put(path, request.body, { httpMetadata: { contentType } });
        return json({ ok: true, path, etag: object.etag });
      }

      if (url.pathname === "/multipart/create" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const input = await request.json().catch(() => ({}));
        const path = typeof input.path === "string" ? input.path : "";
        const size = Number(input.size);
        const contentType = typeof input.contentType === "string" ? input.contentType : "application/octet-stream";
        if (!path || path.length > 1024 || path.split("/").some(part => part === "..")) return json({ error: "Ruta inválida." }, 400);
        if (session.user.id !== env.OWNER_USER_ID && !path.startsWith(`${session.user.id}/`)) return json({ error: "Ruta de archivo no autorizada." }, 403);
        if (!Number.isSafeInteger(size) || size <= 0 || size > MAX_UPLOAD_BYTES) return json({ error: "El máximo por archivo es 10 GB." }, 413);
        const partSize = 8 * 1024 * 1024;
        const upload = await env.MEDIA_BUCKET.createMultipartUpload(path, { httpMetadata: { contentType } });
        try {
          if (!env.GOOGLE_OAUTH_STORE) throw new Error("No hay almacenamiento temporal configurado.");
          await env.GOOGLE_OAUTH_STORE.put(`r2-upload:${upload.uploadId}`, JSON.stringify({ userId: session.user.id, path, size, partSize }), { expirationTtl: 7 * 24 * 60 * 60 });
        } catch {
          await upload.abort().catch(() => {});
          return json({ error: "No se pudo reservar la carga. Volvé a intentarlo." }, 503);
        }
        return json({ ok: true, path, uploadId: upload.uploadId, partSize });
      }

      if (url.pathname === "/multipart/part" && request.method === "PUT") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const path = url.searchParams.get("path") || "";
        const uploadId = url.searchParams.get("uploadId") || "";
        const partNumber = Number(url.searchParams.get("partNumber"));
        if (!path || !uploadId || !Number.isInteger(partNumber) || partNumber < 1 || partNumber > 10000) return json({ error: "Parte inválida." }, 400);
        const metadata = await env.GOOGLE_OAUTH_STORE?.get(`r2-upload:${uploadId}`, "json");
        if (!metadata || metadata.userId !== session.user.id || metadata.path !== path) return json({ error: "La carga no existe o no te pertenece." }, 403);
        const expectedParts = Math.ceil(metadata.size / metadata.partSize);
        const expectedSize = partNumber === expectedParts ? metadata.size - metadata.partSize * (expectedParts - 1) : metadata.partSize;
        if (partNumber > expectedParts || !request.body) return json({ error: "Parte inválida." }, 400);
        const upload = env.MEDIA_BUCKET.resumeMultipartUpload(path, uploadId);
        const bytes = await request.arrayBuffer();
        if (bytes.byteLength !== expectedSize) return json({ error: `La parte ${partNumber} llegó incompleta; reintentá subirla.` }, 400);
        const part = await upload.uploadPart(partNumber, bytes);
        return json({ ok: true, partNumber, etag: part.etag });
      }

      if (url.pathname === "/multipart/complete" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const input = await request.json().catch(() => ({}));
        const path = typeof input.path === "string" ? input.path : "";
        const uploadId = typeof input.uploadId === "string" ? input.uploadId : "";
        const parts = Array.isArray(input.parts) ? input.parts : [];
        if (!path || !uploadId || !parts.length || parts.length > 10000) return json({ error: "Datos de finalización inválidos." }, 400);
        const metadata = await env.GOOGLE_OAUTH_STORE?.get(`r2-upload:${uploadId}`, "json");
        if (!metadata || metadata.userId !== session.user.id || metadata.path !== path) return json({ error: "La carga no existe o no te pertenece." }, 403);
        const expectedParts = Math.ceil(metadata.size / metadata.partSize);
        if (parts.length !== expectedParts || parts.some((part, index) => Number(part.partNumber) !== index + 1 || typeof part.etag !== "string" || !part.etag)) return json({ error: "Faltan partes o están desordenadas. Volvé a subir el archivo." }, 400);
        const upload = env.MEDIA_BUCKET.resumeMultipartUpload(path, uploadId);
        const object = await upload.complete(parts.map(part => ({ partNumber: Number(part.partNumber), etag: String(part.etag) })));
        await env.GOOGLE_OAUTH_STORE.delete(`r2-upload:${uploadId}`);
        if (object.size !== metadata.size) {
          await env.MEDIA_BUCKET.delete(path);
          return json({ error: "La verificación del tamaño no coincidió. Volvé a subir el archivo." }, 502);
        }
        return json({ ok: true, path, etag: object.etag, size: object.size });
      }

      if (url.pathname === "/multipart/abort" && request.method === "POST") {
        const session = await getUser(request, env);
        if (!await canUpload(session, env)) return json({ error: "No tenés permiso para subir archivos." }, 403);
        const input = await request.json().catch(() => ({}));
        const path = typeof input.path === "string" ? input.path : "";
        const uploadId = typeof input.uploadId === "string" ? input.uploadId : "";
        if (!path || !uploadId) return json({ error: "Datos de cancelación inválidos." }, 400);
        const metadata = await env.GOOGLE_OAUTH_STORE?.get(`r2-upload:${uploadId}`, "json");
        if (!metadata || metadata.userId !== session.user.id || metadata.path !== path) return json({ error: "La carga no existe o no te pertenece." }, 403);
        await env.MEDIA_BUCKET.resumeMultipartUpload(path, uploadId).abort();
        await env.GOOGLE_OAUTH_STORE.delete(`r2-upload:${uploadId}`);
        return json({ ok: true });
      }

      if (url.pathname.startsWith("/object/") && request.method === "DELETE") {
        const path = objectKey(url.pathname, "/object/");
        if (!path) return json({ error: "Archivo inválido." }, 400);
        const session = await getUser(request, env);
        if (!session) return json({ error: "Iniciá sesión para eliminar archivos." }, 401);
        const owner = await isOwner(session, env);
        if (!owner) {
          const query = `${env.SUPABASE_URL}/rest/v1/media_files?select=id,created_by&storage_path=eq.${encodeURIComponent(path)}&limit=1`;
          const record = await fetch(query, { headers: { apikey: env.SUPABASE_PUBLISHABLE_KEY, Authorization: session.authorization } });
          if (!record.ok) return json({ error: "No se pudo verificar quién subió este archivo." }, 502);
          const rows = await record.json();
          if (!rows.length || rows[0].created_by !== session.user.id || !path.startsWith(`${session.user.id}/`)) return json({ error: "Solo podés borrar los archivos que subiste." }, 403);
        }
        if (!await env.MEDIA_BUCKET.head(path)) return json({ error: "Archivo no encontrado en R2." }, 404);
        await env.MEDIA_BUCKET.delete(path);
        return json({ ok: true });
      }

      return json({ error: "Ruta no encontrada." }, 404);
    } catch (error) {
      const message = error instanceof Error ? error.message : "unknown error";
      console.error("MediaChafa storage request failed", url.pathname, message);
      if (url.pathname.startsWith("/google/")) return json({ error: message }, 502);
      return json({ error: "No se pudo completar la operación de almacenamiento." }, 500);
    }
  },
};


