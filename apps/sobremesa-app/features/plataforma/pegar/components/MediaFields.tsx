"use client";

import { useEffect, useRef, useState } from "react";
import { useFormContext, useWatch } from "react-hook-form";
import { MicIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { randomId } from "@/lib/random-id";
import { EditorField } from "../../editor/components/EditorField";
import { AUDIO_TYPES, fileProblem, VIDEO_TYPES, type PasteValues } from "../schema";
import { canRecord, useRecorder } from "../useRecorder";
import { AudioRecorder } from "./AudioRecorder";
import { ChosenFile } from "./ChosenFile";
import { DropZone } from "./DropZone";
import { inputClass } from "./TextFields";

/** The one file of a video or an audio: picked (checked for type and size first) or removed. */
function useOneFile(name: "video" | "audio") {
  const form = useFormContext<PasteValues>();
  const files = useWatch({ control: form.control, name });
  const [problem, setProblem] = useState<string>();
  const errors = form.formState.errors[name];
  const set = (next: PasteValues["video"]) =>
    form.setValue(name, next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const pick = (picked: File[]) => {
    const file = picked[0];
    if (!file) return;
    const why = fileProblem(name, file);
    setProblem(why);
    if (!why) set([{ key: randomId(), file, caption: "", alt: "" }]);
  };
  const error = problem ?? errors?.message ?? errors?.root?.message ?? errors?.[0]?.file?.message;
  return { file: files[0], pick, remove: () => set([]), error };
}

function FileError({ id, error }: { id: string; error?: string }) {
  if (!error) return null;
  return (
    <p id={id} role="alert" className="text-base text-destructive">
      {error}
    </p>
  );
}

/** A video: an MP4 (drop zone) or a YouTube or Vimeo link, never both (each is locked while the other is set), and
 *  its caption. */
export function VideoFields() {
  const form = useFormContext<PasteValues>();
  const video = useOneFile("video");
  const link = useWatch({ control: form.control, name: "link" }).trim();
  const { errors } = form.formState;

  return (
    <>
      {video.file ? (
        <ChosenFile f={video.file} media="video" onRemove={video.remove} />
      ) : (
        <DropZone
          id="pegar-video"
          text={t("pegarRecuerdo.drop")}
          pick={t("pegarRecuerdo.pick")}
          help={t(link ? "pegarRecuerdo.fileBlocked" : "pegarRecuerdo.help.video")}
          accept={VIDEO_TYPES}
          disabled={!!link}
          invalid={!!video.error}
          describedBy={video.error ? "pegar-video-help pegar-video-error" : "pegar-video-help"}
          onFiles={video.pick}
        />
      )}
      <FileError id="pegar-video-error" error={video.error} />
      <EditorField
        id="pegar-link"
        label={t("pegarRecuerdo.link")}
        hint={t(video.file ? "pegarRecuerdo.linkBlocked" : "pegarRecuerdo.linkHint")}
        error={errors.link?.message}
      >
        {(a11y) => (
          <Input
            {...a11y}
            {...form.register("link")}
            type="url"
            inputMode="url"
            disabled={!!video.file}
            className={inputClass}
          />
        )}
      </EditorField>
      <EditorField id="pegar-caption" label={t("pegarRecuerdo.caption")} error={errors.caption?.message}>
        {(a11y) => (
          <Input
            {...a11y}
            {...form.register("caption")}
            placeholder={t("pegarRecuerdo.captionPlaceholder")}
            className="h-13 bg-background font-postal text-3xl text-postal-tinta md:text-3xl"
          />
        )}
      </EditorField>
    </>
  );
}

/** An audio, recorded here (WhatsApp style, useRecorder) or uploaded (MP3 or WAV): either one fills the same field
 *  and passes the same checks. Once there is one it can be heard, recorded again or removed; a new take that fails
 *  keeps the one in hand and says why.
 *  Focus follows only what the person does on the recorder ("Grabar ahora", "Detener", "Volver a grabar"): to
 *  "Detener" when recording starts, then to "Volver a grabar" (or "Grabar ahora") when the take ends or fails. The
 *  five-minute cut or an error of the recorder itself move nothing, and the focus is never taken from elsewhere:
 *  only from the box or from nowhere (the page, after the button that had it went away). */
export function AudioFields() {
  const audio = useOneFile("audio");
  const recorder = useRecorder((file) => audio.pick([file]));
  const [supported] = useState(canRecord);
  const box = useRef<HTMLDivElement>(null);
  const mic = useRef<HTMLButtonElement>(null);
  const stopButton = useRef<HTMLButtonElement>(null);
  const redo = useRef<HTMLButtonElement>(null);
  const acted = useRef(false);
  const { state } = recorder;
  const busy = state.status === "requesting" || state.status === "recording";
  const limited = state.status === "recorded" && state.limited;
  const error = state.status === "error" ? state.error : undefined;

  useEffect(() => {
    if (!acted.current || state.status === "requesting") return;
    acted.current = false;
    const target = state.status === "recording" ? stopButton.current : (redo.current ?? mic.current);
    const at = document.activeElement;
    if (target && (!at || at === document.body || box.current?.contains(at))) target.focus();
  }, [state]);

  const start = () => {
    acted.current = true;
    void recorder.start();
  };
  const stop = () => {
    acted.current = true;
    recorder.stop();
  };
  // An uploaded file replaces whatever the recorder said.
  const upload = (files: File[]) => {
    recorder.reset();
    audio.pick(files);
  };
  const picker = <AudioPicker onFiles={upload} invalid={!!audio.error} disabled={busy} />;

  return (
    <div ref={box} className="flex flex-col gap-6">
      {audio.file && !busy ? (
        <ChosenFile
          f={audio.file}
          media="audio"
          onRemove={() => {
            audio.remove();
            recorder.reset();
          }}
        >
          {supported && (
            // The take in hand stays until a new one replaces it (a refused microphone keeps it).
            <Button ref={redo} type="button" variant="outline" onClick={start}>
              <MicIcon aria-hidden />
              {t("pegarRecuerdo.rerecord")}
            </Button>
          )}
          {error && picker}
        </ChosenFile>
      ) : (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl border bg-background p-6">
          <AudioRecorder
            recorder={recorder}
            supported={supported}
            onStart={start}
            onStop={stop}
            micRef={mic}
            stopRef={stopButton}
          />
          {picker}
        </div>
      )}
      {error && (
        <p role="alert" className="text-base text-destructive">
          {t(`pegarRecuerdo.recordError.${error}`)}
        </p>
      )}
      {limited && audio.file && <p role="status">{t("pegarRecuerdo.limitReached")}</p>}
      <FileError id="pegar-audio-error" error={audio.error} />
    </div>
  );
}

/** "Subir un audio": a label for a hidden file input (the browser's own picker). */
function AudioPicker({
  onFiles,
  invalid,
  disabled,
}: {
  onFiles: (files: File[]) => void;
  invalid: boolean;
  disabled: boolean;
}) {
  return (
    <>
      <input
        id="pegar-audio"
        type="file"
        accept={[...AUDIO_TYPES.slice(0, 3), ".mp3", ".wav"].join(",")}
        aria-invalid={invalid}
        aria-describedby={invalid ? "pegar-audio-error" : undefined}
        disabled={disabled || undefined}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
        className="peer sr-only"
      />
      <Button
        asChild
        variant="outline"
        className="h-11 cursor-pointer px-5 text-base peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-50"
      >
        <label htmlFor="pegar-audio">{t("pegarRecuerdo.uploadAudio")}</label>
      </Button>
    </>
  );
}
