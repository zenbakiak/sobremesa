import { beforeEach, test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { access, mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type PocketBase from "pocketbase";
import { speechHash, speechSections } from "@sobremesa/shared";
import {
  joinSentences, readWav, speechConfig, speechWorker, spokenLines, voiceModel, writeWav, type Run, type SpeechConfig,
} from "./speech.ts";

// A fake PocketBase with just what speech.ts uses. Filters are evaluated, not guessed: a small parser for the
// subset of PocketBase's syntax the worker sends (&&, ||, parentheses, = and !=, relation and JSON paths such as
// `recipe.status` or `params.sentence_silence`); anything else fails the test.
type Row = Record<string, unknown> & { id: string };
const RELATIONS: Record<string, string> = { recipe: "recipes", note: "notes" };

function fakePb(db: Record<string, Row[]>) {
  let n = 0;
  const filters: string[] = [];
  const filter = (expr: string, params: Record<string, unknown> = {}) =>
    expr.replace(/\{:(\w+)\}/g, (_, k: string) => (k in params ? JSON.stringify(params[k]) : assert.fail(`no param ${k}`)));

  const resolve = (row: Row, path: string[]): unknown => {
    const [head, ...rest] = path;
    const value = row[head];
    if (!rest.length) return value ?? "";
    if (RELATIONS[head]) {
      const target = (db[RELATIONS[head]] ?? []).find((r) => r.id === value);
      return target ? resolve(target, rest) : null;
    }
    return rest.reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Record<string, unknown>)[k] : null), value) ?? null;
  };

  const matches = (row: Row, expr = ""): boolean => {
    if (!expr) return true;
    const token = /\(|\)|&&|\|\||!=|=|"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?|[\w.]+/g;
    assert.equal(expr.replace(token, "").trim(), "", `unsupported filter: ${expr}`);
    const tokens = expr.match(token) ?? [];
    let i = 0;
    const or = (): boolean => { let v = and(); while (tokens[i] === "||") { i++; v = and() || v; } return v; };
    const and = (): boolean => { let v = atom(); while (tokens[i] === "&&") { i++; v = atom() && v; } return v; };
    const atom = (): boolean => {
      if (tokens[i] === "(") { i++; const v = or(); assert.equal(tokens[i++], ")"); return v; }
      const field = tokens[i++], op = tokens[i++], literal = JSON.parse(tokens[i++]);
      assert.ok(op === "=" || op === "!=", `unsupported operator in ${expr}`);
      const value = resolve(row, field.split("."));
      return op === "=" ? value === literal : value !== literal;
    };
    const v = or();
    assert.equal(i, tokens.length, `unparsed rest of filter: ${expr}`);
    return v;
  };

  const fromForm = (data: FormData | Record<string, unknown>) => {
    const out: Record<string, unknown> = data instanceof FormData ? Object.fromEntries(data) : { ...data };
    if (typeof out.params === "string") out.params = JSON.parse(out.params); // a JSON field, as PocketBase stores it
    return out;
  };
  const pb = {
    filter,
    collection: (name: string) => {
      const rows = (db[name] ??= []);
      const find = (id: string) => rows.find((r) => r.id === id) ?? assert.fail(`${name}/${id} not found`);
      const list = (f?: string) => { if (f) filters.push(f); return rows.filter((r) => matches(r, f)).map((r) => ({ ...r })); };
      return {
        getList: async (_page: number, perPage: number, o: { filter?: string } = {}) => ({ items: list(o.filter).slice(0, perPage) }),
        getFullList: async (o: { filter?: string } = {}) => list(o.filter),
        getOne: async (id: string) => ({ ...find(id) }),
        create: async (data: FormData) => { const r = { id: `row${++n}`, ...fromForm(data) }; rows.push(r); return r; },
        update: async (id: string, data: FormData | Record<string, unknown>) => Object.assign(find(id), fromForm(data)),
        delete: async (id: string) => { rows.splice(rows.indexOf(find(id)), 1); return true; },
      };
    },
  };
  return pb as unknown as PocketBase;
}

