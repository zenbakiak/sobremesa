// Pre-generated voice (PRD-09): each section a published recipe or note reads aloud becomes an MP3 in
// speech_audio. Piper (a separate GPL program, never linked) -> WAV -> ffmpeg -> MP3. The server sets
// speech_pending on publishing and on changes to what is read; we clear it when done. Never on the read path.

import { execFile } from "node:child_process";
import { createWriteStream } from "node:fs";
import { createHash } from "node:crypto";
import { createReadStream } from "node:fs";
import { access, mkdir, mkdtemp, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream } from "node:stream/web";
import type PocketBase from "pocketbase";
import type { RecordModel } from "pocketbase";
import { speechHash, speechSections, type SpeechNote, type SpeechRecipe } from "@sobremesa/shared";

// Voices whose licenses were checked in their MODEL_CARD (PRD-09), pinned to one revision of
// rhasspy/piper-voices with the SHA-256 of each file. Another voice or revision: check its license and hashes.
const VOICES_URL = "https://huggingface.co/rhasspy/piper-voices/resolve/6b9cfaacb4fb2e02a9621227e3c1a48bec9710c3";
const VOICES: Record<string, { path: string; onnx: string; json: string }> = {
  "es_MX-claude-high": { // dataset: Apache-2.0
    path: "es/es_MX/claude/high",
    onnx: "3ef40a71ea63852cd8ab7e6fa7d2ecdcfa67a0b47c9c48e3f10e02ee02083ea0",
    json: "1afc81f703c0e4cb3b4d7c0dca096b8b54a98806807f0170cf5eb5557723c12d",
  },
  "es_MX-ald-medium": { // dataset: Unlicense
    path: "es/es_MX/ald/medium",
    onnx: "019b3803293c93e34a206dd2e53a3889209a514e786fd7144f7b70196c579b63",
    json: "5a71498158e04afc8099bfd019c7e87c68eb9d042505a2b1a87e5c1ac2b1a61d",
  },
};
const RETRY_MS = 5 * 60_000; // a record that failed waits this long, so it doesn't block the others
const FFMPEG_TIMEOUT_MS = 60_000;
const piperTimeoutMs = (lines: number) => 120_000 + 15_000 * lines;

export type VoiceFile = { name: string; url: string; sha256: string };
export type SpeechConfig = {
  piper: string; ffmpeg: string; voice: string; sentenceSilence: number; modelsDir: string; voiceFiles: VoiceFile[];
};

/** null when PIPER_BIN is not set: no voice work at all. Throws on a misconfigured voice or silence. */
export function speechConfig(env: Record<string, string | undefined> = process.env): SpeechConfig | null {
  if (!env.PIPER_BIN) return null;
  const voice = env.PIPER_VOICE || "es_MX-claude-high";
  if (!VOICES[voice]) {
    throw new Error(`PIPER_VOICE "${voice}" is not a known voice; use one of: ${Object.keys(VOICES).join(", ")}`);
  }
  const sentenceSilence = Number(env.PIPER_SENTENCE_SILENCE || 0.35);
  if (!(sentenceSilence >= 0 && sentenceSilence <= 5)) {
    throw new Error(`PIPER_SENTENCE_SILENCE "${env.PIPER_SENTENCE_SILENCE}" must be a number of seconds between 0 and 5`);
  }
  const { path, onnx, json } = VOICES[voice];
  const voiceFiles = [{ name: `${voice}.onnx.json`, sha256: json }, { name: `${voice}.onnx`, sha256: onnx }]
    .map((f) => ({ ...f, url: `${VOICES_URL}/${path}/${f.name}` }));
  return { piper: env.PIPER_BIN, ffmpeg: env.FFMPEG_BIN || "ffmpeg", voice, sentenceSilence, modelsDir: env.MODELS_DIR || "models", voiceFiles };
}

/** Runs a program with its arguments as an array (no shell) and a time limit; `input` goes to stdin. */
export type Run = (bin: string, args: string[], opts: { input?: string; timeoutMs: number }) => Promise<void>;

export const runFile: Run = (bin, args, { input, timeoutMs }) =>
  new Promise((resolve, reject) => {
    const child = execFile(bin, args, { timeout: timeoutMs, maxBuffer: 10 << 20 }, (err, _stdout, stderr) => {
      if (!err) return resolve();
      const why = err.killed ? `timed out after ${timeoutMs} ms` : err.message;
      reject(new Error(`${bin} failed: ${why}${stderr ? `\n${String(stderr).slice(-2000)}` : ""}`));
    });
    child.stdin?.end(input ?? "");
  });

const sha256 = async (path: string) => {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
};

const verified = new Set<string>(); // files already checked by this process

/** Path of the voice's .onnx in MODELS_DIR/piper, downloading it (and its .onnx.json) the first time. Each file is
 * checked against its SHA-256 before its first use; a file that doesn't match is deleted (downloaded again next time). */
