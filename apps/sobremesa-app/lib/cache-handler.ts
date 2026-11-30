// The 'use cache' handler (next.config.ts `cacheHandlers.default`, PRD-22): entries in Valkey under `sm:next:<key>`,
// invalidated by `sm:tag:<tag>`, the last time (ms) a tag was invalidated. server/ writes those tags when a record is
// saved, so a save in PocketBase reaches these entries without calling Next. Node loads this file as is (no bundling):
// it imports nothing of the app. Tested in cache-handler.test.ts.
//
// It fails open: a Valkey error is a miss (the page reads PocketBase), logged at most once a minute. With
// ENABLE_CACHE other than "true", or without CACHE_URL, it opens no connection and keeps nothing, so every read goes
// to PocketBase as before PRD-22 (Next's in-memory cache would not see the invalidations written by server/).
import { Redis } from "ioredis";

/** The entry Next hands over and expects back (CacheEntry of node_modules/next/dist/server/lib/cache-handlers). */
export type CacheEntry = {
  value: ReadableStream<Uint8Array>;
  tags: string[];
  stale: number;
  timestamp: number;
  expire: number;
  revalidate: number;
};

/** The Valkey commands used here: ioredis's, or a fake in the tests. */
export type CacheClient = {
  get(key: string): Promise<string | null>;
  mget(keys: string[]): Promise<(string | null)[]>;
  set(key: string, value: string, mode: "PX", ms: number): Promise<unknown>;
};

const ENTRY = "sm:next:";
const TAG = "sm:tag:";
/** A tag must outlive every entry it can invalidate (at most a day, below). */
const TAG_TTL_MS = 24 * 3600 * 1000;
const MAX_TTL_MS = 24 * 3600 * 1000;
const LOG_EVERY_MS = 60_000;

type Stored = Omit<CacheEntry, "value"> & { value: string };

async function readAll(stream: ReadableStream<Uint8Array>) {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (let r = await reader.read(); !r.done; r = await reader.read()) chunks.push(r.value);
  return Buffer.concat(chunks);
}

const streamOf = (bytes: Uint8Array) =>
  new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(bytes);
      controller.close();
    },
  });

/** The handler over the client `open` returns (null: no cache). `open` runs once, on the first call. */
export function createCacheHandler(open: () => CacheClient | null, now = Date.now) {
  let client: CacheClient | null | undefined;
  const conn = () => (client === undefined ? (client = open()) : client);

  let lastLog = -Infinity;
  const fail = (op: string, err: unknown) => {
    if (now() - lastLog < LOG_EVERY_MS) return;
    lastLog = now();
    console.error(`cache: ${op} failed, reading without cache`, err);
  };

  /** The last invalidation (ms) of any of `list`, 0 if none was ever invalidated. */
  async function lastInvalidation(c: CacheClient, list: string[]) {
    if (!list.length) return 0;
    const values = await c.mget(list.map((t) => TAG + t));
    return Math.max(0, ...values.map((v) => Number(v) || 0));
  }

  return {
    async get(cacheKey: string): Promise<CacheEntry | undefined> {
      const c = conn();
      if (!c) return undefined;
      try {
        const raw = await c.get(ENTRY + cacheKey);
        if (!raw) return undefined;
        const stored = JSON.parse(raw) as Stored;
        if (now() > stored.timestamp + stored.revalidate * 1000) return undefined;
        // Saved at the same millisecond the entry started: it may not hold the change, so it's stale too.
        if ((await lastInvalidation(c, stored.tags)) >= stored.timestamp) return undefined;
        return { ...stored, value: streamOf(Buffer.from(stored.value, "base64")) };
      } catch (err) {
        fail("get", err);
        return undefined;
      }
    },

    async set(cacheKey: string, pending: Promise<CacheEntry>): Promise<void> {
      const c = conn();
      if (!c) return;
      let entry: CacheEntry;
      let value: Buffer;
      try {
        entry = await pending;
        value = await readAll(entry.value);
      } catch {
        return; // the render failed (Next reports it): a partial entry is never kept
      }
      const ttl = Math.min(entry.revalidate, entry.expire) * 1000;
      if (!(ttl > 0)) return; // revalidate or expire 0: a dynamic read, never kept
      try {
        const stored: Stored = { ...entry, value: value.toString("base64") };
        await c.set(ENTRY + cacheKey, JSON.stringify(stored), "PX", Math.min(ttl, MAX_TTL_MS));
      } catch (err) {
        fail("set", err);
      }
    },

    /** Nothing to sync: get() and getExpiration() read the tags from Valkey on each request. */
    async refreshTags(): Promise<void> {},

    /** The implicit tags of the route (`_N_T_/…`, for revalidatePath); written only by updateTags. */
    async getExpiration(list: string[]): Promise<number> {
      const c = conn();
      if (!c) return 0;
      try {
        return await lastInvalidation(c, list);
      } catch (err) {
        fail("getExpiration", err);
        return 0;
      }
    },

    /** revalidateTag()/revalidatePath() in this app: the same mark server/ writes on save. */
    async updateTags(list: string[]): Promise<void> {
      const c = conn();
      if (!c) return;
      const at = String(now());
      try {
        await Promise.all(list.map((t) => c.set(TAG + t, at, "PX", TAG_TTL_MS)));
      } catch (err) {
        fail("updateTags", err);
      }
    },
  };
}

/** Valkey from CACHE_URL when ENABLE_CACHE=true; null otherwise (no connection is opened). Short timeouts and no
 *  offline queue: while Valkey is down a command fails at once and the page reads PocketBase. */
export function clientFromEnv(env: Record<string, string | undefined> = process.env): CacheClient | null {
  if (env.ENABLE_CACHE !== "true" || !env.CACHE_URL) return null;
  const redis = new Redis(env.CACHE_URL, {
    commandTimeout: 100,
    connectTimeout: 1000,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 0,
  });
  let lastLog = -Infinity;
  redis.on("error", (err: unknown) => {
    if (Date.now() - lastLog < LOG_EVERY_MS) return;
    lastLog = Date.now();
    console.error("cache: Valkey connection error, reading without cache", err);
  });
  return redis;
}

export default createCacheHandler(clientFromEnv);
