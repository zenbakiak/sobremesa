import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { stop } from "@/features/voz/useSpeech";
import { mockAudio, mp3 } from "@/lib/test/audio";
import type { ReviewNote } from "../queries";
import { MemoryPreview } from "./MemoryPreview";

afterEach(() => {
  stop();
  vi.restoreAllMocks();
});

const note = {
  id: "n1",
  title: "El cabrito de mi tío",
  body: "Cada domingo.\n\n#### La leña\n\nDe mezquite, 3 h.\n\n#### La salsa\n\nCon chile.",
} as ReviewNote;

describe("MemoryPreview", () => {
  it("▶ by the title plays the memory's MP3, ▶ by a #### its own (h4:body:<n>)", async () => {
    const audio = mockAudio();
    render(
      <MemoryPreview memory={{ note, media: [], audio: { memory: mp3("m"), "h4:body:1": mp3("lena") } }} />,
    );
    expect(screen.getByRole("heading", { level: 1, name: note.title })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: `Escuchar ${note.title}` }));
    await userEvent.click(screen.getByRole("button", { name: "Escuchar La leña" }));
    expect(audio.played()).toEqual([mp3("m"), mp3("lena")]);
    expect(screen.queryByRole("button", { name: "Escuchar La salsa" })).not.toBeInTheDocument();
  });

  it("has no button without audio (a memory in review: its audio can't be read yet)", () => {
    render(<MemoryPreview memory={{ note, media: [], audio: {} }} />);
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