export async function voiceModel(cfg: SpeechConfig): Promise<string> {
  const dir = join(cfg.modelsDir, "piper");
  for (const file of cfg.voiceFiles) {
    const path = join(dir, file.name);
    if (verified.has(`${path}:${file.sha256}`)) continue;
    if (!(await access(path).then(() => true, () => false))) {
      await mkdir(dir, { recursive: true });
      const res = await fetch(file.url);
      if (!res.ok || !res.body) throw new Error(`downloading voice ${file.name}: HTTP ${res.status}`);
      await pipeline(Readable.fromWeb(res.body as ReadableStream), createWriteStream(`${path}.part`));
      await rename(`${path}.part`, path);
    }
    const got = await sha256(path);
    if (got !== file.sha256) {
      await rm(path, { force: true });
      throw new Error(`voice file ${file.name} has SHA-256 ${got}, expected ${file.sha256}; deleted it, it will be downloaded again`);
    }
    verified.add(`${path}:${file.sha256}`);
  }
  return join(dir, `${cfg.voice}.onnx`);
}

// ---- WAV ----

export type Pcm = { rate: number; channels: number; bits: number; data: Buffer };

export function readWav(buf: Buffer): Pcm {
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") throw new Error("not a WAV file");
  let fmt: Omit<Pcm, "data"> | undefined;
  for (let o = 12; o + 8 <= buf.length; ) {
    const id = buf.toString("ascii", o, o + 4), size = buf.readUInt32LE(o + 4);
    if (id === "fmt ") fmt = { channels: buf.readUInt16LE(o + 10), rate: buf.readUInt32LE(o + 12), bits: buf.readUInt16LE(o + 22) };
    if (id === "data" && fmt) return { ...fmt, data: buf.subarray(o + 8, o + 8 + size) };
    o += 8 + size + (size & 1);
  }
  throw new Error("WAV without fmt or data chunk");
}

