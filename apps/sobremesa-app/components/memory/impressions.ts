import { track } from "@/lib/stats";

let queued: string[] = [];

/** Counts one impression of `target`; the cards that render together go in one request (a page of the album is
 *  20 cards, not 20 calls). */
export function queueImpression(target: string) {
  if (queued.push(target) > 1) return;
  setTimeout(() => {
    const targets = [...new Set(queued)];
    queued = [];
    track("impression", targets);
  }, 0);
}
