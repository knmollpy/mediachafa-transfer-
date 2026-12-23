import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const SECRET = "0123456789abcdef".repeat(4);
const ORIGIN = "https://zenplay-global-m3u.nxmollpy.workers.dev";
const SOURCE_URL = "https://provider.example.test/start.m3u";

function makeEnv(initial = null) {
  const store = new Map();
  if (initial) store.set("zenplay-global-m3u:v1", JSON.stringify(initial));
  return {
    store,
    env: {
      GLOBAL_CONFIG: {
        async get(key, type) {
          const raw = store.get(key);
          if (raw == null) return null;
          const requestedType = typeof type === "string" ? type : type && type.type;
          if (requestedType === "json") return typeof raw === "string" ? JSON.parse(raw) : raw;
          if (requestedType === "arrayBuffer") {
            if (raw instanceof ArrayBuffer) return raw.slice(0);
            if (ArrayBuffer.isView(raw)) return raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
            return new TextEncoder().encode(String(raw)).buffer;
          }
          return raw;
        },
        async put(key, value) {
          if (value instanceof ArrayBuffer) store.set(key, value.slice(0));
          else if (ArrayBuffer.isView(value)) store.set(key, value.buffer.slice(value.byteOffset, value.byteOffset + value.byteLength));
          else store.set(key, String(value));
        }
      },
      OWNER_USER_ID: "owner-test",
      SUPABASE_URL: "https://supabase.example.test",
      SUPABASE_PUBLISHABLE_KEY: "publishable-test",
      M3U_STREAM_SECRET: SECRET
    }
  };
}

async function call(env, path, options = {}) {
  return worker.fetch(new Request(ORIGIN + path, options), env);
}

async function readCatalog(env, limit = 300) {
  const response = await call(env, "/catalog");
  assert.equal(response.status, 200);
  const catalog = await response.json();
  const items = [];
  const sourceStats = [];
  const errors = [];
  const counts = { movie: 0, series: 0, live: 0 };
  for (const source of catalog.sources || []) {
    let offset = 0, index = 0, done = false, skippedCount = 0;
    let streamLines = 0, totalEntries = 0;
    const sourceCounts = { movie: 0, series: 0, live: 0 };
    let failure = null;
    while (!done) {
      const pageResponse = await call(env, "/catalog/page?sourceId=" +
        encodeURIComponent(source.id) + "&offset=" + offset +
        "&index=" + index + "&limit=" + limit);
      const page = await pageResponse.json();
      if (!pageResponse.ok) {
        failure = { status: pageResponse.status, retryable: Boolean(page.retryable), error: page.error || "Page request failed" };
        break;
      }
      items.push(...(page.items || []));
      for (const type of ["movie", "series", "live"]) {
        sourceCounts[type] += Number(page.counts && page.counts[type] || 0);
        counts[type] += Number(page.counts && page.counts[type] || 0);
      }
      skippedCount += Number(page.skipped || 0);
      streamLines += Number(page.streamLines || 0);
      totalEntries += Number(page.totalEntries || 0);
      const previousOffset = offset, previousIndex = index;
      offset = Number(page.nextOffset);
      index = Number(page.nextIndex);
      done = Boolean(page.done);
      assert.ok(Number.isSafeInteger(offset) && offset >= previousOffset);
      assert.ok(Number.isSafeInteger(index) && index >= previousIndex);
      if (!done) assert.ok(offset > previousOffset || index > previousIndex);
    }
    if (failure) {
      const failed = {
        sourceId: source.id, sourceLabel: source.label,
        status: failure.retryable ? "retry" : "error",
        errorCode: failure.status, retryable: failure.retryable,
        error: failure.error
      };
      sourceStats.push(failed);
      errors.push(failed);
    } else {
      sourceStats.push({
        sourceId: source.id, sourceLabel: source.label,
        status: skippedCount ? "partial" : (index ? "ok" : "empty"),
        usableCount: index, entryCount: Math.max(totalEntries, streamLines),
        streamLines, skippedCount, counts: sourceCounts, warning: "", error: ""
      });
    }
  }
  return { ...catalog, items, totalCount: items.length, counts, sourceStats, errors };
}

function ownerHeaders() {
  return { Authorization: "Bearer owner-session", "Content-Type": "application/json" };
}

test("saves cross-host redirected M3U, parses EXTINF/VLC options and bare URLs, then serves catalog", async t => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas" tvg-name="Película Uno",Película Uno',
    "https://media.example.test/movie.mp4",
    '#EXTINF:-1 group-title="Series",Serie Uno',
    "#EXTVLCOPT:http-user-agent=ZenPlay-Test-Agent",
    "#EXTVLCOPT:http-referrer=https://player.example.test/",
    "https://media.example.test/episode.m3u8",
    "#EXTGRP:Deportes",
    "https://media.example.test/live.m3u8"
  ].join("\n");

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    requests.push({ url: url.href, headers: new Headers(init.headers || {}) });
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response(null, { status: 302, headers: { Location: "https://cdn.example.test/playlist.m3u" } });
    }
    if (url.hostname === "cdn.example.test") {
      return new Response(playlist, { status: 200, headers: { "Content-Type": "audio/x-mpegurl" } });
    }
    if (url.hostname === "media.example.test") {
      return new Response("video bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Lista de prueba", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const savedData = await saved.json();
  assert.equal(savedData.ok, true);
  assert.equal(savedData.validation.usableCount, 3);
  assert.deepEqual(savedData.validation.counts, { movie: 1, series: 1, live: 1 });
  assert.equal(savedData.validation.finalHost, "cdn.example.test");

  const catalog = await readCatalog(env);
  assert.equal(catalog.totalCount, 3);
  assert.equal(catalog.sources.length, 1);
  assert.equal(catalog.sourceStats[0].status, "ok");
  assert.equal(catalog.sourceStats[0].usableCount, 3);
  assert.deepEqual(catalog.counts, { movie: 1, series: 1, live: 1 });

  const series = catalog.items.find(item => item.title === "Serie Uno");
  assert.ok(series);
  const seriesUrl = new URL(series.streamUrl);
  const movie = catalog.items.find(item => item.title === "Película Uno");
  assert.ok(movie);
  const movieUrl = new URL(movie.streamUrl);
  const token = seriesUrl.searchParams.get("token");
  assert.ok(token);
  assert.equal(seriesUrl.searchParams.has("i"), false);
  assert.equal(seriesUrl.searchParams.has("h"), false);
  assert.notEqual(movieUrl.searchParams.get("token"), token,
    "Cada título debe tener su propio token cifrado con su URL de reproducción.");
  const playback = await call(env, "/stream?token=" + encodeURIComponent(token));
  assert.equal(playback.status, 200, await playback.clone().text());
  assert.equal(await playback.text(), "video bytes");

  const mediaRequest = requests.find(item => item.url === "https://media.example.test/episode.m3u8");
  assert.ok(mediaRequest);
  assert.equal(mediaRequest.headers.get("User-Agent"), "ZenPlay-Test-Agent");
  assert.equal(mediaRequest.headers.get("Referer"), "https://player.example.test/");
});