// Fake Piper: one WAV per input line (1000 Hz, 16-bit mono, 500 samples = 0.5 s, every byte = the line's number
// from 1), named by an increasing number like the real one. Fake ffmpeg: "MP3" + the WAV it got.
const RATE = 1000;
function fakeRun(opts: { failPiper?: (input: string) => boolean; during?: () => void; missing?: number } = {}) {
  const calls: { bin: string; args: string[]; input?: string }[] = [];
  const run: Run = async (bin, args, { input }) => {
    calls.push({ bin, args, input });
    if (bin === "piper") {
      opts.during?.();
      if (opts.failPiper?.(input!)) throw new Error("piper failed: boom");
      const dir = args[args.indexOf("--output-dir") + 1];
      await mkdir(dir, { recursive: true });
      const lines = input!.trim().split("\n").slice(opts.missing ?? 0);
      // 9.wav, 10.wav, 11.wav…: sorting must be numeric, not by text
      for (const [i] of lines.entries()) {
        await writeFile(join(dir, `${9 + i}.wav`), writeWav({ rate: RATE, channels: 1, bits: 16, data: Buffer.alloc(1000, i + 1) }));
      }
    } else {
      await writeFile(args.at(-1)!, Buffer.concat([Buffer.from("MP3"), await readFile(args[args.indexOf("-i") + 1])]));
    }
  };
  return { run, calls, piperLines: () => calls.filter((c) => c.bin === "piper").map((c) => c.input!.trim().split("\n")) };
}

const sha = (data: string) => createHash("sha256").update(data).digest("hex");

/** A config for `voice` whose voice files are already in MODELS_DIR, with matching hashes. */
async function voiceConfig(voice: string, modelsDir?: string): Promise<SpeechConfig> {
  modelsDir ??= await mkdtemp(join(tmpdir(), "voz-test-"));
  const c = speechConfig({ PIPER_BIN: "piper", PIPER_VOICE: voice, MODELS_DIR: modelsDir })!;
  await mkdir(join(modelsDir, "piper"), { recursive: true });
  for (const f of c.voiceFiles) await writeFile(join(modelsDir, "piper", f.name), `fake ${f.name}`);
  return { ...c, voiceFiles: c.voiceFiles.map((f) => ({ ...f, sha256: sha(`fake ${f.name}`) })) };
}

let cfg: SpeechConfig;
beforeEach(async () => {
  cfg = await voiceConfig("es_MX-claude-high");
});

const recipe = (fields: Record<string, unknown> = {}): Row => ({
  id: "rec1", status: "published", speech_pending: true, updated: "2026-11-13 10:00:00.000Z",
  instructions: "1. Asar el cabrito.\n2. Servir.", story: "", servings: 4, yield: "",
  ingredient_lines: [{ text: "1 cabrito" }], ...fields,
});

async function row(record: Row, key: string, voice = "es_MX-claude-high"): Promise<Row> {
  const s = speechSections(record as never).find((x) => x.key === key)!;
  const params = { sentence_silence: 0.35 };
  return { id: `old-${key}`, recipe: record.id, section: key, voice, params, hash: await speechHash(s.sentences, voice, params) };
}

test("config: nothing without PIPER_BIN; defaults; an unknown voice fails clearly", () => {
  assert.equal(speechConfig({}), null);
  assert.equal(speechConfig({ PIPER_VOICE: "es_MX-ald-medium" }), null);
  const c = speechConfig({ PIPER_BIN: "/opt/piper/bin/piper" })!;
  assert.deepEqual([c.voice, c.sentenceSilence, c.ffmpeg], ["es_MX-claude-high", 0.35, "ffmpeg"]);
  assert.equal(speechConfig({ PIPER_BIN: "p", PIPER_VOICE: "es_MX-ald-medium" })!.voice, "es_MX-ald-medium");
  assert.throws(() => speechConfig({ PIPER_BIN: "p", PIPER_VOICE: "en_US-amy-low" }), /PIPER_VOICE "en_US-amy-low".*es_MX-claude-high, es_MX-ald-medium/);
  assert.throws(() => speechConfig({ PIPER_BIN: "p", PIPER_SENTENCE_SILENCE: "mucho" }), /PIPER_SENTENCE_SILENCE/);
});

