import { vi } from "vitest";

/** Spies on `HTMLMediaElement` (jsdom plays nothing): records every `play()` with the element's `src` and whether it
 *  was muted. Undo with `vi.restoreAllMocks()`. */
export function mockAudio() {
  const plays: { src: string; muted: boolean; el: HTMLMediaElement }[] = [];
  const play = vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(function (
    this: HTMLMediaElement,
  ) {
    plays.push({ src: this.src, muted: this.muted, el: this });
    return Promise.resolve();
  });
  const pause = vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  const heard = () => plays.filter((p) => !p.muted);
  return {
    play,
    pause,
    /** The MP3s played aloud (muted unlocks left out), in order. */
    played: () => heard().map((p) => p.src),
    /** The MP3 that plays now finishes. */
    end: () => heard().at(-1)?.el.dispatchEvent(new Event("ended")),
  };
}

/** A section's MP3 URL, as `sectionAudio` builds it. */
export const mp3 = (name: string) => `http://127.0.0.1:8090/api/files/speech_audio/${name}/${name}.mp3`;