test("classifies Xtream movie, series and live paths even when group-title is generic", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Otros",Película por ruta',
    "https://media.example.test/movie/user/pass/101.mp4",
    '#EXTINF:-1 group-title="Otros",Serie por ruta S01E01',
    "https://media.example.test/series/user/pass/202.mkv",
    '#EXTINF:-1 group-title="Otros",Canal por ruta',
    "https://media.example.test/live/user/pass/303.ts",
    '#EXTINF:-1 group-title="USA Movies",Canal de cine en vivo',
    "https://media.example.test/linear/channel.m3u8"
  ].join("\n");
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response(playlist, { status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });
  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST", headers: ownerHeaders(),
    body: JSON.stringify({ label: "Xtream por ruta", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const catalog = await readCatalog(env, 10);
  assert.deepEqual(catalog.counts, { movie: 1, series: 1, live: 2 });
  assert.equal(catalog.items.find(item => item.title === "Película por ruta").type, "movie");
  assert.equal(catalog.items.find(item => item.title === "Serie por ruta S01E01").type, "series");
  assert.equal(catalog.items.find(item => item.title === "Canal por ruta").type, "live");
  assert.equal(catalog.items.find(item => item.title === "Canal de cine en vivo").type, "live");
});

test("detects VOD and series metadata in M3U and plays movies, episodes and live channels", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 tvg-type="movie" group-title="Otros",Película identificada por tvg-type',
    "https://media.example.test/assets/movie-101.ts",
    '#EXTINF:-1 tvg-type="series" group-title="Otros",The Expanse S01 E02 - The Big Empty',
    "https://media.example.test/assets/episode-202.mp4",
    '#EXTINF:-1 group-title="VOD | Películas HD",Película identificada por categoría',
    "https://media.example.test/assets/movie-303.m3u8",
    '#EXTINF:-1 group-title="USA Movies",Canal de películas en vivo',
    "https://media.example.test/linear/channel-404.m3u8",
    '#EXTINF:-1 tvg-type="live" group-title="Otros",Canal deportivo',
    "https://media.example.test/assets/channel-505.mp4"
  ].join("\n");

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response(playlist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "media.example.test") {
      return new Response("video bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST", headers: ownerHeaders(),
    body: JSON.stringify({ label: "M3U con VOD y TV", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);

  const catalog = await readCatalog(env, 2);
  assert.equal(catalog.totalCount, 5);
  assert.deepEqual(catalog.counts, { movie: 2, series: 1, live: 2 });
  assert.equal(catalog.items.find(item => item.title === "Película identificada por tvg-type").type, "movie");
  assert.equal(catalog.items.find(item => item.title === "The Expanse S01 E02 - The Big Empty").type, "series");
  assert.equal(catalog.items.find(item => item.title === "Película identificada por categoría").type, "movie");
  assert.equal(catalog.items.find(item => item.title === "Canal de películas en vivo").type, "live");
  assert.equal(catalog.items.find(item => item.title === "Canal deportivo").type, "live");

  // Probar la ruta real del reproductor con un elemento de cada tipo.
  for (const type of ["movie", "series", "live"]) {
    const item = catalog.items.find(entry => entry.type === type);
    assert.ok(item, "Debe existir un elemento "+type);
    const stream = new URL(item.streamUrl);
    const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
      "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
      "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
      "&o=" + encodeURIComponent(stream.searchParams.get("o")));
    assert.equal(playback.status, 200, "Debe reproducir "+type);
    assert.equal(await playback.text(), "video bytes");
  }
});

test("reuses the encrypted provider session cookie and shared M3U cache for Xtream catalog reads", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película con sesión',
    "https://provider.example.test/movie/1.mp4",
    '#EXTINF:-1 group-title="Deportes",Canal con sesión',
    "https://provider.example.test/live/2.ts"
  ].join("\n");
  const bytes = new TextEncoder().encode(playlist);
  const observed = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const headers = new Headers(init.headers || {});
    observed.push({ path: url.pathname, cookie: headers.get("Cookie") || "", range: headers.get("Range") || "", referer: headers.get("Referer") || "", origin: headers.get("Origin") || "" });
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/get.php")) {
      const range = headers.get("Range");
      if (range && headers.get("Cookie") !== "session=abc123") {
        return new Response("session cookie required", { status: 503 });
      }
      if (range) {
        const start = Number((range.match(/bytes=(\d+)-/) || [])[1] || 0);
        return new Response(bytes.slice(start), {
          status: 206,
          headers: {
            "Content-Type": "application/vnd.apple.mpegurl",
            "Content-Range": "bytes " + start + "-" + (bytes.length - 1) + "/" + bytes.length
          }
        });
      }
      return new Response(playlist, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl",
          "Set-Cookie": "session=abc123; Path=/; HttpOnly"
        }
      });
    }
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/player_api.php")) {
      assert.equal(headers.get("Cookie"), "session=abc123");
      assert.equal(headers.get("Origin"), "https://provider.example.test");
      assert.equal(headers.get("Referer"), "https://provider.example.test/");
      if (url.searchParams.get("action") === "get_vod_streams") {
        return Response.json({ data: [{ stream_id: 55, name: "Película Xtream con sesión", container_extension: "mp4" }] });
      }
      if (url.searchParams.get("action") === "get_vod_categories") return Response.json({ items: [] });
    }
    if (url.hostname === "provider.example.test" && url.pathname.includes("/movie/")) {
      return new Response("movie bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    if (url.hostname === "provider.example.test" && url.pathname.includes("/live/")) {
      return new Response("live bytes", { status: 200, headers: { "Content-Type": "video/mp2t" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({
      label: "Proveedor con sesión",
      url: "https://provider.example.test/get.php?username=testuser&password=testpass&type=m3u_plus"
    })
  });
  assert.equal(saved.status, 200);
  const sourceId = (await saved.json()).source.id;

  const catalog = await readCatalog(env, 1);
  assert.equal(catalog.totalCount, 2);
  assert.deepEqual(catalog.counts, { movie: 1, series: 0, live: 1 });
  assert.equal(observed.some(item => item.path.endsWith("/get.php") && item.range), false,
    "Las páginas posteriores deben leer la copia KV compartida y no volver a pedir Range al proveedor.");

  const xtream = await call(env, "/catalog/xtream/page?sourceId=" + sourceId + "&kind=movie&offset=0&limit=10");
  assert.equal(xtream.status, 200);
  const data = await xtream.json();
  assert.equal(data.items[0].title, "Película Xtream con sesión");

  const movie = catalog.items.find(item => item.type === "movie");
  const stream = new URL(movie.streamUrl);
  const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
    "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
    "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
    "&o=" + encodeURIComponent(stream.searchParams.get("o")));
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "movie bytes");
  assert.ok(observed.some(item => item.path === "/movie/1.mp4" && item.cookie === "session=abc123"));
});

