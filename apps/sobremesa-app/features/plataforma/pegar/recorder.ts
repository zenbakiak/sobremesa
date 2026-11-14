// The audio recorder of "Pegar un recuerdo" (PRD-11 §7, decision 4), WhatsApp style: the rules without the browser
// (format, file name, clock, states), so they are tested in recorder.test.ts; useRecorder.ts drives MediaRecorder.

/** Five minutes at most: then it stops by itself. */
export const MAX_SECONDS = 5 * 60;

/** In order of preference: Chrome and Firefox write WebM/Opus, Safari (iOS too) only MP4/AAC, older Firefox Ogg. */
export const RECORD_TYPES = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"];

/** The first type the browser can record, or undefined to let it choose. */
export const pickMimeType = (isSupported: (type: string) => boolean) => RECORD_TYPES.find(isSupported);

/** The file type for a recorder's type: without codecs, and as audio (Safari may say video/mp4 for an audio-only
 *  MP4). The server sniffs the content anyway (server/notes.go, mediaRules). */
export function audioType(mime: string) {
  const base = mime.split(";")[0].trim().toLowerCase();
  return base.startsWith("video/") ? `audio/${base.slice("video/".length)}` : base || "audio/webm";
}

const EXTENSIONS: Record<string, string> = {
  "audio/webm": ".webm",
  "audio/mp4": ".m4a",
  "audio/ogg": ".ogg",
};

/** The name of a recording: "grabacion.webm", ".m4a" or ".ogg" after its type. */
export const recordingName = (mime: string) => `grabacion${EXTENSIONS[audioType(mime)] ?? ".webm"}`;

/** "0:07", "4:59", "5:00". */
export function formatClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Why recording didn't start: the person said no, there is no microphone, the browser can't record, or something
 *  else went wrong. */
export type RecordError = "denied" | "nodevice" | "unsupported" | "failed";

/** A getUserMedia or MediaRecorder error, by its DOMException name. */
export function recordError(err: unknown): RecordError {
  const name = err instanceof Error || err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError" || name === "SecurityError") return "denied";
  if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError")
    return "nodevice";
  if (name === "NotSupportedError") return "unsupported";
  return "failed";
}

export type RecorderState =
  | { status: "idle" }
  | { status: "requesting" }
  | { status: "recording" }
  | { status: "recorded"; limited: boolean }
  | { status: "error"; error: RecordError };

export type RecorderEvent =
  | { type: "start" }
  | { type: "granted" }
  | { type: "stopped"; limited: boolean }
  | { type: "fail"; error: RecordError }
  | { type: "reset" };

/** The recorder's states: idle → requesting (asking for the microphone) → recording → recorded, or error. Events
 *  that don't fit the current state are ignored (a late "granted" after leaving, a double "stopped"). */
export function recorderReducer(state: RecorderState, event: RecorderEvent): RecorderState {
  switch (event.type) {
    case "start":
      return state.status === "requesting" || state.status === "recording" ? state : { status: "requesting" };
    case "granted":
      return state.status === "requesting" ? { status: "recording" } : state;
    case "stopped":
      return state.status === "recording" ? { status: "recorded", limited: event.limited } : state;
    case "fail":
      return { status: "error", error: event.error };
    case "reset":
      return { status: "idle" };
  }
}