test("WAV: read/write round trip and sentences joined with silence", () => {
  const a = { rate: RATE, channels: 1, bits: 16, data: Buffer.alloc(1000, 1) };
  assert.deepEqual(readWav(writeWav(a)), a);
  const joined = joinSentences([a, a], 0.35);
  assert.equal(joined.data.length, 1000 + 700 + 1000); // 350 silent samples × 2 bytes
  assert.ok(joined.data.subarray(1000, 1700).every((b) => b === 0));
  assert.throws(() => readWav(Buffer.from("not a wav file at all, really")), /not a WAV/);
});

test("spokenLines drops lines with nothing to say and flattens whitespace", () => {
  assert.deepEqual(spokenLines(["Paso 1.\nAsar.", "—", "  ", "2 tazas"]), ["Paso 1. Asar.", "2 tazas"]);
});

test("generates every section of a new record, one Piper process, and clears speech_pending", async () => {
  const rec = recipe();
  const db: Record<string, Row[]> = { recipes: [rec] };
  const { run, calls, piperLines } = fakeRun();
  assert.equal(await speechWorker(fakePb(db), cfg, run)(), 1);

  const sections = speechSections(rec as never);
  assert.deepEqual(db.speech_audio.map((r) => r.section), sections.map((s) => s.key));
  assert.equal(calls.filter((c) => c.bin === "piper").length, 1, "the voice is loaded once per record");
  assert.deepEqual(piperLines()[0], sections.flatMap((s) => spokenLines(s.sentences)));

  const prep = db.speech_audio.find((r) => r.section === "preparation")!;
  const s = sections.find((x) => x.key === "preparation")!;
  assert.equal(prep.hash, await speechHash(s.sentences, "es_MX-claude-high", { sentence_silence: 0.35 }));
  assert.equal(prep.voice, "es_MX-claude-high");
  // The row carries what the web needs to recompute the hash from the current text.
  for (const r of db.speech_audio) {
    const params = r.params as Record<string, number>;
    assert.deepEqual(params, { sentence_silence: 0.35 });
    const sentences = sections.find((x) => x.key === r.section)!.sentences;
    assert.equal(await speechHash(sentences, r.voice as string, params), r.hash);
  }
  assert.equal(prep.recipe, "rec1");
  const lines = spokenLines(s.sentences).length;
  assert.equal(prep.duration_ms, String(lines * 500 + (lines - 1) * 350));
  const file = prep.audio as File;
  assert.equal(file.type, "audio/mpeg");
  const mp3 = Buffer.from(await file.arrayBuffer());
  assert.equal(mp3.subarray(0, 3).toString(), "MP3");
  // The section's WAVs in input order (numeric sort of 9.wav, 10.wav…), not by file name text.
  const first = sections.findIndex((x) => x.key === "preparation");
  const before = sections.slice(0, first).flatMap((x) => spokenLines(x.sentences)).length;
  assert.equal(readWav(mp3.subarray(3)).data[0], before + 1);
  assert.equal(rec.speech_pending, false);
});

test("keeps sections with the same hash, regenerates the changed one, deletes removed ones", async () => {
  const old = recipe({ instructions: "1. Asar el cabrito." });
  const rec = recipe({ instructions: "1. Asar el cabrito a la leña." });
  const ingredients = await row(rec, "ingredients");
  const db: Record<string, Row[]> = {
    recipes: [rec],
    speech_audio: [ingredients, await row(old, "preparation"), { id: "gone", recipe: "rec1", section: "step:9", hash: "x" },
      { id: "other", recipe: "rec2", section: "step:9", hash: "x" }],
  };
  const { run, piperLines } = fakeRun();
  assert.equal(await speechWorker(fakePb(db), cfg, run)(), 1);

  const keys = speechSections(rec as never).map((s) => s.key);
  assert.deepEqual(db.speech_audio.filter((r) => r.recipe === "rec1").map((r) => r.section).sort(), [...keys].sort());
  assert.deepEqual(db.speech_audio.find((r) => r.section === "ingredients"), ingredients, "same hash: untouched");
  const prep = db.speech_audio.find((r) => r.section === "preparation")!;
  assert.equal(prep.id, "old-preparation", "the changed section's row is replaced in place");
  assert.ok(prep.audio instanceof File);
  assert.ok(!piperLines()[0].some((l) => l.includes("1 cabrito")), "the unchanged ingredients are not synthesized");
  assert.ok(db.speech_audio.some((r) => r.id === "other"), "other records' audios stay");
});

