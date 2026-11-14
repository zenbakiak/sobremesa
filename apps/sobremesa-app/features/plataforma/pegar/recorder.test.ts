import { describe, expect, it } from "vitest";
import {
  audioType,
  formatClock,
  pickMimeType,
  recordError,
  recorderReducer,
  type RecorderState,
  recordingName,
} from "./recorder";
import { AUDIO_TYPES } from "./schema";

describe("pickMimeType", () => {
  it("takes WebM/Opus first, then MP4 (Safari), then Ogg; nothing when none is supported", () => {
    expect(pickMimeType(() => true)).toBe("audio/webm;codecs=opus");
    expect(pickMimeType((t) => t === "audio/mp4" || t.startsWith("audio/ogg"))).toBe("audio/mp4");
    expect(pickMimeType((t) => t.startsWith("audio/ogg"))).toBe("audio/ogg;codecs=opus");
    expect(pickMimeType(() => false)).toBeUndefined();
  });
});

describe("audioType and recordingName", () => {
  it("drops the codecs, names the file after its type and keeps it among the form's audio types", () => {
    expect([audioType("audio/webm;codecs=opus"), recordingName("audio/webm;codecs=opus")]).toEqual([
      "audio/webm",
      "grabacion.webm",
    ]);
    expect([audioType("audio/mp4"), recordingName("audio/mp4")]).toEqual(["audio/mp4", "grabacion.m4a"]);
    expect([audioType("audio/ogg; codecs=opus"), recordingName("audio/ogg;codecs=opus")]).toEqual([
      "audio/ogg",
      "grabacion.ogg",
    ]);
    for (const t of ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"])
      expect(AUDIO_TYPES).toContain(audioType(t));
  });

  it("reads Safari's video/mp4 of an audio-only take as audio, and an unknown type as WebM", () => {
    expect(audioType("video/mp4")).toBe("audio/mp4");
    expect(recordingName("video/mp4")).toBe("grabacion.m4a");
    expect(audioType("")).toBe("audio/webm");
    expect(recordingName("audio/x-raro")).toBe("grabacion.webm");
  });
});

describe("formatClock", () => {
  it("writes minutes and two-digit seconds", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(7.9)).toBe("0:07");
    expect(formatClock(299)).toBe("4:59");
    expect(formatClock(300)).toBe("5:00");
    expect(formatClock(-3)).toBe("0:00");
  });
});

describe("recordError", () => {
  const named = (name: string) => new DOMException("", name);
  it("tells a refusal, a missing microphone and a browser that can't record apart", () => {
    expect(recordError(named("NotAllowedError"))).toBe("denied");
    expect(recordError(named("SecurityError"))).toBe("denied");
    expect(recordError(named("NotFoundError"))).toBe("nodevice");
    expect(recordError(named("NotReadableError"))).toBe("nodevice");
    expect(recordError(named("NotSupportedError"))).toBe("unsupported");
    expect(recordError(new Error("boom"))).toBe("failed");
    expect(recordError("boom")).toBe("failed");
  });
});

describe("recorderReducer", () => {
  const run = (...events: Parameters<typeof recorderReducer>[1][]) =>
    events.reduce<RecorderState>(recorderReducer, { status: "idle" });

  it("goes idle → requesting → recording → recorded", () => {
    expect(run({ type: "start" })).toEqual({ status: "requesting" });
    expect(run({ type: "start" }, { type: "granted" })).toEqual({ status: "recording" });
    expect(run({ type: "start" }, { type: "granted" }, { type: "stopped", limited: true })).toEqual({
      status: "recorded",
      limited: true,
    });
  });

  it("ignores what doesn't fit: a second start, a grant without asking, a stop without recording", () => {
    expect(run({ type: "start" }, { type: "granted" }, { type: "start" })).toEqual({ status: "recording" });
    expect(run({ type: "granted" })).toEqual({ status: "idle" });
    expect(run({ type: "stopped", limited: false })).toEqual({ status: "idle" });
  });

  it("fails from anywhere and starts over after a failure, a reset or a recording", () => {
    const failed = run({ type: "start" }, { type: "fail", error: "denied" });
    expect(failed).toEqual({ status: "error", error: "denied" });
    expect(recorderReducer(failed, { type: "start" })).toEqual({ status: "requesting" });
    expect(run({ type: "start" }, { type: "granted" }, { type: "reset" })).toEqual({ status: "idle" });
    expect(
      run({ type: "start" }, { type: "granted" }, { type: "stopped", limited: false }, { type: "start" }),
    ).toEqual({ status: "requesting" });
  });
});
