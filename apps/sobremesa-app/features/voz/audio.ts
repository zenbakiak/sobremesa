// Which pre-generated MP3 (PRD-09, `speech_audio`) each ▶ and each notice plays. A section gets its audio only when
// the row's hash is the one of the text shown now: `speechHash` of the same `speechSections` the worker read, with the
// voice and the synthesis parameters the row says went into its hash (docs/api.md). Tested in audio.test.ts.

import {
  speechHash,
  speechSections,
  type SpeechNote,
  type SpeechParams,
  type SpeechRecipe,
} from "@sobremesa/shared";
import type PocketBase from "pocketbase";
import { cacheMode } from "@/lib/cache";
import { fileUrl } from "@/lib/pb";

/** A `speech_audio` row, the fields the page needs. */
export type SpeechAudio = {
  id: string;
  collectionId: string;
  section: string;
  hash: string;
  voice: string;
  /** What went into the hash besides the sentences and the voice, e.g. `{ "sentence_silence": 0.35 }`. */
  params: SpeechParams | null;
  audio: string;
};

/** MP3 URL by section key (`ingredients`, `step:3`, `notice:3`, `h4:story:1`…); a section without audio is missing. */
export type SectionAudio = Record<string, string>;

/** The URL of every section of `record` whose row was made from its current text. */
export async function sectionAudio(
  record: SpeechRecipe | SpeechNote,
  rows: SpeechAudio[],
): Promise<SectionAudio> {
  const bySection = new Map(rows.map((r) => [r.section, r]));
  const out: SectionAudio = {};
  for (const s of speechSections(record)) {
    const row = bySection.get(s.key);
    if (row?.audio && row.hash === (await speechHash(s.sentences, row.voice, row.params ?? {}))) {
      out[s.key] = fileUrl(row, row.audio);
    }
  }
  return out;
}

/** The rows of a recipe or a note. The API rules only let them be read once the record is published; any other
 *  failure is logged and the page shows no ▶ (it still works). */
export async function getSpeechAudio(
  pb: PocketBase,
  parent: "recipe" | "note",
  id: string,
): Promise<SpeechAudio[]> {
  try {
    return await pb.collection("speech_audio").getFullList<SpeechAudio>({
      filter: pb.filter(`${parent} = {:id}`, { id }),
      fields: "id,collectionId,section,hash,voice,params,audio",
      requestKey: null,
    });
  } catch (err) {
    if (cacheMode(process.env).edge) throw err; // a 5xx the edge won't keep (lib/cache.ts publicRead)
    console.error("speech_audio: could not list the audio of", parent, id, err);
    return [];
  }
}