test("a record already up to date only clears the flag", async () => {
  const rec = recipe();
  const rows = await Promise.all(speechSections(rec as never).map((s) => row(rec, s.key)));
  const db: Record<string, Row[]> = { recipes: [rec], speech_audio: rows.map((r) => ({ ...r })) };
  const { run, calls } = fakeRun();
  const step = speechWorker(fakePb(db), cfg, run);
  assert.equal(await step(), 1);
  assert.equal(calls.length, 0);
  assert.equal(rec.speech_pending, false);
  assert.equal(await step(), 0, "then idle");
});

/** A published recipe and note whose audios are up to date for `cfg` and not pending, and an archived recipe. */
async function settled(): Promise<Record<string, Row[]>> {
  const pub = recipe({ speech_pending: false });
  const archived = recipe({ id: "rec2", status: "archived", speech_pending: false });
  const rows = (r: Row) => Promise.all(speechSections(r as never).map(async (s) => ({ ...(await row(r, s.key)), id: `${r.id}-${s.key}` })));
  const note: Row = { id: "note1", status: "published", speech_pending: false, updated: "x", title: "La tía", body: "Tamales." };
  const noteRows = await Promise.all(speechSections(note as never).map(async (s) => {
    const params = { sentence_silence: 0.35 };
    return { id: `note1-${s.key}`, recipe: "", note: "note1", section: s.key, voice: "es_MX-claude-high", params,
      hash: await speechHash(s.sentences, "es_MX-claude-high", params) };
  }));
  return { recipes: [pub, archived], notes: [note], speech_audio: [...(await rows(pub)), ...(await rows(archived)), ...noteRows] };
}

for (const [what, change] of [
  ["PIPER_VOICE", async () => voiceConfig("es_MX-ald-medium", cfg.modelsDir)],
  ["PIPER_SENTENCE_SILENCE", async () => ({ ...cfg, sentenceSilence: 0.5 })],
] as const) {
  test(`changing ${what} regenerates published records one per idle cycle, without speech_pending`, async () => {
    const db = await settled();
    const next = await change();
    const { run, calls } = fakeRun();
    const step = speechWorker(fakePb(db), next, run);
    assert.equal(await step(), 1);
    const audios = (id: string) => db.speech_audio.filter((r) => r.recipe === id);
    for (const r of audios("rec1")) {
      assert.equal(r.voice, next.voice);
      assert.deepEqual(r.params, { sentence_silence: next.sentenceSilence });
      const sentences = speechSections(db.recipes[0] as never).find((s) => s.key === r.section)!.sentences;
      assert.equal(r.hash, await speechHash(sentences, next.voice, { sentence_silence: next.sentenceSilence }));
    }
    assert.equal(db.recipes[0].speech_pending, false);
    assert.equal(await step(), 1, "then the note");
    for (const r of db.speech_audio.filter((r) => r.note === "note1")) assert.equal(r.voice, next.voice);
    assert.equal(db.notes[0].speech_pending, false);
    assert.equal(await step(), 0, "the archived recipe's old audios are left alone");
    assert.ok(audios("rec2").every((r) => r.voice === "es_MX-claude-high" && (r.params as { sentence_silence: number }).sentence_silence === 0.35));
    assert.equal(calls.filter((c) => c.bin === "piper").length, 2);
  });
}

