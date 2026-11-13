"use client";

import { useSyncExternalStore } from "react";

// One player per page for the pre-generated MP3s (PRD-09): a single <audio> element, so starting a section stops the
// one before. Notices (a step's time is up) wait behind another notice instead of cutting it off. The server and the
// first client render say "silent" (server snapshot), so nothing differs during hydration.

const listeners = new Set<() => void>();
/** Which reading is on (a `speak` key), or "" when silent. */
let playing = "";
/** Notices still to play after the current one. */
let queued: string[] = [];
/** Bumped on every start and stop, so a late `play()` rejection never stops the next reading. */
let run = 0;
let element: HTMLAudioElement | undefined;

function setPlaying(key: string) {
  playing = key;
  listeners.forEach((l) => l());
}

function audio(): HTMLAudioElement {
  if (!element) {
    element = new Audio();
    element.preload = "auto";
    element.addEventListener("ended", () => {
      const next = queued.shift();
      if (next) play(next);
      else setPlaying("");
    });
    element.addEventListener("error", () => element?.getAttribute("src") && stop());
  }
  return element;
}

function play(src: string) {
  const mine = ++run;
  const a = audio();
  a.muted = false;
  a.src = src;
  // Refused (no gesture yet on iOS, a broken file): back to silence, unless something else started meanwhile.
  Promise.resolve(a.play()).catch(() => mine === run && stop());
}

/** Plays `src` under `key`, stopping whatever was on (other notices waiting included). */
export function speak(key: string, src: string) {
  queued = [];
  setPlaying(key);
  play(src);
}

/** Key of what `announce` plays. */
export const ANNOUNCEMENT = "aviso";

/** Plays a notice: it interrupts a section being read, but waits behind another notice so none is cut off. */
export function announce(src: string) {
  if (playing === ANNOUNCEMENT) queued.push(src);
  else speak(ANNOUNCEMENT, src);
}

/** Silences the page. */
export function stop() {
  run++;
  queued = [];
  element?.pause();
  setPlaying("");
}

/** Stops only if `key` is the reading on (a button leaving the page). */
export function stopIf(key: string) {
  if (playing === key) stop();
}

/** iOS plays audio only from a gesture: called from one (ticking a notice box), this plays `src` muted on the page's
 *  element and pauses it at once, so the notice can sound later without a gesture. Not while something plays. */
export function unlock(src: string) {
  if (playing) return;
  const mine = ++run;
  const a = audio();
  a.muted = true;
  a.src = src;
  Promise.resolve(a.play())
    .then(() => mine === run && a.pause())
    .catch(() => undefined)
    .finally(() => mine === run && (a.muted = false));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Which `speak` key is on ("" when silent; always "" on the server). */
export function usePlaying() {
  return useSyncExternalStore(
    subscribe,
    () => playing,
    () => "",
  );
}
