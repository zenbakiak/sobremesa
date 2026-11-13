import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { mockAudio, mp3 } from "@/lib/test/audio";
import { SpeakButton } from "./SpeakButton";
import { stop } from "./useSpeech";

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

describe("SpeakButton", () => {
  it("renders nothing without an MP3", () => {
    const { container } = render(<SpeakButton title="Paso 1" />);
    expect(container).toBeEmptyDOMElement();
  });

  it("renders the same ▶ on the server (no browser feature decides it)", () => {
    expect(renderToString(<SpeakButton title="Paso 1" src={mp3("a")} />)).toContain(
      'aria-label="Escuchar Paso 1"',
    );
  });

  it("plays its MP3 and turns into Detener", async () => {
    const audio = mockAudio();
    render(<SpeakButton title="Paso 1" src={mp3("a")} />);
    const button = screen.getByRole("button", { name: "Escuchar Paso 1" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    expect(audio.played()).toEqual([mp3("a")]);
    expect(screen.getByRole("button", { name: "Detener" })).toHaveAttribute("aria-pressed", "true");
  });

  it("goes back to ▶ when the MP3 ends", async () => {
    const audio = mockAudio();
    render(<SpeakButton title="Paso 1" src={mp3("a")} />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    act(() => audio.end());
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
  });

  it("goes back to ▶ when the browser refuses to play", async () => {
    const audio = mockAudio();
    audio.play.mockImplementationOnce(() => Promise.reject(new Error("NotAllowedError")));
    render(<SpeakButton title="Paso 1" src={mp3("a")} />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
  });

  it("Detener pauses the audio", async () => {
    const audio = mockAudio();
    render(<SpeakButton title="Paso 1" src={mp3("a")} />);
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    await userEvent.click(screen.getByRole("button", { name: "Detener" }));
    expect(audio.pause).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toBeInTheDocument();
  });

  it("starting another section replaces the first, which goes back to ▶", async () => {
    const audio = mockAudio();
    render(
      <>
        <SpeakButton title="Paso 1" src={mp3("a")} />
        <SpeakButton title="Paso 2" src={mp3("b")} />
      </>,
    );
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 2" }));
    expect(audio.played()).toEqual([mp3("a"), mp3("b")]);
    expect(screen.getByRole("button", { name: "Escuchar Paso 1" })).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "Detener" })).toBeInTheDocument();
  });

  it("stops reading when it leaves the page, but not when another button does", async () => {
    const audio = mockAudio();
    const buttons = (n: number) => (
      <div>
        {[
          <SpeakButton key="a" title="Paso 1" src={mp3("a")} />,
          <SpeakButton key="b" title="Paso 2" src={mp3("b")} />,
        ].slice(0, n)}
      </div>
    );
    const { rerender, unmount } = render(buttons(2));
    await userEvent.click(screen.getByRole("button", { name: "Escuchar Paso 1" }));
    audio.pause.mockClear();
    rerender(buttons(1));
    expect(audio.pause).not.toHaveBeenCalled();
    unmount();
    expect(audio.pause).toHaveBeenCalled();
  });
});
