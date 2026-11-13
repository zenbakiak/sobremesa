"use client";

import { useSyncExternalStore } from "react";
import { t } from "@/lib/i18n";
import { announce, unlock } from "./useSpeech";

// "Avísame cuando termines este paso" (PRD-08): several timers at once, each against its end time (`Date.now()`), not
// counted ticks, so a tab the phone froze fires the late ones as soon as it comes back. They live only in this tab.
// While any is on, the screen is kept awake if the browser can.

/** `src` is the notice's MP3; `message` what it says (for the notification and screen readers). */
type Timer = { end: number; src: string; message: string };

const listeners = new Set<() => void>();
const timers = new Map<string, Timer>();
/** What the last timer to end said, per key (for its `aria-live`). */
const said = new Map<string, string>();
let now = 0;
let tick: ReturnType<typeof setInterval> | undefined;
let lock: WakeLockSentinel | undefined;
let locking = false;

function emit() {
  listeners.forEach((l) => l());
}

/** Sound, vibration and (if allowed) a notification for an ended timer. */
function ring(key: string, { src, message }: Timer) {
  said.set(key, message);
  announce(src);
  navigator.vibrate?.([300, 150, 300]);
  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    try {
      new Notification(t("site.name"), { body: message });
    } catch {
      // Android Chrome only notifies from a service worker: the voice and the vibration already told.
    }
  }
}

/** Rings every timer whose end has passed and keeps the clock (and the screen) going while any is left. */
function check() {
  now = Date.now();
  for (const [key, timer] of timers) {
    if (timer.end <= now) {
      timers.delete(key);
      ring(key, timer);
    }
  }
  sync();
  emit();
}

function onVisible() {
  if (document.visibilityState !== "visible") return;
  check();
  keepAwake(); // the browser lets go of the lock when the tab hides
}

/** Asks for the screen to stay on; where it can't (no API, denied, hidden tab) the timers go on without it. */
function keepAwake() {
  if (locking || (lock && !lock.released) || !timers.size || !navigator.wakeLock) return;
  locking = true;
  navigator.wakeLock
    .request("screen")
    .then((sentinel) => {
      lock = sentinel;
      if (!timers.size) letSleep();
    })
    .catch(() => undefined)
    .finally(() => (locking = false));
}

function letSleep() {
  lock?.release().catch(() => undefined);
  lock = undefined;
}

/** Starts or stops the second hand, the visibility listener and the screen lock with the first and last timer. */
function sync() {
  if (timers.size && !tick) {
    tick = setInterval(check, 1000);
    document.addEventListener("visibilitychange", onVisible);
    keepAwake();
  } else if (!timers.size && tick) {
    clearInterval(tick);
    tick = undefined;
    document.removeEventListener("visibilitychange", onVisible);
    letSleep();
  }
}

/** Starts a timer of `minutes` under `key`; at its end the notice `src` plays. Called from the gesture of ticking a
 *  box: that gesture unlocks the page's audio for later (iOS) and asks for permission to notify (never on load,
 *  only while the person hasn't answered). */
export function startTimer(key: string, minutes: number, src: string, message: string) {
  unlock(src);
  if (typeof Notification !== "undefined" && Notification.permission === "default") {
    Promise.resolve(Notification.requestPermission()).catch(() => undefined);
  }
  now = Date.now();
  said.delete(key);
  timers.set(key, { end: now + minutes * 60_000, src, message });
  sync();
  emit();
}

export function cancelTimer(key: string) {
  if (!timers.delete(key)) return;
  sync();
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Milliseconds left of the timer under `key` (undefined when off) and what it said when it ended. */
export function useStepTimer(key: string) {
  const end = useSyncExternalStore(
    subscribe,
    () => timers.get(key)?.end,
    () => undefined,
  );
  const clock = useSyncExternalStore(
    subscribe,
    () => now,
    () => 0,
  );
  const done = useSyncExternalStore(
    subscribe,
    () => said.get(key) ?? "",
    () => "",
  );
  return { left: end === undefined ? undefined : Math.max(end - clock, 0), done };
}

/** "04:05", "1:00:00": what is left, rounded up to the second. */
export function formatLeft(ms: number): string {
  const s = Math.ceil(ms / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}