test("imports Xtream VOD and series from M3U credentials and proxies a selected episode", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Canales",Canal de prueba',
    "https://media.example.test/live/1.ts"
  ].join("\n");
  const requestedActions = [];
  const requestedMediaPaths = [];
  const requestedMediaHeaders = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/get.php")) {
      return new Response(playlist, { status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" } });
    }
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/player_api.php")) {
      const action = url.searchParams.get("action");
      requestedActions.push(action);
      assert.equal(url.searchParams.get("username"), "testuser");
      assert.equal(url.searchParams.get("password"), "testpass");
      if (action === "get_vod_streams") {
        return new Response(JSON.stringify({ data: [{ stream_id: 55, name: "Película Xtream", container_extension: "mp4", category_id: "2" }] }), { status: 200, headers: { "Content-Type": "application/json", "Set-Cookie": "session=abc123; Path=/; HttpOnly" } });
      }
      if (action === "get_vod_categories") {
        return Response.json([{ category_id: "2", category_name: "Acción" }]);
      }
      if (action === "get_series") {
        return Response.json([{ series_id: 77, name: "Serie Xtream", cover: "https://image.example.test/serie.jpg", category_id: "3" }]);
      }
      if (action === "get_series_categories") {
        return Response.json([{ category_id: "3", category_name: "Series" }]);
      }
      if (action === "get_live_streams") {
        return Response.json([{ stream_id: 99, name: "Canal Xtream", container_extension: "ts", category_id: "4", direct_source: "https://media.example.test/live-direct.ts" }]);
      }
      if (action === "get_live_categories") {
        return Response.json([{ category_id: "4", category_name: "Noticias" }]);
      }
      if (action === "get_series_info") {
        return Response.json({
          info: { name: "Serie Xtream", plot: "Ficha de prueba" },
          episodes: { "1": [{ id: 88, title: "Episodio uno", episode_num: 1, container_extension: "mkv", direct_source: "https://media.example.test/direct-episode.mkv" }] }
        });
      }
      if (!action) {
        return Response.json({
          user_info: { auth: 1, status: "Active", exp_date: "1893456000", active_cons: "1", max_connections: "3" },
          server_info: {
            time_now: "2026-12-19 21:00:00",
            url: "stream.provider.example.test",
            server_protocol: "https",
            port: "8080",
            https_port: "8443",
            rtmp_port: "8880"
          }
        });
      }
    }
    if (url.hostname === "provider.example.test" && /^\/(?:movie|series)\//.test(url.pathname)) {
      return new Response("episode bytes", { status: 200, headers: { "Content-Type": "video/x-matroska" } });
    }
    if (url.hostname === "media.example.test") {
      requestedMediaPaths.push(url.pathname);
      const headers = new Headers(init.headers || {});
      requestedMediaHeaders.push({
        referer: headers.get("Referer") || "",
        origin: headers.get("Origin") || "",
        accept: headers.get("Accept") || "",
        cookie: headers.get("Cookie") || ""
      });
      return new Response("episode bytes", { status: 200, headers: { "Content-Type": "video/x-matroska" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST", headers: ownerHeaders(),
    body: JSON.stringify({
      label: "Xtream completo",
      url: "https://provider.example.test/get.php?username=testuser&password=testpass&type=m3u_plus&output=ts"
    })
  });
  assert.equal(saved.status, 200);
  const sourceId = (await saved.json()).source.id;

  const moviesResponse = await call(env, "/catalog/xtream/page?sourceId=" + sourceId + "&kind=movie&offset=0&limit=10");
  assert.equal(moviesResponse.status, 200);
  const movies = await moviesResponse.json();
  assert.equal(movies.items[0].title, "Película Xtream");
  assert.equal(movies.items[0].type, "movie");
  assert.ok(movies.items[0].streamUrl.includes("/stream?token="));
  assert.equal(movies.items[0].streamUrl.includes("testpass"), false);

  const seriesResponse = await call(env, "/catalog/xtream/page?sourceId=" + sourceId + "&kind=series&offset=0&limit=10");
  assert.equal(seriesResponse.status, 200);
  const series = await seriesResponse.json();
  assert.equal(series.items[0].providerType, "global-xtream-series");
  assert.equal(series.items[0].seriesId, "77");

  const liveResponse = await call(env, "/catalog/xtream/page?sourceId=" + sourceId + "&kind=live&offset=0&limit=10");
  assert.equal(liveResponse.status, 200);
  const live = await liveResponse.json();
  assert.equal(live.items[0].providerType, "global-xtream-live");
  assert.equal(live.items[0].type, "live");
  assert.equal(live.items[0].directSourceAvailable, true);

  const detailResponse = await call(env, "/catalog/xtream/detail?sourceId=" + sourceId + "&seriesId=77");
  assert.equal(detailResponse.status, 200);
  const detail = await detailResponse.json();
  const statusResponse = await call(env, "/catalog/xtream/status?sourceId=" + sourceId);
  assert.equal(statusResponse.status, 200);
  const accountStatus = await statusResponse.json();
  assert.equal(accountStatus.authenticated, true);
  assert.equal(accountStatus.status, "Active");
  assert.equal(accountStatus.serverHost, "stream.provider.example.test");
  assert.equal(accountStatus.serverProtocol, "https");
  assert.equal(accountStatus.serverPort, 8080);
  assert.equal(accountStatus.httpsPort, 8443);
  assert.equal(accountStatus.rtmpPort, 8880);
  const episode = detail.episodes["1"][0];
  assert.equal(episode.title, "Episodio uno");
  assert.ok(episode.streamUrl.includes("/stream?token="));

  const streamUrl = new URL(episode.streamUrl);
  const playback = await call(env, streamUrl.pathname + streamUrl.search, { headers: { Accept: "text/html,application/xhtml+xml" } });
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "episode bytes");
  assert.deepEqual(requestedMediaPaths, ["/direct-episode.mkv"]);
  assert.deepEqual(requestedMediaHeaders, [{
    referer: "https://provider.example.test/",
    origin: "https://provider.example.test", accept: "*/*", cookie: ""
  }]);
  assert.deepEqual(requestedActions, ["get_vod_streams", "get_vod_categories", "get_series", "get_series_categories", "get_live_streams", "get_live_categories", "get_series_info", null]);
});

