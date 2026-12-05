import { test } from "node:test";
import assert from "node:assert/strict";
import worker from "./worker.js";

const env = {
  MANTENIMIENTO: {
    get: async (llave) =>
      llave === "index.html" || llave === "faq-mesa.webp"
        ? { body: `obj:${llave}`, writeHttpMetadata: (h) => h.set("content-type", "x/test") }
        : null,
  },
};
const pedir = (ruta, accept = "text/html") => new Request(`https://app.test${ruta}`, { headers: { accept } });
const conOrigen = async (respuesta, req) => {
  globalThis.fetch = async () => {
    if (respuesta instanceof Error) throw respuesta;
    return new Response("origen", { status: respuesta });
  };
  return worker.fetch(req, env);
};

test("pasa la respuesta del origen cuando está arriba", async () => {
  const res = await conOrigen(200, pedir("/recetas"));
  assert.equal(await res.text(), "origen");
});

test("muestra mantenimiento si el origen da 502 o 522 en una navegación", async () => {
  for (const status of [502, 522]) {
    const res = await conOrigen(status, pedir("/recetas"));
    assert.equal(res.status, 503);
    assert.equal(res.headers.get("retry-after"), "120");
    assert.equal(await res.text(), "obj:index.html");
  }
});

test("muestra mantenimiento si el origen no contesta", async () => {
  const res = await conOrigen(new Error("conexión rechazada"), pedir("/"));
  assert.equal(res.status, 503);
});

test("no toca la API ni los recursos", async () => {
  const res = await conOrigen(502, pedir("/api/x", "application/json"));
  assert.equal(res.status, 502);
  await assert.rejects(conOrigen(new Error("caído"), pedir("/api/x", "*/*")));
});

test("sirve las imágenes de la página desde R2", async () => {
  const res = await conOrigen(500, pedir("/_mantenimiento/faq-mesa.webp", "image/*"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("content-type"), "x/test");
  assert.equal((await conOrigen(200, pedir("/_mantenimiento/nada.png"))).status, 503);
});
