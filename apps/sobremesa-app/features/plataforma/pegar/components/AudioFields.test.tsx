import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import es from "@/messages/es.json";
import { fakePb } from "../fake-pb";
import { PasteForm } from "./PasteForm";

// jsdom has no realtime, no object URLs, no microphone and no MediaRecorder: these stand in for them.
vi.mock("@/lib/live", () => ({ useLive: () => {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

let supported: string[];
let tracks: { stop: ReturnType<typeof vi.fn> }[];
let getUserMedia: ReturnType<typeof vi.fn>;
let recorders: FakeRecorder[];
let answer: () => void;

class FakeRecorder {
  static isTypeSupported = (type: string) => supported.includes(type);
  state: "inactive" | "recording" = "inactive";
  mimeType: string;
  ondataavailable?: (e: { data: Blob }) => void;
  onstop?: () => void;
  onerror?: () => void;
  constructor(_stream: MediaStream, options?: { mimeType?: string }) {
    this.mimeType = options?.mimeType ?? "";
    recorders.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["voz de la abuela"], { type: this.mimeType }) });
    this.onstop?.();
  }
}

/** A microphone that hands a stream with one track, or refuses with `error`. */
function microphone(error?: DOMException) {
  getUserMedia = vi.fn(async () => {
    if (error) throw error;
    const track = { stop: vi.fn() };
    tracks.push(track);
    return { getTracks: () => [track] };
  });
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
}

/** A microphone that answers only when the test calls `answer()`: with a stream, or refusing with `error`. */
function slowMicrophone(error?: DOMException) {
  getUserMedia = vi.fn(
    () =>
      new Promise((resolve, reject) => {
        answer = () => {
          if (error) return reject(error);
          const track = { stop: vi.fn() };
          tracks.push(track);
          resolve({ getTracks: () => [track] });
        };
      }),
  );
  Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
}

let fake: ReturnType<typeof fakePb> | undefined;

async function renderAudio() {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <PasteForm recipe={{ id: "r1", slug: "caldo", title: "Caldo" }} authorId="u1" />
    </QueryClientProvider>,
  );
  await userEvent.click(screen.getByRole("button", { name: /^Audio/ }));
}

const record = () => screen.getByRole("button", { name: es["pegarRecuerdo.record"] });
const stop = () => screen.getByRole("button", { name: es["pegarRecuerdo.stop"] });
const player = () => screen.getByLabelText(es["pegarRecuerdo.listen"]);
const chosen = (name: string) => es["pegarRecuerdo.chosen"].replace("{name}", name);

beforeEach(() => {
  supported = ["audio/webm;codecs=opus", "audio/mp4"];
  tracks = [];
  recorders = [];
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  microphone();
  URL.createObjectURL = vi.fn(() => "blob:grabacion");
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  fake?.restore();
});