test("does not save a playlist that contains no usable stream links", async t => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response("#EXTM3U\n#EXTINF:-1,Entry without a stream\n", {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env, store } = makeEnv();
  const response = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Lista vacía", url: SOURCE_URL })
  });
  assert.equal(response.status, 400);
  const data = await response.json();
  assert.match(data.error, /no contiene enlaces/i);
  assert.equal(store.has("zenplay-global-m3u:v1"), false);
});

test("combines multiple shared M3U sources and keeps alternate servers for the same title", async t => {
  const originalFetch = globalThis.fetch;
  const firstPlaylist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película compartida',
    "https://media-one.example.test/shared.mp4"
  ].join("\n");
  const secondPlaylist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película compartida',
    "https://media-two.example.test/shared.mp4",
    '#EXTINF:-1 group-title="Series",Serie adicional',
    "https://media-two.example.test/episode.m3u8"
  ].join("\n");

  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "one.provider.example.test") {
      return new Response(firstPlaylist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "two.provider.example.test") {
      return new Response(secondPlaylist, {
        status: 200, headers: { "Content-Type": "application/x-mpegURL" }
      });
    }
    if (url.hostname === "media-one.example.test" || url.hostname === "media-two.example.test") {
      return new Response("media bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env, store } = makeEnv();
  const sources = [
    { label: "Servidor uno", url: "https://one.provider.example.test/list.m3u" },
    { label: "Servidor dos", url: "https://two.provider.example.test/list.m3u" }
  ];

  for (const source of sources) {
    const response = await call(env, "/sources", {
      method: "POST",
      headers: ownerHeaders(),
      body: JSON.stringify(source)
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).ok, true);
  }

  const catalog = await readCatalog(env);
  assert.equal(catalog.sources.length, 2);
  assert.equal(catalog.totalCount, 3);
  assert.deepEqual(catalog.counts, { movie: 2, series: 1, live: 0 });

  const sharedMovie = catalog.items.filter(item => item.title === "Película compartida");
  assert.equal(sharedMovie.length, 2);
  assert.equal(new Set(sharedMovie.map(item => item.sourceId)).size, 2);
  assert.deepEqual(new Set(sharedMovie.map(item => item.sourceLabel)), new Set(["Servidor uno", "Servidor dos"]));

  const persisted = JSON.parse(store.get("zenplay-global-m3u:v1"));
  assert.equal(persisted.sources.length, 2);
});

test("retries a transient HTTP 503 and imports the M3U once the provider recovers", async t => {
  const originalFetch = globalThis.fetch;
  let providerAttempts = 0;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película recuperada',
    "https://media.example.test/recovered.mp4"
  ].join("\n");

  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      providerAttempts++;
      if (providerAttempts < 3) {
        return new Response("temporarily unavailable", {
          status: 503, headers: { "Retry-After": "0" }
        });
      }
      return new Response(playlist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const response = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Proveedor recuperado", url: SOURCE_URL })
  });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.pending, false);
  assert.equal(result.validation.usableCount, 1);
  assert.equal(providerAttempts, 3);
});

test("keeps a source pending after persistent HTTP 503 and continues loading healthy sources", async t => {
  const originalFetch = globalThis.fetch;
  let failingAttempts = 0;
  const healthyPlaylist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Series",Serie disponible',
    "https://media.example.test/episode.mp4"
  ].join("\n");

  globalThis.fetch = async input => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "flaky.provider.example.test") {
      failingAttempts++;
      return new Response("service unavailable", {
        status: 503, headers: { "Retry-After": "0" }
      });
    }
    if (url.hostname === "healthy.provider.example.test") {
      return new Response(healthyPlaylist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env, store } = makeEnv();
  const pending = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({
      label: "Proveedor temporal",
      url: "https://flaky.provider.example.test/list.m3u"
    })
  });
  assert.equal(pending.status, 202);
  const pendingData = await pending.json();
  assert.equal(pendingData.pending, true);
  assert.match(pendingData.validation.error, /HTTP 503/);
  assert.equal(JSON.parse(store.get("zenplay-global-m3u:v1")).sources.length, 1);

  const healthy = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({
      label: "Proveedor disponible",
      url: "https://healthy.provider.example.test/list.m3u"
    })
  });
  assert.equal(healthy.status, 200);

  const catalog = await readCatalog(env);
  assert.equal(catalog.sources.length, 2);
  assert.equal(catalog.totalCount, 1);
  assert.equal(catalog.items[0].title, "Serie disponible");
  const failedSource = catalog.sourceStats.find(item => item.sourceLabel === "Proveedor temporal");
  const healthySource = catalog.sourceStats.find(item => item.sourceLabel === "Proveedor disponible");
  assert.equal(failedSource.status, "retry");
  assert.equal(failedSource.errorCode, 503);
  assert.equal(failedSource.retryable, true);
  assert.match(failedSource.error, /reintentó 3 veces/);
  assert.equal(healthySource.status, "ok");
  assert.equal(failingAttempts, 6);
});


