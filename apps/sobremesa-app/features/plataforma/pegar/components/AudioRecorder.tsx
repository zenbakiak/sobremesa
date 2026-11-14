"use client";

import type { Ref } from "react";
import { MicIcon, SquareIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { formatClock } from "../recorder";
import type { useRecorder } from "../useRecorder";

/** The recorder's part of the audio box: the round "Grabar ahora" button with the mock's text; while recording, a
 *  red dot, the time (a `timer`, which screen readers don't read every second) and "Detener"; and why it can't
 *  record, when it can't. Without a recorder in the browser, only the reason shows. Errors of a take are said by
 *  AudioFields, so they show also when a take is already in hand; AudioFields also moves the focus (`micRef`,
 *  `stopRef`). */
export function AudioRecorder({
  recorder,
  supported,
  onStart,
  onStop,
  micRef,
  stopRef,
}: {
  recorder: ReturnType<typeof useRecorder>;
  supported: boolean;
  onStart: () => void;
  onStop: () => void;
  micRef: Ref<HTMLButtonElement>;
  stopRef: Ref<HTMLButtonElement>;
}) {
  const { state, seconds } = recorder;

  if (state.status === "recording") {
    return (
      <div className="flex min-w-0 flex-[1_1_14rem] items-center gap-4">
        <span aria-hidden className="size-4 shrink-0 rounded-full bg-primary motion-safe:animate-pulse" />
        {/* Only "Grabando" is announced; the time is a timer, outside the live region. */}
        <div className="flex flex-col">
          <p role="status" className="text-xl font-medium italic">
            {t("pegarRecuerdo.recording")}
          </p>
          <p className="font-cuenta text-base text-muted-foreground tabular-nums">
            <span role="timer">{formatClock(seconds)}</span> {t("pegarRecuerdo.recordingOf")}
          </p>
        </div>
        <Button
          ref={stopRef}
          type="button"
          variant="secondary"
          className="ml-auto h-11 px-5 text-base"
          onClick={onStop}
        >
          <SquareIcon aria-hidden className="fill-current" />
          {t("pegarRecuerdo.stop")}
        </Button>
      </div>
    );
  }

  // While permission is asked the button only says it is busy: a disabled button would lose the focus (browsers
  // drop it), and nothing would bring it back if the answer is no.
  const asking = state.status === "requesting";
  return (
    <div className="flex min-w-0 flex-[1_1_14rem] flex-col gap-3">
      <div className="flex items-center gap-5">
        {supported && (
          <button
            ref={micRef}
            type="button"
            aria-label={t("pegarRecuerdo.record")}
            aria-disabled={asking || undefined}
            onClick={() => {
              if (!asking) onStart();
            }}
            className="flex size-18 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground hover:bg-primary/90 aria-disabled:opacity-60"
          >
            <MicIcon aria-hidden className="size-8" />
          </button>
        )}
        <div className="flex flex-col gap-1">
          {supported && (
            <p aria-hidden className="text-xl font-medium italic">
              {t("pegarRecuerdo.record")}
            </p>
          )}
          <p className="text-muted-foreground">{t("pegarRecuerdo.audioIntro")}</p>
        </div>
      </div>
      {asking && <p role="status">{t("pegarRecuerdo.requesting")}</p>}
      {!supported && <p className="text-base">{t("pegarRecuerdo.recordError.unsupported")}</p>}
    </div>
  );
}
