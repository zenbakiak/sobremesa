import { test } from "node:test";
import assert from "node:assert/strict";
import { mediaType, recipeTarget, visitorId } from "./stats.ts";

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

test("mediaType from the extension", () => {
  assert.equal(mediaType("abuela_x1.JPG"), "image");
  assert.equal(mediaType("receta.m4a"), "audio");
  assert.equal(mediaType("clip.mov"), "video");
  assert.equal(mediaType("libro.pdf"), "pdf");
  assert.equal(mediaType("raro"), "file");
});