test("uses the exact IPTV Smarters player User-Agent first for an M3U stream without VLC overrides", async t => {
  const originalFetch = globalThis.fetch;
  const observed = [];
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película compatible con Smarters',
    "https://media.example.test/smarters-compatible.mp4"
  ].join("\n");

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response(playlist, {
        status: 200,
        headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "media.example.test") {
      const headers = new Headers(init.headers || {});
      observed.push({
        userAgent: headers.get("User-Agent") || "",
        referer: headers.get("Referer") || "",
        origin: headers.get("Origin") || ""
      });
      if (headers.get("User-Agent") === "IPTVSmartersPlayer") {
        return new Response("video bytes", {
          status: 200,
          headers: { "Content-Type": "video/mp4" }
        });
      }
      return new Response("wrong user-agent", { status: 403 });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "M3U compatible Smarters", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);

  const catalog = await readCatalog(env, 10);
  assert.equal(catalog.items.length, 1);
  const stream = new URL(catalog.items[0].streamUrl);
  const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
    "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
    "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
    "&o=" + encodeURIComponent(stream.searchParams.get("o")));
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "video bytes");
  assert.deepEqual(observed.map(item => item.userAgent), ["IPTVSmartersPlayer"]);
});

test("retries IPTV stream playback with compatible User-Agent after provider HTTP 403", async t => {
  const originalFetch = globalThis.fetch;
  const userAgents = [];
  const fallbackHeaders = [];
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Canal con bloqueo de User-Agent',
    "#EXTVLCOPT:http-user-agent=Provider-Specific-Agent",
    "https://media.example.test/protected.mp4"
  ].join("\n");

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      return new Response(playlist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "media.example.test") {
      const userAgent = new Headers(init.headers || {}).get("User-Agent") || "";
      userAgents.push(userAgent);
      const headers = new Headers(init.headers || {});
      fallbackHeaders.push({
        referer: headers.get("Referer") || "",
        origin: headers.get("Origin") || ""
      });
      if (userAgent.startsWith("VLC/") &&
          headers.get("Referer") === "https://provider.example.test/" &&
          headers.get("Origin") === "https://provider.example.test") {
        return new Response("video bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
      }
      return new Response("blocked", { status: 403 });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Proveedor con bloqueo", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200, JSON.stringify(await saved.clone().json()));

  const catalog = await readCatalog(env, 10);
  assert.equal(catalog.items.length, 1);
  const stream = new URL(catalog.items[0].streamUrl);
  const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
    "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
    "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
    "&o=" + encodeURIComponent(stream.searchParams.get("o")));
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "video bytes");
  assert.deepEqual(userAgents, ["Provider-Specific-Agent", "IPTVSmartersPlayer", "ZenPlay/1.0", "VLC/3.0.21 LibVLC/3.0.21"]);
  assert.deepEqual(fallbackHeaders, [
    { referer: "https://provider.example.test/", origin: "https://provider.example.test" },
    { referer: "https://provider.example.test/", origin: "https://provider.example.test" },
    { referer: "https://provider.example.test/", origin: "https://provider.example.test" },
    { referer: "https://provider.example.test/", origin: "https://provider.example.test" }
  ]);
});

test("retries a Cloudflare 1003 IP redirect through the validated source hostname", async t => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película con redirección IP Cloudflare',
    "https://provider.example.test/movie/redirected.mp4"
  ].join("\n");
  let sourcePathRequests = 0;

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const headers = new Headers(init.headers || {});
    requests.push({
      host: url.hostname,
      path: url.pathname,
      referer: headers.get("Referer") || "",
      origin: headers.get("Origin") || "",
      userAgent: headers.get("User-Agent") || ""
    });
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/start.m3u") {
      return new Response(playlist, {
        status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/movie/redirected.mp4") {
      sourcePathRequests++;
      if (sourcePathRequests === 1) {
        return new Response(null, {
          status: 302,
          headers: { Location: "https://80.251.153.79/movie/redirected.mp4" }
        });
      }
      assert.equal(headers.get("Referer"), "https://provider.example.test/");
      assert.equal(headers.get("Origin"), "https://provider.example.test");
      return new Response("video bytes from provider hostname", {
        status: 200, headers: { "Content-Type": "video/mp4" }
      });
    }
    if (url.hostname === "80.251.153.79") {
      return new Response("error code: 1003", {
        status: 403,
        headers: { "Server": "cloudflare", "Content-Type": "text/plain" }
      });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Proveedor con redirect IP", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const catalog = await readCatalog(env, 10);
  assert.equal(catalog.items.length, 1);
  const stream = new URL(catalog.items[0].streamUrl);
  const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
    "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
    "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
    "&o=" + encodeURIComponent(stream.searchParams.get("o")));
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "video bytes from provider hostname");
  assert.equal(sourcePathRequests, 2, "Tras el 1003 debe repetirse la misma ruta en el hostname original.");
  assert.equal(requests.filter(item => item.host === "80.251.153.79").length, 1,
    "Al confirmar el 1003 no se deben probar User-Agents adicionales contra la IP.");
  assert.equal(requests.filter(item => item.host === "provider.example.test" && item.path === "/movie/redirected.mp4").length, 2);
});