test("rows made before params were stored are regenerated with them", async () => {
  const db = await settled();
  for (const r of db.speech_audio) delete r.params;
  const { run } = fakeRun();
  const step = speechWorker(fakePb(db), cfg, run);
  assert.equal(await step(), 1);
  assert.ok(db.speech_audio.filter((r) => r.recipe === "rec1").every((r) => (r.params as { sentence_silence: number }).sentence_silence === 0.35));
});

test("an outdated record that fails waits like a pending one", async () => {
  const db = await settled();
  const log = console.error;
  console.error = () => {};
  try {
    const fail = fakeRun({ failPiper: () => true });
    const step = speechWorker(fakePb(db), { ...cfg, sentenceSilence: 0.5 }, fail.run, () => 0);
    assert.equal(await step(), 0); // the recipe fails
    assert.equal(await step(), 0); // the note goes ahead, and fails
    assert.equal(await step(), 0);
    assert.equal(fail.calls.length, 2, "neither is retried right away");
  } finally {
    console.error = log;
  }
});

test("a Piper that writes fewer WAVs than lines fails the record, which stays pending", async () => {
  const rec = recipe();
  const db: Record<string, Row[]> = { recipes: [rec] };
  const errors: unknown[][] = [];
  const log = console.error;
  console.error = (...a: unknown[]) => errors.push(a);
  try {
    const { run } = fakeRun({ missing: 1 });
    assert.equal(await speechWorker(fakePb(db), cfg, run)(), 0);
    assert.match(String(errors[0][1]), /piper wrote \d+ WAV files for \d+ lines/);
    assert.equal(rec.speech_pending, true);
    assert.equal(db.speech_audio.length, 0);
  } finally {
    console.error = log;
  }
});

test("the temporary folder is removed, after success and after a failure", async () => {
  for (const failPiper of [undefined, () => true]) {
    const db: Record<string, Row[]> = { recipes: [recipe()] };
    const log = console.error;
    console.error = () => {};
    try {
      const { run, calls } = fakeRun({ failPiper });
      await speechWorker(fakePb(db), cfg, run)();
      const piper = calls.find((c) => c.bin === "piper")!;
      const tmp = dirname(piper.args[piper.args.indexOf("--output-dir") + 1]);
      assert.match(tmp, /sobremesa-voz-/);
      await assert.rejects(access(tmp), `${tmp} left behind`);
    } finally {
      console.error = log;
    }
  }
});

test("a Piper failure leaves speech_pending, doesn't throw, and lets the next record go first", async () => {
  const broken = recipe({ id: "rec1", updated: "2026-11-13 09:00:00.000Z" });
  const note: Row = { id: "note1", status: "published", speech_pending: true, updated: "2026-11-13 10:00:00.000Z", title: "La tía", body: "Cada Navidad hacía tamales." };
  const db: Record<string, Row[]> = { recipes: [broken], notes: [note] };
  const errors: unknown[][] = [];
  const log = console.error;
  console.error = (...a: unknown[]) => errors.push(a);
  let t = 0;
  try {
    const fail = fakeRun({ failPiper: (input) => input.includes("cabrito") });
    const step = speechWorker(fakePb(db), cfg, fail.run, () => t);
    assert.equal(await step(), 0);
    assert.equal(broken.speech_pending, true);
    assert.match(String(errors[0][0]), /recipes\/rec1/);
    assert.equal(db.speech_audio.length, 0, "no audio for the broken recipe");

    // Next cycle: the broken recipe waits; the note is done.
    assert.equal(await step(), 1);
    assert.equal(note.speech_pending, false);
    assert.deepEqual(db.speech_audio.map((r) => [r.note, r.section]), [["note1", "memory"]]);
    assert.equal(await step(), 0, "nothing else to do while the broken one waits");
    t += 10 * 60_000;
    await step();
    assert.equal(fail.calls.filter((c) => c.bin === "piper").length, 3, "retried after the wait");
  } finally {
    console.error = log;
  }
});

test("an edit during synthesis keeps speech_pending for the next cycle", async () => {
  const rec = recipe();
  const db: Record<string, Row[]> = { recipes: [rec] };
  const { run } = fakeRun({ during: () => Object.assign(rec, { instructions: "1. Otro.", updated: "2026-11-13 10:00:05.000Z" }) });
  assert.equal(await speechWorker(fakePb(db), cfg, run)(), 1);
  assert.equal(rec.speech_pending, true);
});

