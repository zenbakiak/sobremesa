// Sobremesa worker: embeddings (+ /embed for query vectors), document imports and pre-generated voice.
// Talks to PocketBase as a superuser; polls every POLL_MS.

import { createServer } from "node:http";
import PocketBase from "pocketbase";
import type { Import } from "@sobremesa/shared";
import { embed, MODEL } from "./embed.ts";
import { processImport } from "./importer.ts";
import { speechConfig, speechWorker } from "./speech.ts";

const pb = new PocketBase(process.env.PB_URL ?? "http://127.0.0.1:8090");
pb.autoCancellation(false);
const POLL_MS = Number(process.env.POLL_MS ?? 5000);
const speech = speechConfig(); // null without PIPER_BIN; throws on a bad PIPER_VOICE
const speechPending = speech ? speechWorker(pb, speech) : async () => 0;

async function login() {
  if (!pb.authStore.isValid) {
    await pb.collection("_superusers").authWithPassword(process.env.PB_SUPERUSER_EMAIL!, process.env.PB_SUPERUSER_PASSWORD!);
  }
}

async function embedPending() {
  const rows = await pb.collection("recipe_index").getList(1, 32, { filter: "vector = null" });
  if (!rows.items.length) return 0;
  const vectors = await embed(rows.items.map((r) => r.text as string));
  for (const [i, r] of rows.items.entries()) {
    await pb.collection("recipe_index").update(r.id, { vector: vectors[i], model: MODEL });
  }
  return rows.items.length;
}

async function importPending() {
  const rows = await pb.collection("imports").getList<Import>(1, 5, { filter: 'status = "pending"', sort: "created" });
  for (const imp of rows.items) await processImport(pb, imp);
  return rows.items.length;
}

async function loop() {
  for (;;) {
    try {
      await login();
      const n = (await embedPending()) + (await importPending()) + (await speechPending());
      if (n) continue; // drain the queue before sleeping
    } catch (err) {
      console.error("worker:", err);
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

// POST /embed {"text": "..."} -> {"vector": [...]}; used by the server for search queries.
createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/embed") {
    let body = "";
    for await (const chunk of req) body += chunk;
    try {
      const [vector] = await embed([String(JSON.parse(body).text ?? "")]);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ vector }));
    } catch (err) {
      res.writeHead(500).end(String(err));
    }
    return;
  }
  res.writeHead(req.url === "/health" ? 200 : 404).end();
}).listen(Number(process.env.WORKER_PORT ?? 8091), process.env.WORKER_HOST ?? "127.0.0.1");

await embed(["calentando"]); // load the model before taking work
console.log(`worker ready (${MODEL}; voice: ${speech?.voice ?? "off"})`);
loop();
