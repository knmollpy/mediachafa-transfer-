import test from "node:test";
import assert from "node:assert/strict";
import { onRequestGet } from "../../functions/api/xupertv/anime.js";

test("sirve un catálogo guardado cuando la fuente externa falla", async () => {
  const originalFetch = globalThis.fetch;
  const originalCaches = globalThis.caches;
  const entries = new Map();
  const keyOf = key => typeof key === "string" ? key : key.url;
  const cache = {
    async match(key) {
      const response = entries.get(keyOf(key));
      return response ? response.clone() : null;
    },
    async put(key, response) {
      entries.set(keyOf(key), response.clone());
    }
  };
  globalThis.caches = { default: cache };
  const path = "/catalog/series/animeav1%7Conair.json";
  const endpoint = new URL("https://mediachafa-transfer.pages.dev/api/xupertv/anime");
  endpoint.searchParams.set("path", path);
  const cacheUrl = new URL("/_xuper-cache/anime", endpoint.origin);
  cacheUrl.searchParams.set("path", path);
  let upstreamCalls = 0;

  try {
    globalThis.fetch = async () => {
      upstreamCalls++;
      return new Response(JSON.stringify({
        metas: [{ id: "saved-anime", type: "series", name: "Anime guardado" }]
      }), { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const first = await onRequestGet({ request: new Request(endpoint.href) });
    assert.equal(first.status, 200);
    assert.equal((await first.json()).metas[0].id, "saved-anime");
    assert.equal(upstreamCalls, 1);

    const savedResponse = await cache.match(new Request(cacheUrl.href));
    assert.ok(savedResponse);
    const headers = new Headers(savedResponse.headers);
    headers.set("X-Xuper-Cached-At", String(Date.now() - 10 * 60 * 1000));
    const body = await savedResponse.text();
    entries.set(cacheUrl.href, new Response(body, { status: 200, headers }));

    globalThis.fetch = async () => {
      upstreamCalls++;
      return new Response(JSON.stringify({ error: "Proveedor fuera de servicio" }), { status: 503 });
    };
    const fallback = await onRequestGet({ request: new Request(endpoint.href) });
    assert.equal(fallback.status, 200);
    assert.equal(fallback.headers.get("X-Xuper-Cache"), "stale");
    assert.equal(fallback.headers.get("X-Xuper-Stale"), "true");
    assert.equal((await fallback.json()).metas[0].id, "saved-anime");
    assert.equal(upstreamCalls, 3);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalCaches === undefined) delete globalThis.caches;
    else globalThis.caches = originalCaches;
  }
});
