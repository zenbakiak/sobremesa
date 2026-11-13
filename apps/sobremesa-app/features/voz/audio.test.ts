import { speechHash, speechSections, type SpeechRecipe } from "@sobremesa/shared";
import { http, HttpResponse } from "msw";
import PocketBase from "pocketbase";
import { afterEach, describe, expect, it, vi } from "vitest";
import { server } from "@/lib/test/msw";
import { getSpeechAudio, sectionAudio, type SpeechAudio } from "./audio";

afterEach(() => vi.restoreAllMocks());

const recipe: SpeechRecipe = {
  instructions: "1. Lava el maíz.\n2. Hornea 20 min.",
  story: "",
  ingredient_lines: [{ text: "1 tz de leche" }],
  servings: 0,
  yield: "",
};
const params = { sentence_silence: 0.35 };

/** A row made by the worker for `section` of `recipe`, with `voice`, from the current text unless `stale`. */
async function row(
  section: string,
  voice = "es_MX-claude-high",
  stale = false,
  rowParams: SpeechAudio["params"] = params,
): Promise<SpeechAudio> {
  const s = speechSections(recipe).find((x) => x.key === section);
  if (!s) throw new Error(`no section ${section}`);
  const sentences = stale ? [...s.sentences, "Texto viejo."] : s.sentences;
  return {
    id: section.replace(/\W/g, ""),
    collectionId: "sm_speech",
    section,
    hash: await speechHash(sentences, voice, rowParams ?? {}),
    voice,
    params: rowParams,
    audio: `${section.replace(/\W/g, "-")}.mp3`,
  };
}

describe("sectionAudio", () => {
  it("gives the MP3 URL of every section whose hash matches its current text, with the row's voice", async () => {
    const rows = [await row("step:1"), await row("notice:2", "es_MX-ald-medium")];
    expect(await sectionAudio(recipe, rows)).toEqual({
      "step:1": "http://127.0.0.1:8090/api/files/sm_speech/step1/step-1.mp3",
      "notice:2": "http://127.0.0.1:8090/api/files/sm_speech/notice2/notice-2.mp3",
    });
  });

  it("leaves out a section whose text changed since, or without row, or without file", async () => {
    const empty = { ...(await row("ingredients")), audio: "" };
    const rows = [await row("step:1", undefined, true), empty];
    expect(await sectionAudio(recipe, rows)).toEqual({});
  });

  it("recomputes with the parameters each row says it was made with", async () => {
    const other = await row("step:1", undefined, false, { sentence_silence: 0.5 });
    const none = await row("step:2", undefined, false, null);
    expect(Object.keys(await sectionAudio(recipe, [other, none]))).toEqual(["step:1", "step:2"]);
  });

  it("leaves out a row whose params are not the ones in its hash", async () => {
    const lying = { ...(await row("step:1")), params: { sentence_silence: 0.5 } };
    expect(await sectionAudio(recipe, [lying])).toEqual({});
  });

  it("leaves out rows of sections the text no longer has", async () => {
    const gone = { ...(await row("step:1")), section: "step:9" };
    expect(await sectionAudio(recipe, [gone])).toEqual({});
  });
});

describe("getSpeechAudio", () => {
  const pb = new PocketBase("http://pb.test");

  it("lists the rows of the record", async () => {
    let filter = "";
    server.use(
      http.get("http://pb.test/api/collections/speech_audio/records", ({ request }) => {
        filter = new URL(request.url).searchParams.get("filter") ?? "";
        return HttpResponse.json({
          page: 1,
          perPage: 1000,
          totalItems: 1,
          totalPages: 1,
          items: [{ id: "a" }],
        });
      }),
    );
    expect(await getSpeechAudio(pb, "recipe", "r1")).toEqual([{ id: "a" }]);
    expect(filter).toBe('recipe = "r1"');
  });

  it("logs a failure and gives no rows (the page shows no ▶)", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    server.use(
      http.get("http://pb.test/api/collections/speech_audio/records", () =>
        HttpResponse.json({ message: "boom" }, { status: 500 }),
      ),
    );
    expect(await getSpeechAudio(pb, "note", "n1")).toEqual([]);
    expect(log).toHaveBeenCalled();
  });
});