test("serves a hot isolate M3U copy when the shared single-value KV entry temporarily disappears", async t => {
  const originalFetch = globalThis.fetch;
  let playlistReads = 0;
  let rangeReads = 0;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película cacheada',
    "https://media.example.test/cached.mp4"
  ].join("\n");
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      playlistReads++;
      if (new Headers(init.headers||{}).has("Range")) rangeReads++;
      return new Response(playlist, {
        status: 200,
        headers: { "Content-Type": "application/vnd.apple.mpegurl", "Content-Length": String(new TextEncoder().encode(playlist).length) }
      });
    }
    if (url.hostname === "media.example.test") return new Response("ok", { status: 200 });
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env, store } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "M3U KV temporal", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const savedData = await saved.json();
  const wholeKey = [...store.keys()].find(key => key.startsWith("zenplay-global-m3u:body:v1:") && key.endsWith(":whole:v2"));
  assert.ok(wholeKey, "La copia completa debe estar guardada en una única clave KV.");
  store.delete(wholeKey);

  const page = await call(env, "/catalog/page?sourceId=" + encodeURIComponent(savedData.source.id) +
    "&offset=0&index=0&limit=1");
  assert.equal(page.status, 200, await page.clone().text());
  const pageData=await page.json();
  assert.equal(pageData.items.length, 1);
  assert.equal(playlistReads, 1, "El isolate debe servir su copia caliente sin volver a descargar la M3U.");
  assert.equal(rangeReads, 0, "La paginación nunca debe pedir un Range al proveedor.");
});test("falls back to Xtream-published HTTP port when HTTPS returns 526 after a 1003 redirect", async t => {
  const originalFetch = globalThis.fetch;
  const requests = [];
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película con puerto Xtream oficial',
    "https://provider.example.test/movie/55.mp4"
  ].join("\n");
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    const headers = new Headers(init.headers || {});
    requests.push({ href: url.href, host: url.hostname, port: url.port, path: url.pathname, referer: headers.get("Referer") || "", origin: headers.get("Origin") || "" });
    if (url.hostname === "supabase.example.test") return Response.json({ id: "owner-test", is_anonymous: false });
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/get.php")) {
      return new Response(playlist, { status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" } });
    }
    if (url.hostname === "provider.example.test" && url.pathname.endsWith("/player_api.php")) {
      assert.equal(url.searchParams.get("username"), "testuser");
      assert.equal(url.searchParams.get("password"), "testpass");
      return Response.json({
        user_info: { auth: 1, status: "Active" },
        server_info: {
          url: "provider.example.test",
          server_protocol: "http",
          port: "8880",
          https_port: "8443"
        }
      });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/movie/55.mp4" && !url.port) {
      return new Response(null, { status: 302, headers: { Location: "https://80.251.153.79/movie/55.mp4" } });
    }
    if (url.hostname === "80.251.153.79") {
      return new Response("error code: 1003", { status: 403, headers: { Server: "cloudflare", "Content-Type": "text/plain" } });
    }
    if (url.hostname === "provider.example.test" && url.port === "8443" && url.pathname === "/movie/55.mp4") {
      assert.equal(headers.get("Referer"), "https://provider.example.test/");
      assert.equal(headers.get("Origin"), "https://provider.example.test");
      return new Response("error code: 526", { status: 526, headers: { Server: "cloudflare", "Content-Type": "text/plain" } });
    }
    if (url.hostname === "provider.example.test" && url.port === "8880" && url.pathname === "/movie/55.mp4") {
      assert.equal(headers.get("Referer"), "https://provider.example.test/");
      assert.equal(headers.get("Origin"), "https://provider.example.test");
      return new Response("video from Xtream HTTP port", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({
      label: "Xtream con puertos oficiales",
      url: "https://provider.example.test/get.php?username=testuser&password=testpass&type=m3u_plus"
    })
  });
  assert.equal(saved.status, 200);
  const catalog = await readCatalog(env, 10);
  assert.equal(catalog.totalCount, 1);
  const stream = new URL(catalog.items[0].streamUrl);
  const playback = await call(env, "/stream?token=" + encodeURIComponent(stream.searchParams.get("token")) +
    "&i=" + encodeURIComponent(stream.searchParams.get("i")) +
    "&h=" + encodeURIComponent(stream.searchParams.get("h")) +
    "&o=" + encodeURIComponent(stream.searchParams.get("o")));
  assert.equal(playback.status, 200, await playback.clone().text());
  assert.equal(await playback.text(), "video from Xtream HTTP port");
  assert.equal(requests.some(request => request.host === "provider.example.test" && request.port === "8443"), true);
  assert.equal(requests.some(request => request.host === "provider.example.test" && request.port === "8880"), true);
});

test("retries one hidden 404 with an alternate IPTV player User-Agent", async t => {
  const originalFetch=globalThis.fetch;
  const seen=[];
  globalThis.fetch=async(input,init={})=>{
    const url=new URL(String(input));
    if(url.hostname==="supabase.example.test")return Response.json({id:"owner-test",is_anonymous:false});
    if(url.hostname==="provider.example.test")return new Response(
      '#EXTM3U\\n#EXTINF:-1 group-title="Películas",Película protegida\\nhttps://media.example.test/player/item.mp4',
      {status:200,headers:{"Content-Type":"application/vnd.apple.mpegurl"}}
    );
    if(url.hostname==="media.example.test"){
      const agent=new Headers(init.headers).get("User-Agent")||"";
      const referer=new Headers(init.headers).get("Referer")||"";
      seen.push({agent,referer});
      if(seen.length===1)return new Response("not found",{status:404});
      return new Response("video bytes",{status:200,headers:{"Content-Type":"video/mp4"}});
    }
    throw new Error("Unexpected test URL: "+url.href);
  };
  t.after(()=>{globalThis.fetch=originalFetch;});
  const {env}=makeEnv();
  const created=await call(env,"/sources",{
    method:"POST",headers:ownerHeaders(),
    body:JSON.stringify({label:"M3U retry 404",url:SOURCE_URL})
  });
  assert.equal(created.status,200,await created.clone().text());
  const source=(await created.json()).source;
  const page=await call(env,"/catalog/page?sourceId="+encodeURIComponent(source.id)+"&offset=0&index=0&limit=1");
  assert.equal(page.status,200,await page.clone().text());
  const token=new URL((await page.json()).items[0].streamUrl).searchParams.get("token");
  const playback=await call(env,"/stream?token="+encodeURIComponent(token));
  assert.equal(playback.status,200,await playback.clone().text());
  assert.equal(await playback.text(),"video bytes");
  assert.equal(seen.length,2);
  assert.equal(seen[0].referer,"http://provider.example.test/");
  assert.equal(seen[1].referer,"http://provider.example.test/");
  assert.notEqual(seen[0].agent,seen[1].agent);
});

