"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import {
  audioType,
  MAX_SECONDS,
  pickMimeType,
  recordError,
  recorderReducer,
  recordingName,
} from "./recorder";

/** Whether this browser can record: MediaRecorder and getUserMedia (absent on plain HTTP and in old browsers). */
export const canRecord = () =>
  typeof MediaRecorder !== "undefined" &&
  typeof navigator !== "undefined" &&
  !!navigator.mediaDevices?.getUserMedia;

type Take = {
  stream: MediaStream;
  recorder: MediaRecorder;
  ticker?: ReturnType<typeof setInterval>;
  limit?: ReturnType<typeof setTimeout>;
  limited: boolean;
  discard: boolean;
};

/** Records from the microphone: `start` asks for it and records, `stop` hands the take to `onRecorded` as a File
 *  (as if it had been uploaded), and it stops alone at five minutes. The microphone is released when a take ends,
 *  and a take in progress is dropped when the component goes away (another kind, another page). */
export function useRecorder(onRecorded: (file: File) => void) {
  const [state, dispatch] = useReducer(recorderReducer, { status: "idle" });
  const [seconds, setSeconds] = useState(0);
  const take = useRef<Take | undefined>(undefined);
  const mounted = useRef(true);
  const done = useRef(onRecorded);
  useEffect(() => {
    done.current = onRecorded;
  });

  /** Ends the take: timers off and every track of the microphone stopped (the browser's "recording" mark goes). */
  const release = (t: Take) => {
    clearInterval(t.ticker);
    clearTimeout(t.limit);
    t.stream.getTracks().forEach((track) => track.stop());
    if (take.current === t) take.current = undefined;
  };

  const stop = () => {
    const t = take.current;
    if (t && t.recorder.state !== "inactive") t.recorder.stop();
  };

  const start = async () => {
    if (!canRecord()) return dispatch({ type: "fail", error: "unsupported" });
    dispatch({ type: "start" });
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (err) {
      return dispatch({ type: "fail", error: recordError(err) });
    }
    if (!mounted.current) return stream.getTracks().forEach((track) => track.stop());
    const mimeType = pickMimeType((type) => MediaRecorder.isTypeSupported(type));
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    } catch (err) {
      stream.getTracks().forEach((track) => track.stop());
      return dispatch({ type: "fail", error: recordError(err) });
    }

    const chunks: Blob[] = [];
    const t: Take = { stream, recorder, limited: false, discard: false };
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorder.onstop = () => {
      release(t);
      if (t.discard) return;
      const type = audioType(recorder.mimeType || mimeType || chunks[0]?.type || "");
      dispatch({ type: "stopped", limited: t.limited });
      done.current(new File(chunks, recordingName(type), { type }));
    };
    recorder.onerror = () => {
      t.discard = true;
      release(t);
      dispatch({ type: "fail", error: "failed" });
    };
    take.current = t;
    recorder.start();
    setSeconds(0);
    t.ticker = setInterval(() => setSeconds((s) => Math.min(s + 1, MAX_SECONDS)), 1000);
    t.limit = setTimeout(() => {
      t.limited = true;
      stop();
    }, MAX_SECONDS * 1000);
    dispatch({ type: "granted" });
  };

  /** Back to the start (the recording was removed), dropping a take in progress. */
  const reset = () => {
    const t = take.current;
    if (t) {
      t.discard = true;
      stop();
      release(t);
    }
    dispatch({ type: "reset" });
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      const t = take.current;
      if (!t) return;
      t.discard = true;
      if (t.recorder.state !== "inactive") t.recorder.stop();
      release(t);
    };
  }, []);

  return { state, seconds, start, stop, reset };
}