test("nothing pending: no work (a draft or archived record keeps its mark but is not voiced)", async () => {
  const db: Record<string, Row[]> = {
    recipes: [recipe({ speech_pending: false }), recipe({ id: "rec2", status: "draft" }), recipe({ id: "rec3", status: "archived" })],
    notes: [{ id: "note1", status: "archived", speech_pending: true, title: "La tía", body: "Tamales." }],
  };
  const { run, calls } = fakeRun();
  assert.equal(await speechWorker(fakePb(db), cfg, run)(), 0);
  assert.equal(calls.length, 0);
});

test("voices are pinned to one revision with their SHA-256", () => {
  for (const voice of ["es_MX-claude-high", "es_MX-ald-medium"]) {
    const files = speechConfig({ PIPER_BIN: "p", PIPER_VOICE: voice })!.voiceFiles;
    assert.deepEqual(files.map((f) => f.name), [`${voice}.onnx.json`, `${voice}.onnx`]);
    for (const f of files) {
      assert.match(f.url, /^https:\/\/huggingface\.co\/rhasspy\/piper-voices\/resolve\/[0-9a-f]{40}\/es\/es_MX\//);
      assert.match(f.sha256, /^[0-9a-f]{64}$/);
    }
  }
});

test("voice files: downloaded once, checked, and deleted when the checksum doesn't match", async () => {
  const realFetch = globalThis.fetch;
  const fetched: string[] = [];
  let body = "the voice";
  globalThis.fetch = (async (url: string) => { fetched.push(url); return new Response(body); }) as typeof fetch;
  try {
    const dir = await mkdtemp(join(tmpdir(), "voz-dl-"));
    const files = [{ name: "v.onnx.json", url: "https://x/v.onnx.json", sha256: sha("the voice") },
      { name: "v.onnx", url: "https://x/v.onnx", sha256: sha("the voice") }];
    const c = { ...cfg, voice: "v", modelsDir: dir, voiceFiles: files };
    assert.equal(await voiceModel(c), join(dir, "piper", "v.onnx"));
    assert.deepEqual(fetched, ["https://x/v.onnx.json", "https://x/v.onnx"]);
    await writeFile(join(dir, "piper", "v.onnx"), "changed after the check");
    await voiceModel(c);
    assert.equal(fetched.length, 2, "not downloaded again");
    assert.equal(await readFile(join(dir, "piper", "v.onnx"), "utf8"), "changed after the check", "checked once per process");

    // A corrupted download: clear error, file deleted.
    body = "tampered";
    const bad = { ...c, modelsDir: await mkdtemp(join(tmpdir(), "voz-dl-")) };
    await assert.rejects(voiceModel(bad), /voice file v\.onnx\.json has SHA-256 [0-9a-f]{64}, expected [0-9a-f]{64}/);
    await assert.rejects(access(join(bad.modelsDir, "piper", "v.onnx.json")), "the bad file is deleted");
  } finally {
    globalThis.fetch = realFetch;
  }
});

test("a voice file already on disk with a wrong checksum is deleted and the record stays pending", async () => {
  const wrong = { ...cfg, voiceFiles: cfg.voiceFiles.map((f) => ({ ...f, sha256: sha("something else") })) };
  const rec = recipe();
  const log = console.error;
  const errors: unknown[][] = [];
  console.error = (...a: unknown[]) => errors.push(a);
  try {
    const { run, calls } = fakeRun();
    assert.equal(await speechWorker(fakePb({ recipes: [rec] }), wrong, run)(), 0);
    assert.equal(calls.length, 0, "Piper never runs with an unverified voice");
    assert.equal(rec.speech_pending, true);
    assert.match(String(errors[0][1]), /SHA-256/);
    await assert.rejects(access(join(cfg.modelsDir, "piper", "es_MX-claude-high.onnx.json")));
  } finally {
    console.error = log;
  }
});