test("plays a paginated M3U item from its encrypted resolved URL without re-reading get.php", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Película estable',
    "https://media.example.test/stable.mp4"
  ].join("\n");
  let playlistReads = 0;
  let blockPlaylist = false;

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      playlistReads++;
      if (blockPlaylist) {
        return new Response("playlist endpoint unavailable after catalog sync", { status: 404 });
      }
      return new Response(playlist, {
        status: 200,
        headers: { "Content-Type": "application/vnd.apple.mpegurl" }
      });
    }
    if (url.hostname === "media.example.test" && url.pathname === "/stable.mp4") {
      return new Response("video bytes", {
        status: 200,
        headers: { "Content-Type": "video/mp4" }
      });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "M3U sin relectura", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200, await saved.clone().text());
  const sourceId = (await saved.json()).source.id;

  const page = await call(env, "/catalog/page?sourceId=" + encodeURIComponent(sourceId) +
    "&offset=0&index=0&limit=1");
  assert.equal(page.status, 200, await page.clone().text());
  const pageData = await page.json();
  assert.equal(pageData.items.length, 1);
  const streamUrl = new URL(pageData.items[0].streamUrl);
  const token = streamUrl.searchParams.get("token");
  assert.ok(token);
  assert.equal(streamUrl.searchParams.has("i"), false, "El token directo no depende de volver a resolver un índice.");
  assert.equal(streamUrl.searchParams.has("h"), false, "El token directo no depende de volver a comparar la M3U.");

  const readsBeforePlayback = playlistReads;
  blockPlaylist = true;
  const playback = await call(env, "/stream?token=" + encodeURIComponent(token));
  assert.equal(playback.status, 200, await playback.clone().text());
  assert.equal(await playback.text(), "video bytes");
  assert.equal(playlistReads, readsBeforePlayback,
    "Pulsar Reproducir debe usar el enlace cifrado y no volver a descargar get.php.");
});

test("warms a local POP cache and slices the next M3U page from its exact byte offset", async t => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  const cacheStore = new Map();
  let playlistReads = 0;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Primera',
    "https://media.example.test/one.mp4",
    '#EXTINF:-1 group-title="Series",Segunda S01E01',
    "https://media.example.test/two.mp4",
    '#EXTINF:-1 group-title="Canales",Tercera',
    "https://media.example.test/three.ts"
  ].join("\n");
  globalThis.caches = {
    default: {
      async match(request) {
        const stored = cacheStore.get(String(request.url || request));
        return stored ? stored.clone() : undefined;
      },
      async put(request, response) {
        cacheStore.set(String(request.url || request), response.clone());
      }
    }
  };
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") return Response.json({ id: "owner-test", is_anonymous: false });
    if (url.hostname === "provider.example.test") {
      playlistReads++;
      assert.equal(new Headers(init.headers||{}).has("Range"), false);
      const bytes = new TextEncoder().encode(playlist);
      return new Response(playlist, {
        status: 200,
        headers: { "Content-Type": "application/vnd.apple.mpegurl", "Content-Length": String(bytes.length) }
      });
    }
    if (url.hostname === "media.example.test") return new Response("ok", { status: 200 });
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "M3U POP cache", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const sourceId = (await saved.json()).source.id;

  const first = await call(env, "/catalog/page?sourceId=" + sourceId + "&offset=0&index=0&limit=1");
  assert.equal(first.status, 200, await first.clone().text());
  const firstData = await first.json();
  assert.equal(firstData.items[0].title, "Primera");
  assert.equal(firstData.nextIndex, 1);
  assert.equal(cacheStore.size, 2, "Debe quedar el manifiesto y el primer bloque M3U en la caché POP.");
  assert.equal([...cacheStore.keys()].some(key => key.endsWith("/meta")), true);
  assert.equal([...cacheStore.keys()].some(key => key.endsWith("/chunk/0")), true);

  const second = await call(env, "/catalog/page?sourceId=" + sourceId +
    "&offset=" + firstData.nextOffset + "&index=" + firstData.nextIndex + "&limit=1");
  assert.equal(second.status, 200, await second.clone().text());
  const secondData = await second.json();
  assert.equal(secondData.items[0].title, "Segunda S01E01");
  assert.equal(secondData.items[0].type, "series");
  assert.equal(playlistReads, 1, "La segunda página debe servirse desde la caché local, sin volver al proveedor.");
});

