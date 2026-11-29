import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaType, randomId, recipeTarget, visitorId } from "./stats.ts";

test("targets match the server's names", () => {
  assert.equal(recipeTarget({ id: "abc" }), "recipes/abc");
  assert.equal(recipeTarget({ id: "abc" }, "foto_x1.jpg"), "recipes/abc/foto_x1.jpg");
});

test("visitorId is created once and replaced when invalid", () => {
  const data = new Map<string, string>();
  const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
  let n = 0;
  const random = () => `visitor-0000000000000${++n}`;
  const first = visitorId(store, random);
  assert.equal(visitorId(store, random), first);
  data.set("sobremesa.visitor", "<script>");
  assert.notEqual(visitorId(store, random), "<script>");
});

test("randomId is 32 hex characters, different each time, and needs no crypto.randomUUID", () => {
  assert.match(randomId(), /^[0-9a-f]{32}$/);
  assert.notEqual(randomId(), randomId());
  const real = globalThis.crypto;
  Object.defineProperty(globalThis, "crypto", { value: { getRandomValues: (a: Uint8Array) => a.fill(255) }, configurable: true });
  try {
    assert.equal(randomId(), "f".repeat(32));
  } finally {
    Object.defineProperty(globalThis, "crypto", { value: real, configurable: true });
  }
});

test("mediaType from the extension", () => {
  assert.equal(mediaType("abuela_x1.JPG"), "image");
  assert.equal(mediaType("receta.m4a"), "audio");
  assert.equal(mediaType("clip.mov"), "video");
  assert.equal(mediaType("libro.pdf"), "pdf");
  assert.equal(mediaType("raro"), "file");
});