describe("AudioFields, recording", () => {
  it("records, stops, lets the take be heard and recorded again", async () => {
    await renderAudio();
    expect(screen.getByRole("heading", { name: es["pegarRecuerdo.heading.audio"] })).toBeInTheDocument();
    await userEvent.click(record());
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(screen.getByText(es["pegarRecuerdo.recording"])).toHaveAttribute("role", "status");
    // The clock is a timer outside the live region: it isn't read out every second.
    expect(screen.getByRole("timer").closest("[role=status]")).toBeNull();
    expect(screen.getByRole("timer")).toHaveTextContent("0:00");
    expect(screen.getByLabelText(es["pegarRecuerdo.uploadAudio"])).toBeDisabled();

    await userEvent.click(stop());
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
    expect(player()).toHaveAttribute("src", "blob:grabacion");

    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] }));
    expect(getUserMedia).toHaveBeenCalledTimes(2);
    expect(screen.queryByText(chosen("grabacion.webm"))).not.toBeInTheDocument();
    await userEvent.click(stop());
    expect(tracks[1].stop).toHaveBeenCalled();
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.removeFile"] }));
    expect(record()).toBeInTheDocument();
  });

  it("moves the focus to «Detener» while recording and to «Volver a grabar» once a take is in", async () => {
    await renderAudio();
    await userEvent.click(record());
    expect(stop()).toHaveFocus();
    await userEvent.click(stop());
    const redo = screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] });
    expect(redo).toHaveFocus();
    await userEvent.click(redo);
    expect(stop()).toHaveFocus();
    await userEvent.click(stop());
    expect(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] })).toHaveFocus();
  });

  it.each([
    ["NotAllowedError", "denied"],
    ["NotFoundError", "nodevice"],
    ["NotReadableError", "nodevice"],
  ])("a retake refused with %s keeps the take, says why and keeps «Subir un audio»", async (name, error) => {
    await renderAudio();
    await userEvent.click(record());
    await userEvent.click(stop());
    microphone(new DOMException("", name));
    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      es[`pegarRecuerdo.recordError.${error}` as keyof typeof es],
    );
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
    expect(player()).toBeInTheDocument();
    expect(screen.getByLabelText(es["pegarRecuerdo.uploadAudio"])).toBeEnabled();
    expect(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] })).toHaveFocus();
  });

  it("an uploaded audio clears what the recorder said", async () => {
    microphone(new DOMException("", "NotAllowedError"));
    await renderAudio();
    await userEvent.click(record());
    expect(screen.getByRole("alert")).toBeInTheDocument();
    await userEvent.upload(
      screen.getByLabelText(es["pegarRecuerdo.uploadAudio"]),
      new File(["mp3"], "abuela.mp3", { type: "audio/mpeg" }),
    );
    expect(screen.getByText(chosen("abuela.mp3"))).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("the five-minute cut while writing the transcription leaves the focus there and keeps the take", async () => {
    vi.useFakeTimers();
    await act(async () => {
      render(
        <QueryClientProvider client={new QueryClient()}>
          <PasteForm recipe={{ id: "r1", slug: "caldo", title: "Caldo" }} authorId="u1" />
        </QueryClientProvider>,
      );
    });
    fireEvent.click(screen.getByRole("button", { name: /^Audio/ }));
    await act(async () => fireEvent.click(record()));
    expect(stop()).toHaveFocus();
    const text = screen.getByLabelText(es["pegarRecuerdo.body.audio"]);
    act(() => text.focus());
    fireEvent.change(text, { target: { value: "La abuela dice" } });

    act(() => vi.advanceTimersByTime(300_000));
    expect(screen.getByText(es["pegarRecuerdo.limitReached"])).toBeInTheDocument();
    expect(text).toHaveFocus();
    expect(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] })).not.toHaveFocus();
    expect(text).toHaveValue("La abuela dice");
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
    expect(getUserMedia).toHaveBeenCalledTimes(1);
  });

  it("the five-minute cut moves no focus, even when nothing has it", async () => {
    vi.useFakeTimers();
    await act(async () => {
      render(
        <QueryClientProvider client={new QueryClient()}>
          <PasteForm recipe={{ id: "r1", slug: "caldo", title: "Caldo" }} authorId="u1" />
        </QueryClientProvider>,
      );
    });
    fireEvent.click(screen.getByRole("button", { name: /^Audio/ }));
    await act(async () => fireEvent.click(record()));
    act(() => stop().blur());
    act(() => vi.advanceTimersByTime(300_000));
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
    expect(document.body).toHaveFocus();
  });

  it("a refusal that takes a while leaves the focus on «Grabar ahora», which stays usable", async () => {
    slowMicrophone(new DOMException("", "NotAllowedError"));
    await renderAudio();
    await userEvent.click(record());
    // Not disabled while asking: browsers take the focus away from a button that gets disabled (jsdom doesn't, so
    // the test does it), and nothing would give it back.
    if (record().hasAttribute("disabled")) act(() => record().blur());
    expect(record()).toHaveAttribute("aria-disabled", "true");
    expect(record()).toHaveFocus();
    await userEvent.click(record());
    expect(getUserMedia).toHaveBeenCalledTimes(1);

    await act(async () => answer());
    expect(screen.getByRole("alert")).toHaveTextContent(es["pegarRecuerdo.recordError.denied"]);
    expect(record()).toHaveFocus();
    expect(record()).not.toHaveAttribute("aria-disabled");
  });

  it("if the person goes elsewhere while permission is asked, the focus stays where they went", async () => {
    slowMicrophone();
    await renderAudio();
    await userEvent.click(record());
    const text = screen.getByLabelText(es["pegarRecuerdo.body.audio"]);
    await userEvent.click(text);
    await act(async () => answer());
    expect(stop()).toBeInTheDocument();
    expect(text).toHaveFocus();
  });

  it("an error of the recorder during a retake says why, keeps the take and doesn't move the focus", async () => {
    await renderAudio();
    await userEvent.click(record());
    await userEvent.click(stop());
    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.rerecord"] }));
    expect(stop()).toHaveFocus();
    const text = screen.getByLabelText(es["pegarRecuerdo.body.audio"]);
    await userEvent.click(text);

    act(() => recorders.at(-1)?.onerror?.());
    expect(screen.getByRole("alert")).toHaveTextContent(es["pegarRecuerdo.recordError.failed"]);
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
    expect(text).toHaveFocus();
    expect(tracks[1].stop).toHaveBeenCalled();
  });

  it("records MP4 where WebM can't be recorded (Safari) and names it .m4a", async () => {
    supported = ["audio/mp4"];
    await renderAudio();
    await userEvent.click(record());
    await userEvent.click(stop());
    expect(screen.getByText(chosen("grabacion.m4a"))).toBeInTheDocument();
  });

  it("stops by itself at five minutes, and says so", async () => {
    vi.useFakeTimers();
    await act(async () => {
      render(
        <QueryClientProvider client={new QueryClient()}>
          <PasteForm recipe={{ id: "r1", slug: "caldo", title: "Caldo" }} authorId="u1" />
        </QueryClientProvider>,
      );
    });
    fireEvent.click(screen.getByRole("button", { name: /^Audio/ }));
    await act(async () => fireEvent.click(record()));
    act(() => vi.advanceTimersByTime(299_000));
    expect(screen.getByRole("timer")).toHaveTextContent("4:59");
    expect(tracks[0].stop).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1000));
    expect(tracks[0].stop).toHaveBeenCalled();
    expect(screen.getByText(es["pegarRecuerdo.limitReached"])).toBeInTheDocument();
    expect(screen.getByText(chosen("grabacion.webm"))).toBeInTheDocument();
  });

  it("explains a refused microphone and keeps «Subir un audio»", async () => {
    microphone(new DOMException("Permission denied", "NotAllowedError"));
    await renderAudio();
    await userEvent.click(record());
    expect(screen.getByRole("alert")).toHaveTextContent(es["pegarRecuerdo.recordError.denied"]);
    expect(screen.getByLabelText(es["pegarRecuerdo.uploadAudio"])).toBeEnabled();
  });

  it("without MediaRecorder offers only «Subir un audio», and says why", async () => {
    vi.stubGlobal("MediaRecorder", undefined);
    await renderAudio();
    expect(screen.queryByRole("button", { name: es["pegarRecuerdo.record"] })).not.toBeInTheDocument();
    expect(screen.getByText(es["pegarRecuerdo.recordError.unsupported"])).toBeInTheDocument();
    expect(screen.getByLabelText(es["pegarRecuerdo.uploadAudio"])).toBeEnabled();
  });

  it("changing the kind while recording releases the microphone and drops the take", async () => {
    await renderAudio();
    await userEvent.click(record());
    await userEvent.click(screen.getByRole("button", { name: /^Memoria/ }));
    expect(tracks[0].stop).toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /^Audio/ }));
    expect(record()).toBeInTheDocument();
    expect(screen.queryByLabelText(es["pegarRecuerdo.listen"])).not.toBeInTheDocument();
  });

  it("leaving the page while recording releases the microphone", async () => {
    await renderAudio();
    await userEvent.click(record());
    cleanup();
    expect(tracks[0].stop).toHaveBeenCalled();
  });

  it("sends the recording as the memory's audio", async () => {
    fake = fakePb();
    await renderAudio();
    await userEvent.click(record());
    await userEvent.click(stop());
    await userEvent.click(screen.getByRole("button", { name: es["pegarRecuerdo.submit"] }));
    expect(await screen.findByText(es["pegarRecuerdo.sentTitle"])).toBeInTheDocument();
    expect(fake.calls).toEqual([
      "POST notes draft",
      "POST media grabacion.webm sort=0 alt=",
      "PATCH notes n1 in_review",
    ]);
  });

  it("the transcription has no example text, unlike the other kinds' text", async () => {
    await renderAudio();
    expect(screen.getByLabelText(es["pegarRecuerdo.body.audio"])).not.toHaveAttribute("placeholder");
  });
});