test("streams an 84652-entry M3U from one atomic KV value and resolves the last indexed stream", async t => {
  const originalFetch = globalThis.fetch;
  const itemCount = 84652;
  const playlist = ["#EXTM3U"];
  for (let i = 0; i < itemCount; i++) {
    playlist.push('#EXTINF:-1 group-title="Películas",Película ' + i);
    playlist.push("https://media.example.test/" + i + ".mp4");
  }
  const body = playlist.join("\n");
  let fullRequests = 0;
  let rangeRequests = 0;

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test") {
      const headers = new Headers(init.headers || {});
      if (headers.has("Range")) {
        rangeRequests++;
        return new Response("Range requests are rejected by this provider", { status: 503 });
      }
      fullRequests++;
      const bytes = new TextEncoder().encode(body);
      return new Response(body, {
        status: 200,
        headers: {
          "Content-Type": "application/vnd.apple.mpegurl",
          "Content-Length": String(bytes.length)
        }
      });
    }
    if (url.hostname === "media.example.test") {
      return new Response("video bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env, store } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Lista grande", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);

  const catalog = await readCatalog(env, 500);
  assert.equal(catalog.totalCount, itemCount);
  assert.equal(catalog.sourceStats[0].usableCount, itemCount);
  assert.equal(fullRequests, 1, "La M3U completa debe descargarse una sola vez al calentarse la caché.");
  assert.equal(rangeRequests, 0, "No se deben enviar rangos al origen en páginas posteriores.");
  const wholeKey = [...store.keys()].find(key => key.startsWith("zenplay-global-m3u:body:v1:") && key.endsWith(":whole:v2"));
  assert.ok(wholeKey, "Debe existir el valor M3U completo y atómico en KV.");
  const whole = new Uint8Array(store.get(wholeKey));
  const headerLength = new DataView(whole.buffer,whole.byteOffset,whole.byteLength).getUint32(0,false);
  const meta = JSON.parse(new TextDecoder().decode(whole.subarray(4,4+headerLength)));
  assert.equal(meta.version,2);
  assert.equal(meta.size,whole.byteLength-4-headerLength);
  assert.equal(meta.size <= 24000000, true);
  assert.equal([...store.keys()].some(key => key.startsWith("zenplay-global-m3u:body:v1:") && key.includes(":chunk:")), false,
    "Las listas bajo el límite KV se guardan en una sola clave, sin bloques sueltos.");

  const lastUrl = new URL(catalog.items[itemCount - 1].streamUrl);
  const token = lastUrl.searchParams.get("token");
  assert.ok(token);
  assert.equal(lastUrl.searchParams.has("i"), false);
  assert.equal(lastUrl.searchParams.has("o"), false);

  const playback = await call(env, "/stream?token=" + encodeURIComponent(token));
  assert.equal(playback.status, 200);
  assert.equal(await playback.text(), "video bytes");
  assert.equal(fullRequests, 1, "Reproducir el último elemento no debe descargar otra vez la M3U completa.");
});
test("keeps paging from shared KV when the provider rejects every Range request with 503", async t => {
  const originalFetch = globalThis.fetch;
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="Películas",Primera película',
    "https://media.example.test/movie-1.mp4",
    '#EXTINF:-1 group-title="Series",Segunda serie S01E01',
    "https://media.example.test/series-2.mp4"
  ].join("\n");
  let rangeCalls = 0;
  let fullCalls = 0;
  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") return Response.json({ id: "owner-test", is_anonymous: false });
    if (url.hostname === "provider.example.test") {
      const headers = new Headers(init.headers || {});
      if (headers.has("Range")) {
        rangeCalls++;
        return new Response("Range not supported by origin", { status: 503, headers: { "Retry-After": "0" } });
      }
      fullCalls++;
      const bytes = new TextEncoder().encode(playlist);
      return new Response(playlist, {
        status: 200,
        headers: { "Content-Type": "application/vnd.apple.mpegurl", "Content-Length": String(bytes.length) }
      });
    }
    if (url.hostname === "media.example.test") return new Response("ok", { status: 200 });
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Proveedor sin Range", url: SOURCE_URL })
  });
  assert.equal(saved.status, 200);
  const catalog = await readCatalog(env, 1);
  assert.equal(catalog.totalCount, 2);
  assert.deepEqual(catalog.items.map(item => item.title), ["Primera película", "Segunda serie S01E01"]);
  assert.equal(rangeCalls, 0, "La paginación compartida no debe depender de Range.");
  assert.equal(fullCalls, 1, "La lista debe descargarse completa una sola vez.");
});

test("uses an explicitly saved Player API endpoint to import Xtream VOD alongside its M3U", async t => {
  const originalFetch = globalThis.fetch;
  const m3uUrl = "http://provider.example.test:80/get.php?username=testuser&password=testpass&type=m3u_plus";
  const playerApiUrl = "http://provider.example.test:80/player_api.php?username=testuser&password=testpass";
  const playlist = [
    "#EXTM3U",
    '#EXTINF:-1 group-title="TV",Canal de prueba',
    "http://provider.example.test/live/testuser/testpass/7.ts"
  ].join("\n");
  const apiActions = [];

  globalThis.fetch = async (input, init = {}) => {
    const url = new URL(String(input));
    if (url.hostname === "supabase.example.test") {
      return Response.json({ id: "owner-test", is_anonymous: false });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/get.php") {
      return new Response(playlist, { status: 200, headers: { "Content-Type": "application/vnd.apple.mpegurl" } });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/player_api.php") {
      apiActions.push(url.searchParams.get("action"));
      assert.equal(url.searchParams.get("username"), "testuser");
      assert.equal(url.searchParams.get("password"), "testpass");
      if (url.searchParams.get("action") === "get_vod_streams") {
        return Response.json([{ stream_id: 99, name: "Película importada por Player API", container_extension: "mp4" }]);
      }
      if (url.searchParams.get("action") === "get_vod_categories") return Response.json([]);
      return Response.json({ user_info: { auth: 1, status: "Active" }, server_info: {} });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/movie/testuser/testpass/99.mp4") {
      return new Response("movie bytes", { status: 200, headers: { "Content-Type": "video/mp4" } });
    }
    if (url.hostname === "provider.example.test" && url.pathname === "/live/testuser/testpass/7.ts") {
      return new Response("live bytes", { status: 200, headers: { "Content-Type": "video/mp2t" } });
    }
    throw new Error("Unexpected test request: " + url.href);
  };
  t.after(() => { globalThis.fetch = originalFetch; });

  const { env } = makeEnv();
  const saved = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({ label: "Proveedor con Player API", url: m3uUrl, playerApiUrl })
  });
  assert.equal(saved.status, 200, await saved.clone().text());
  assert.equal((await saved.json()).ok, true);

  const catalogResponse = await call(env, "/catalog");
  assert.equal(catalogResponse.status, 200);
  const catalog = await catalogResponse.json();
  assert.equal(catalog.sources[0].xtream.available, true);
  const sourceId = catalog.sources[0].id;

  const pageResponse = await call(env, "/catalog/xtream/page?sourceId=" +
    encodeURIComponent(sourceId) + "&kind=movie&offset=0&limit=20");
  assert.equal(pageResponse.status, 200, await pageResponse.clone().text());
  const page = await pageResponse.json();
  assert.equal(page.items.length, 1);
  assert.equal(page.items[0].title, "Película importada por Player API");
  assert.ok(apiActions.includes("get_vod_streams"));
  assert.ok(apiActions.includes("get_vod_categories"));

  const adminResponse = await call(env, "/sources", { headers: ownerHeaders() });
  assert.equal(adminResponse.status, 200);
  const adminData = await adminResponse.json();
  assert.equal(adminData.sources[0].playerApiUrl, new URL(playerApiUrl).href);

  const rejectedCrossOrigin = await call(env, "/sources", {
    method: "POST",
    headers: ownerHeaders(),
    body: JSON.stringify({
      label: "API externa",
      url: m3uUrl,
      playerApiUrl: "https://other.example.test/player_api.php?username=testuser&password=testpass"
    })
  });
  assert.equal(rejectedCrossOrigin.status, 400);
});
