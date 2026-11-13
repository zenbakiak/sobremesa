import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mockAudio, mp3 } from "@/lib/test/audio";
import { SpeakButton } from "./SpeakButton";
import { StepTimer } from "./StepTimer";
import { stop } from "./useSpeech";
import { formatLeft } from "./useStepTimers";

const MIN = 60_000;
const MESSAGE = "Terminó el paso 2. Sigue con el paso 3: Sirve.";

function mockNotification(permission: NotificationPermission) {
  const created: string[] = [];
  const requestPermission = vi.fn(async () => permission);
  vi.stubGlobal(
    "Notification",
    Object.assign(
      function Notification(_title: string, options: { body: string }) {
        created.push(options.body);
      },
      { permission, requestPermission },
    ),
  );
  return { created, requestPermission };
}

function mockWakeLock() {
  const release = vi.fn(async () => undefined);
  const request = vi.fn(async () => ({ released: false, release }));
  Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } });
  return { request, release };
}

function setVisibility(state: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", { configurable: true, value: state });
  document.dispatchEvent(new Event("visibilitychange"));
}

const timer = (label = "Avísame (20 min)", minutes = 20, src = mp3("aviso")) => (
  <StepTimer label={label} minutes={minutes} src={src} message={MESSAGE} />
);

// Radix's checkbox toggles on click; userEvent would wait on the fake clock.
const click = (el: HTMLElement) => fireEvent.click(el);

let audio: ReturnType<typeof mockAudio>;

beforeEach(() => {
  vi.useFakeTimers();
  audio = mockAudio();
});

afterEach(() => {
  stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, "wakeLock");
  Reflect.deleteProperty(document, "visibilityState");
});

