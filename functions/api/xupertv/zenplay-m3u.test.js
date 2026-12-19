import { test } from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "./zenplay-m3u.js";

const PAGES_ORIGIN = "https://mediachafa-transfer.pages.dev";
const WORKER_ORIGIN = "https://zenplay-global-m3u.nxmollpy.workers.dev";
const ROUTE = "/api/xupertv/zenplay-m3u";

function makeRequest(path, method = "GET") {
  const url = new URL(ROUTE, PAGES_ORIGIN);
  url.searchParams.set("path", path);
  return new Request(url, { method });
}

function withFetch(t, handler) {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = handler;
  t.after(() => { globalThis.fetch = originalFetch; });
}

test("catalog streams all 84652 entries unchanged and preserves encrypted playback parameters", async t => {
  const token = "sourceToken_A-123";
  const fingerprint = "z91k4";
  const upstreamUrl = index => WORKER_ORIGIN + "/stream?token=" + token + "&i=" + index + "&h=" + fingerprint;
  const count = 84652;
  const item = i => JSON.stringify({
    id: "item-" + i,
    title: "Contenido " + i,
    streamUrl: upstreamUrl(i)
  });
  const chunks = [];
  let current = '{"totalCount":' + count + ',"items":[';
  for (let i = 0; i < count; i++) {
    const next = (i ? "," : "") + item(i);
    if (current.length + next.length > 32 * 1024) {
      chunks.push(current);
      current = "";
    }
    current += next;
  }
  current += "]}";
  chunks.push(current);

  withFetch(t, async (input, init) => {
    assert.equal(new URL(String(input)).pathname, "/catalog");
    assert.equal(init.method, "GET");
    let offset = 0;
    return new Response(new ReadableStream({
      pull(controller) {
        if (offset >= chunks.length) {
          controller.close();
          return;
        }
        controller.enqueue(new TextEncoder().encode(chunks[offset++]));
      }
    }), { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } });
  });

  const response = await onRequest({ request: makeRequest("/catalog") });
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /application\/json/i);
  const data = await response.json();
  assert.equal(data.totalCount, count);
  assert.equal(data.items.length, count);

  const first = new URL(data.items[0].streamUrl);
  const last = new URL(data.items.at(-1).streamUrl);
  for (const parsed of [first, last]) {
    assert.equal(parsed.origin, WORKER_ORIGIN);
    assert.equal(parsed.pathname, "/stream");
    assert.equal(parsed.searchParams.get("token"), token);
    assert.equal(parsed.searchParams.get("h"), fingerprint);
  }
  assert.equal(first.searchParams.get("i"), "0");
  assert.equal(last.searchParams.get("i"), String(count - 1));
});

test("Pages proxy forwards Xtream VOD pages and series details", async t => {
  const seen = [];
  withFetch(t, async input => {
    const url = new URL(String(input));
    seen.push({ pathname: url.pathname, kind: url.searchParams.get("kind"), offset: url.searchParams.get("offset"), seriesId: url.searchParams.get("seriesId") });
    return Response.json({ ok: true });
  });

  const routedRequest = (path, params) => {
    const url = new URL(ROUTE, PAGES_ORIGIN);
    url.searchParams.set("path", path);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, String(value));
    return new Request(url);
  };
  const page = await onRequest({ request: routedRequest("/catalog/xtream/page", {sourceId:"source-1",kind:"movie",offset:300,limit:300}) });
  assert.equal(page.status, 200);
  assert.equal((await page.json()).ok, true);
  const detail = await onRequest({ request: routedRequest("/catalog/xtream/detail", {sourceId:"source-1",seriesId:77}) });
  assert.equal(detail.status, 200);
  assert.equal((await detail.json()).ok, true);
  const status = await onRequest({ request: routedRequest("/catalog/xtream/status", {sourceId:"source-1"}) });
  assert.equal(status.status, 200);
  assert.equal((await status.json()).ok, true);
  assert.deepEqual(seen, [
    { pathname: "/catalog/xtream/page", kind: "movie", offset: "300", seriesId: null },
    { pathname: "/catalog/xtream/detail", kind: null, offset: null, seriesId: "77" },
    { pathname: "/catalog/xtream/status", kind: null, offset: null, seriesId: null }
  ]);
});

test("stream proxy forwards token, item index and fingerprint to the Worker", async t => {
  const params = new URLSearchParams({
    path: "/stream",
    token: "sourceToken_A-123",
    i: "42",
    h: "1ab9"
  });
  let requestedUrl = null;
  withFetch(t, async input => {
    requestedUrl = new URL(String(input));
    return new Response("media bytes", { status: 206, headers: {
      "Content-Type": "video/mp4",
      "Content-Range": "bytes 0-10/100"
    }});
  });

  const requestUrl = new URL(ROUTE, PAGES_ORIGIN);
  for (const [key,value] of params) requestUrl.searchParams.set(key,value);
  const response = await onRequest({ request: new Request(requestUrl) });

  assert.equal(response.status, 206);
  assert.equal(await response.text(), "media bytes");
  assert.equal(requestedUrl.pathname, "/stream");
  assert.equal(requestedUrl.searchParams.get("token"), "sourceToken_A-123");
  assert.equal(requestedUrl.searchParams.get("i"), "42");
  assert.equal(requestedUrl.searchParams.get("h"), "1ab9");
});

test("playlist proxy preserves index and fingerprint when rewriting stream URLs", async t => {
  const upstream = "#EXTM3U\n#EXTINF:-1,Canal\n" +
    WORKER_ORIGIN + "/stream?token=abc_DEF-9&i=18&h=1z7\n";
  withFetch(t, async () => new Response(upstream, {
    status: 200,
    headers: { "Content-Type": "application/vnd.apple.mpegurl" }
  }));

  const response = await onRequest({ request: makeRequest("/playlist") });
  assert.equal(response.status, 200);
  const body = await response.text();
  const rewritten = body.split("\n").find(line => line.includes(ROUTE));
  assert.ok(rewritten);
  const parsed = new URL(rewritten);
  assert.equal(parsed.searchParams.get("path"), "/stream");
  assert.equal(parsed.searchParams.get("token"), "abc_DEF-9");
  assert.equal(parsed.searchParams.get("i"), "18");
  assert.equal(parsed.searchParams.get("h"), "1z7");
});
