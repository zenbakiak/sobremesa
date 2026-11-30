import { afterEach, describe, expect, it, vi } from "vitest";

const { Redis } = vi.hoisted(() => ({ Redis: vi.fn() }));
vi.mock("ioredis", () => ({ Redis }));

import { type CacheClient, type CacheEntry, clientFromEnv, createCacheHandler } from "./cache-handler";

/** Valkey in memory: the three commands the handler sends, with PX expiry against `clock` (or none, `expires`
 *  false: an evicted key that Valkey still returns, so the handler's own checks are what's tested). */
function fakeValkey(clock: { now: number }, expires = true) {
  const data = new Map<string, { value: string; until: number }>();
  const read = (k: string) => {
    const e = data.get(k);
    return e && (!expires || e.until > clock.now) ? e.value : null;
  };
  const client: CacheClient = {
    get: async (k) => read(k),
    mget: async (keys) => keys.map(read),
    set: async (k, value, _mode, ms) => void data.set(k, { value, until: clock.now + ms }),
  };
  return { client, data };
}

const body = (text: string) =>
  new ReadableStream<Uint8Array>({
    start(c) {
      c.enqueue(new TextEncoder().encode(text));
      c.close();
    },
  });

const entry = (over: Partial<CacheEntry> = {}): CacheEntry => ({
  value: body("<rsc>"),
  tags: ["recipes", "recipe:r1"],
  stale: 30,
  timestamp: 1_000,
  expire: 600,
  revalidate: 600,
  ...over,
});

const text = async (e: CacheEntry | undefined) => (e ? new Response(e.value).text() : undefined);

describe("cache handler", () => {
  afterEach(() => vi.restoreAllMocks());

  it("serves a kept entry back under sm:next:<key>, until its revalidate time", async () => {
    const clock = { now: 1_000 };
    const { client, data } = fakeValkey(clock);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    await handler.set("k1", Promise.resolve(entry()));
    expect([...data.keys()]).toEqual(["sm:next:k1"]);

    clock.now = 2_000;
    const hit = await handler.get("k1");
    expect(await text(hit)).toBe("<rsc>");
    expect(hit?.tags).toEqual(["recipes", "recipe:r1"]);

    clock.now = 1_000 + 600_000 + 1;
    expect(await handler.get("k1")).toBeUndefined();
  });

  it("drops an entry once one of its tags is invalidated after it was made (sm:tag written by server/)", async () => {
    const clock = { now: 1_000 };
    const { client } = fakeValkey(clock);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    await handler.set("k1", Promise.resolve(entry()));

    // A tag invalidated before the entry was made doesn't touch it.
    await client.set("sm:tag:recipe:r1", "999", "PX", 1e9);
    expect(await text(await handler.get("k1"))).toBe("<rsc>");
    // An unrelated tag doesn't either.
    await client.set("sm:tag:faq", "5000", "PX", 1e9);
    expect(await text(await handler.get("k1"))).toBe("<rsc>");

    await client.set("sm:tag:recipe:r1", "1500", "PX", 1e9);
    expect(await handler.get("k1")).toBeUndefined();
  });

  it("drops an entry past its revalidate time even if Valkey still returns it", async () => {
    const clock = { now: 1_000 };
    const { client } = fakeValkey(clock, false);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    await handler.set("k1", Promise.resolve(entry()));
    clock.now = 1_000 + 600_000;
    expect(await text(await handler.get("k1"))).toBe("<rsc>");
    clock.now += 1;
    expect(await handler.get("k1")).toBeUndefined();
  });

  it("drops an entry whose tag was invalidated in the same millisecond it was made (it may miss the change)", async () => {
    const clock = { now: 1_000 };
    const { client } = fakeValkey(clock);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    await handler.set("k1", Promise.resolve(entry({ timestamp: 1_000 })));
    await client.set("sm:tag:recipes", "1000", "PX", 1e9);
    expect(await handler.get("k1")).toBeUndefined();
  });

  it("marks revalidated tags with the time (updateTags) and reports the latest one (getExpiration)", async () => {
    const clock = { now: 7_000 };
    const { client } = fakeValkey(clock);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    expect(await handler.getExpiration(["_N_T_/recetas"])).toBe(0);
    await handler.updateTags(["_N_T_/recetas", "recipes"]);
    expect(await client.get("sm:tag:recipes")).toBe("7000");
    expect(await handler.getExpiration(["_N_T_/", "_N_T_/recetas"])).toBe(7000);
  });

  it("never keeps a dynamic read (expire or revalidate 0) nor a render that failed", async () => {
    const clock = { now: 1_000 };
    const { client, data } = fakeValkey(clock);
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );
    await handler.set("dynamic", Promise.resolve(entry({ expire: 0 })));
    const broken = new ReadableStream<Uint8Array>({ start: (c) => c.error(new Error("render failed")) });
    await handler.set("broken", Promise.resolve(entry({ value: broken })));
    await handler.set("rejected", Promise.reject(new Error("render failed")));
    expect(data.size).toBe(0);
  });

  it("fails open: with Valkey down every call is a miss, logged once a minute, and nothing throws", async () => {
    const clock = { now: 1_000 };
    const down = () => Promise.reject(new Error("ECONNREFUSED"));
    const client: CacheClient = { get: down, mget: down, set: down };
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const handler = createCacheHandler(
      () => client,
      () => clock.now,
    );

    await handler.set("k1", Promise.resolve(entry()));
    expect(await handler.get("k1")).toBeUndefined();
    expect(await handler.getExpiration(["recipes"])).toBe(0);
    await handler.updateTags(["recipes"]);
    await handler.refreshTags();
    expect(log).toHaveBeenCalledTimes(1);

    clock.now += 60_000;
    expect(await handler.get("k1")).toBeUndefined();
    expect(log).toHaveBeenCalledTimes(2);
  });

  it("keeps nothing and opens nothing without a client", async () => {
    const open = vi.fn(() => null);
    const handler = createCacheHandler(open);
    await handler.set("k1", Promise.resolve(entry()));
    expect(await handler.get("k1")).toBeUndefined();
    expect(await handler.getExpiration(["recipes"])).toBe(0);
    await handler.updateTags(["recipes"]);
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("clientFromEnv", () => {
  afterEach(() => Redis.mockClear());

  it("opens no connection unless ENABLE_CACHE=true, even with CACHE_URL set", () => {
    expect(clientFromEnv({ ENABLE_CACHE: "false", CACHE_URL: "redis://cache:6379" })).toBeNull();
    expect(clientFromEnv({ CACHE_URL: "redis://cache:6379" })).toBeNull();
    expect(clientFromEnv({ ENABLE_CACHE: "true" })).toBeNull();
    expect(Redis).not.toHaveBeenCalled();
  });

  it("connects to CACHE_URL with ENABLE_CACHE=true, failing fast while Valkey is away", () => {
    Redis.mockImplementation(function (this: { on: () => void }) {
      this.on = vi.fn();
    });
    expect(clientFromEnv({ ENABLE_CACHE: "true", CACHE_URL: "redis://:pw@cache:6379" })).not.toBeNull();
    expect(Redis).toHaveBeenCalledWith(
      "redis://:pw@cache:6379",
      expect.objectContaining({ enableOfflineQueue: false, commandTimeout: 100 }),
    );
  });
});
