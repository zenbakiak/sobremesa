import type { ReactNode } from "react";
import type { H4Sections } from "@/components/Markdown";
import { cn } from "@/lib/utils";
import type { SectionAudio } from "./audio";
import { SpeakButton } from "./SpeakButton";

// Server-safe pieces to place a ▶ by a title (no "use client": server components import them).

/** A section whose first child holds the ▶ (its title row) is tinted while that ▶ reads (only a ▶: the row may hold
 *  other toggles, like Preparación's heart); the outline widens the
 *  tint past the text without moving it. Its color is set while hidden too, so the fade never starts from the
 *  focus ring's color. */
export const speakingSection = cn(
  "rounded-lg outline-hueso/60 transition-colors",
  "has-[>:first-child_[data-speak][aria-pressed=true]]:bg-hueso/60 has-[>:first-child_[data-speak][aria-pressed=true]]:outline-8",
);

/** A title with its ▶ beside it (outside the heading, so the heading's name stays the title alone); no ▶ without
 *  `src`. */
export function SpeakTitle({
  title,
  src,
  className,
  children,
}: {
  title: string;
  src?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      {children}
      <SpeakButton title={title} src={src} />
    </div>
  );
}

/** `Markdown`'s `h4Sections` with a ▶ by every `####` of `field` that has its MP3 (`h4:<field>:<n>`). */
export const speakH4 = (audio: SectionAudio, field: string): H4Sections => ({
  className: speakingSection,
  title: (h4, { n, title }) => (
    <SpeakTitle title={title} src={audio[`h4:${field}:${n}`]}>
      {h4}
    </SpeakTitle>
  ),
});