export function writeWav({ rate, channels, bits, data }: Pcm): Buffer {
  const h = Buffer.alloc(44), block = channels * (bits / 8);
  h.write("RIFF", 0, "ascii"); h.writeUInt32LE(36 + data.length, 4); h.write("WAVE", 8, "ascii");
  h.write("fmt ", 12, "ascii"); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(channels, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * block, 28); h.writeUInt16LE(block, 32); h.writeUInt16LE(bits, 34);
  h.write("data", 36, "ascii"); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

/** One section's sentences joined with `silence` seconds between them. */
export function joinSentences(parts: Pcm[], silence: number): Pcm {
  const { rate, channels, bits } = parts[0];
  const block = channels * (bits / 8);
  const gap = Buffer.alloc(Math.round(rate * silence) * block);
  return { rate, channels, bits, data: Buffer.concat(parts.flatMap((p, i) => (i ? [gap, p.data] : [p.data]))) };
}

const durationMs = (p: Pcm) => Math.round((p.data.length / (p.rate * p.channels * (p.bits / 8))) * 1000);

// ---- Synthesis ----

/** What Piper gets: one line per sentence, only lines with something to say (a line without letters or
 * digits would make Piper write an empty, invalid WAV). */
export const spokenLines = (sentences: string[]) =>
  sentences.map((s) => s.replace(/\s+/g, " ").trim()).filter((s) => /[\p{L}\p{N}]/u.test(s));

/** MP3s for the given sections (each a list of lines), loading the voice once: one Piper process writes one
 * WAV per line into a temporary folder, named by an increasing timestamp. */
async function synthesize(cfg: SpeechConfig, run: Run, sections: string[][]): Promise<{ mp3: Buffer; durationMs: number }[]> {
  const model = await voiceModel(cfg);
  const dir = await mkdtemp(join(tmpdir(), "sobremesa-voz-"));
  try {
    const lines = sections.flat();
    const wavDir = join(dir, "wav");
    await run(cfg.piper, ["--model", model, "--config", `${model}.json`, "--output-dir", wavDir,
      "--sentence-silence", String(cfg.sentenceSilence)], { input: `${lines.join("\n")}\n`, timeoutMs: piperTimeoutMs(lines.length) });
    const names = (await readdir(wavDir)).filter((n) => /^\d+\.wav$/.test(n));
    names.sort((a, b) => (BigInt(a.slice(0, -4)) < BigInt(b.slice(0, -4)) ? -1 : 1));
    if (names.length !== lines.length) throw new Error(`piper wrote ${names.length} WAV files for ${lines.length} lines`);
    const wavs = await Promise.all(names.map(async (n) => readWav(await readFile(join(wavDir, n)))));

    const out = [];
    let next = 0;
    for (const [i, section] of sections.entries()) {
      const pcm = joinSentences(wavs.slice(next, (next += section.length)), cfg.sentenceSilence);
      const wav = join(dir, `${i}.wav`), mp3 = join(dir, `${i}.mp3`);
      await writeFile(wav, writeWav(pcm));
      await run(cfg.ffmpeg, ["-hide_banner", "-loglevel", "error", "-y", "-i", wav, "-ac", "1", "-codec:a", "libmp3lame",
        "-b:a", "48k", mp3], { timeoutMs: FFMPEG_TIMEOUT_MS });
      out.push({ mp3: await readFile(mp3), durationMs: durationMs(pcm) });
    }
    return out;
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

/** Params differ from ours with the same hash: rows made before they were stored (the voice is in the hash). */
const stale = (row: RecordModel, cfg: SpeechConfig) =>
  (row.params as { sentence_silence?: unknown } | null)?.sentence_silence !== cfg.sentenceSilence;

/** Brings one record's speech_audio up to date: (re)generates sections whose hash changed, deletes rows of
 * sections that are gone (or have nothing to say), and clears speech_pending unless the record changed meanwhile. */
async function speakRecord(pb: PocketBase, cfg: SpeechConfig, run: Run, collection: string, record: RecordModel) {
  const parent = collection === "recipes" ? "recipe" : "note";
  const params = { sentence_silence: cfg.sentenceSilence };
  const sections = speechSections(record as unknown as SpeechRecipe | SpeechNote);
  const rows = await pb.collection("speech_audio").getFullList({ filter: pb.filter(`${parent} = {:id}`, { id: record.id }) });
  const bySection = new Map(rows.map((r) => [r.section as string, r]));

  const keep = new Set<string>();
  const todo: { key: string; hash: string; lines: string[]; row?: RecordModel }[] = [];
  for (const s of sections) {
    const lines = spokenLines(s.sentences);
    if (!lines.length) continue;
    keep.add(s.key);
    const hash = await speechHash(s.sentences, cfg.voice, params);
    const row = bySection.get(s.key);
    if (!row || row.hash !== hash || stale(row, cfg)) todo.push({ key: s.key, hash, lines, row });
  }

  if (todo.length) {
    const audios = await synthesize(cfg, run, todo.map((t) => t.lines));
    for (const [i, t] of todo.entries()) {
      const form = new FormData();
      form.set(parent, record.id);
      form.set("section", t.key);
      form.set("hash", t.hash);
      form.set("voice", cfg.voice);
      form.set("params", JSON.stringify(params)); // what went into the hash, so the web can recompute it
      form.set("duration_ms", String(audios[i].durationMs));
      form.set("audio", new File([new Uint8Array(audios[i].mp3)], `${t.key.replace(/[^a-z0-9]+/gi, "-")}.mp3`, { type: "audio/mpeg" }));
      if (t.row) await pb.collection("speech_audio").update(t.row.id, form);
      else await pb.collection("speech_audio").create(form);
    }
  }
  for (const r of rows) if (!keep.has(r.section as string)) await pb.collection("speech_audio").delete(r.id);

  // Edited while we synthesized: keep the mark, so the next cycle picks up the new text.
  const fresh = await pb.collection(collection).getOne(record.id, { fields: "updated" });
  if (fresh.updated === record.updated) await pb.collection(collection).update(record.id, { speech_pending: false });
}

/** One voice step per call, on one record: a published one with speech_pending (recipes first) or, when none is
 * pending, a published one whose audios were made with another PIPER_VOICE or PIPER_SENTENCE_SILENCE (so changing
 * them regenerates everything little by little). Returns 1 when it was brought up to date, 0 when there was nothing
 * to do or it failed (logged, left as it was, retried after RETRY_MS while the others go ahead). */
export function speechWorker(pb: PocketBase, cfg: SpeechConfig, run: Run = runFile, now = Date.now) {
  const failed = new Map<string, number>();
  const speak = async (collection: string, record: RecordModel) => {
    try {
      await speakRecord(pb, cfg, run, collection, record);
      failed.delete(record.id);
      return 1;
    } catch (err) {
      failed.set(record.id, now());
      console.error(`speech: ${collection}/${record.id}:`, err);
      return 0;
    }
  };
  return async function speechPending(): Promise<number> {
    const skip = [...failed].filter(([, t]) => now() - t < RETRY_MS).map(([id]) => id);
    const params = { ...Object.fromEntries(skip.map((id, i) => [`skip${i}`, id])), voice: cfg.voice, silence: cfg.sentenceSilence };
    const notSkipped = (field: string) => skip.map((_, i) => `${field} != {:skip${i}}`);

    const pending = pb.filter(['speech_pending = true && status = "published"', ...notSkipped("id")].join(" && "), params);
    for (const collection of ["recipes", "notes"]) {
      const [record] = (await pb.collection(collection).getList(1, 1, { filter: pending, sort: "updated" })).items;
      if (record) return speak(collection, record);
    }

    const outdated = pb.filter([
      '(voice != {:voice} || params.sentence_silence != {:silence}) && (recipe.status = "published" || note.status = "published")',
      ...notSkipped("recipe"), ...notSkipped("note"),
    ].join(" && "), params);
    const [row] = (await pb.collection("speech_audio").getList(1, 1, { filter: outdated, sort: "updated" })).items;
    if (!row) return 0;
    const collection = row.recipe ? "recipes" : "notes";
    return speak(collection, await pb.collection(collection).getOne(row.recipe || row.note));
  };
}