describe("StepTimer", () => {
  it("renders nothing without the notice's MP3", () => {
    const { container } = render(<StepTimer label="Avísame (20 min)" minutes={20} message={MESSAGE} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the same box on the server", () => {
    expect(renderToString(timer())).toContain("Avísame (20 min)");
  });

  it("counts down and, at its end, plays the notice, vibrates and unticks itself", async () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { configurable: true, value: vibrate });
    render(timer());
    const box = screen.getByRole("checkbox", { name: "Avísame (20 min)" });
    click(box);
    expect(box).toBeChecked();
    expect(screen.getByRole("timer")).toHaveTextContent("20:00");
    act(() => vi.advanceTimersByTime(MIN + 1000));
    expect(screen.getByRole("timer")).toHaveTextContent("18:59");
    expect(audio.played()).toEqual([]);
    act(() => vi.advanceTimersByTime(19 * MIN));
    expect(audio.played()).toEqual([mp3("aviso")]);
    expect(vibrate).toHaveBeenCalled();
    expect(box).not.toBeChecked();
    expect(screen.queryByRole("timer")).not.toBeInTheDocument();
    expect(screen.getByText(MESSAGE)).toHaveAttribute("aria-live", "polite");
    Reflect.deleteProperty(navigator, "vibrate");
  });

  it("unlocks the audio from the tick's gesture (iOS): the notice's MP3, muted, paused at once", async () => {
    render(timer());
    click(screen.getByRole("checkbox"));
    expect(audio.play).toHaveBeenCalledTimes(1);
    const [unlock] = audio.play.mock.contexts as HTMLMediaElement[];
    expect(unlock.src).toBe(mp3("aviso"));
    await act(async () => undefined);
    expect(audio.pause).toHaveBeenCalled();
    expect(unlock.muted).toBe(false);
    expect(audio.played()).toEqual([]);
  });

  it("does not unlock over a section being read", () => {
    render(
      <>
        <SpeakButton title="Paso 1" src={mp3("paso")} />
        {timer()}
      </>,
    );
    click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    click(screen.getByRole("checkbox"));
    expect(audio.play).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Detener" })).toBeInTheDocument();
  });

  it("says nothing through aria-live while counting, only at the end", async () => {
    const { container } = render(timer());
    click(screen.getByRole("checkbox"));
    act(() => vi.advanceTimersByTime(5000));
    expect(container.querySelector("[aria-live]")).toBeEmptyDOMElement();
  });

  it("unticking cancels it", async () => {
    render(timer());
    click(screen.getByRole("checkbox"));
    click(screen.getByRole("checkbox"));
    act(() => vi.advanceTimersByTime(30 * MIN));
    expect(audio.played()).toEqual([]);
  });

  it("fires the late timer as soon as a frozen tab comes back", async () => {
    render(timer());
    click(screen.getByRole("checkbox"));
    setVisibility("hidden");
    vi.setSystemTime(Date.now() + 25 * MIN); // the clock moved, no tick ran
    expect(audio.played()).toEqual([]);
    act(() => setVisibility("visible"));
    expect(audio.played()).toEqual([mp3("aviso")]);
  });

  it("keeps several timers, each ringing at its own time", async () => {
    render(
      <>
        {timer("Paso 1 (5 min)", 5, mp3("uno"))}
        {timer("Paso 2 (10 min)", 10, mp3("dos"))}
      </>,
    );
    click(screen.getByRole("checkbox", { name: "Paso 1 (5 min)" }));
    click(screen.getByRole("checkbox", { name: "Paso 2 (10 min)" }));
    act(() => vi.advanceTimersByTime(5 * MIN));
    expect(audio.played()).toEqual([mp3("uno")]);
    expect(screen.getByRole("checkbox", { name: "Paso 2 (10 min)" })).toBeChecked();
    act(() => audio.end());
    act(() => vi.advanceTimersByTime(5 * MIN));
    expect(audio.played()).toEqual([mp3("uno"), mp3("dos")]);
  });

  it("plays every timer that ended while the tab was frozen, one after the other", async () => {
    render(
      <>
        {timer("Paso 1 (10 min)", 10, mp3("uno"))}
        {timer("Paso 3 (15 min)", 15, mp3("tres"))}
      </>,
    );
    click(screen.getByRole("checkbox", { name: "Paso 1 (10 min)" }));
    click(screen.getByRole("checkbox", { name: "Paso 3 (15 min)" }));
    vi.setSystemTime(Date.now() + 20 * MIN);
    act(() => setVisibility("visible"));
    expect(audio.played()).toEqual([mp3("uno")]);
    act(() => audio.end());
    expect(audio.played()).toEqual([mp3("uno"), mp3("tres")]);
  });

  it("a notice that ends while another plays waits behind it", async () => {
    render(
      <>
        {timer("A", 5, mp3("uno"))}
        {timer("B", 5.05, mp3("dos"))}
      </>,
    );
    click(screen.getByRole("checkbox", { name: "A" }));
    click(screen.getByRole("checkbox", { name: "B" }));
    act(() => vi.advanceTimersByTime(5 * MIN));
    audio.pause.mockClear();
    act(() => vi.advanceTimersByTime(3000));
    expect(audio.played()).toEqual([mp3("uno")]);
    expect(audio.pause).not.toHaveBeenCalled();
    act(() => audio.end());
    expect(audio.played()).toEqual([mp3("uno"), mp3("dos")]);
  });

  it("a notice interrupts a section being read; a ▶ interrupts a notice and drops the waiting ones", async () => {
    render(
      <>
        <SpeakButton title="Paso 1" src={mp3("paso")} />
        {timer("A", 5, mp3("uno"))}
        {timer("B", 5, mp3("dos"))}
      </>,
    );
    click(screen.getByRole("checkbox", { name: "A" }));
    click(screen.getByRole("checkbox", { name: "B" }));
    click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    act(() => vi.advanceTimersByTime(5 * MIN));
    expect(audio.played()).toEqual([mp3("paso"), mp3("uno")]);
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
    click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    act(() => audio.end());
    expect(audio.played()).toEqual([mp3("paso"), mp3("uno"), mp3("paso")]);
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
  });

  it("cancels its timer when it leaves the page", async () => {
    const { unmount } = render(timer());
    click(screen.getByRole("checkbox"));
    unmount();
    act(() => vi.advanceTimersByTime(30 * MIN));
    expect(audio.played()).toEqual([]);
  });

  it("asks to notify only when a box is ticked and only while unanswered; notifies when allowed", async () => {
    const ask = mockNotification("default");
    render(timer());
    expect(ask.requestPermission).not.toHaveBeenCalled();
    click(screen.getByRole("checkbox"));
    expect(ask.requestPermission).toHaveBeenCalledTimes(1);
    click(screen.getByRole("checkbox"));

    for (const answer of ["granted", "denied"] as const) {
      const n = mockNotification(answer);
      click(screen.getByRole("checkbox"));
      expect(n.requestPermission).not.toHaveBeenCalled();
      act(() => vi.advanceTimersByTime(20 * MIN));
      expect(n.created).toEqual(answer === "granted" ? [MESSAGE] : []);
      act(() => audio.end());
    }
  });

  it("keeps the screen on while a timer runs, asks again when the tab returns, and lets go after the last", async () => {
    const wake = mockWakeLock();
    render(
      <>
        {timer("A", 5)}
        {timer("B", 10)}
      </>,
    );
    expect(wake.request).not.toHaveBeenCalled();
    click(screen.getByRole("checkbox", { name: "A" }));
    click(screen.getByRole("checkbox", { name: "B" }));
    expect(wake.request).toHaveBeenCalledTimes(1);
    expect(wake.request).toHaveBeenCalledWith("screen");

    // Hiding the tab releases the lock (the browser does it); coming back asks again.
    await act(async () => undefined); // the lock arrives
    const sentinel = await wake.request.mock.results[0].value;
    sentinel.released = true;
    await act(async () => setVisibility("visible"));
    expect(wake.request).toHaveBeenCalledTimes(2);

    click(screen.getByRole("checkbox", { name: "A" }));
    expect(wake.release).not.toHaveBeenCalled();
    click(screen.getByRole("checkbox", { name: "B" }));
    expect(wake.release).toHaveBeenCalled();
  });

  it("goes on without the screen lock when the browser refuses it", async () => {
    Object.defineProperty(navigator, "wakeLock", {
      configurable: true,
      value: { request: vi.fn(async () => Promise.reject(new Error("NotAllowedError"))) },
    });
    render(timer());
    click(screen.getByRole("checkbox"));
    await act(async () => vi.advanceTimersByTime(20 * MIN));
    expect(audio.played()).toEqual([mp3("aviso")]);
  });
});

describe("formatLeft", () => {
  it.each([
    [20 * MIN, "20:00"],
    [4 * MIN + 4500, "04:05"],
    [999, "00:01"],
    [0, "00:00"],
    [90 * MIN, "1:30:00"],
  ])("%i ms -> %s", (ms, out) => {
    expect(formatLeft(ms)).toBe(out);
  });
});
