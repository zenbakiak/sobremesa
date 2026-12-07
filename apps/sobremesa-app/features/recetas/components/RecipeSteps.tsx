import { recipeSteps, type Step, stepDoneSpeech } from "@sobremesa/shared";
import { Children, isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";
import { Markdown } from "@/components/Markdown";
import type { SectionAudio } from "@/features/voz/audio";
import { speakH4, speakingSection, SpeakTitle } from "@/features/voz/speak-section";
import { StepTimer } from "@/features/voz/StepTimer";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { formatMinutes } from "../format";

// The prose styles target `h3`, `h4` and `ol` inside the Markdown; the attribute and `section` selectors below are
// more specific, so the steps' own look wins whatever the order of the generated CSS. v3 (recipe-show-v3.md): step and
// `####` titles in upright serif, a bit bigger than v2; the text in sans (Poppins).
const steps = cn(
  "font-cuenta",
  "[&_[data-pasos]]:list-none [&_[data-pasos]]:gap-12 [&_[data-pasos]]:pl-0 [&_[data-pasos]>li]:pl-0",
  "print:[&_[data-pasos]]:gap-4",
  "[&_[data-paso]]:font-receta [&_[data-paso]]:text-2xl [&_[data-paso]]:font-semibold [&_[data-paso]]:not-italic",
  "[&_[data-paso]]:text-receta-acento md:[&_[data-paso]]:text-titulo-paso",
  "[&_section_h4]:font-receta [&_section_h4]:text-2xl [&_section_h4]:font-semibold [&_section_h4]:not-italic",
  "[&_section_h4]:text-receta-acento md:[&_section_h4]:text-titulo-paso",
);

/** A numbered list becomes the steps: each item under its own "Paso N" heading, counting from the list's start,
 *  with a ▶ that plays that step and, when it says how long it takes, a box to be told when that time is up (each
 *  only once its MP3 exists). `all` are the steps of the whole text, in order: the n-th is `step:<n>`/`notice:<n>`. */
const stepComponents = (all: Step[], audio: SectionAudio): Components => ({
  ol: ({ children, start, node }) => {
    let n = (start ?? 1) - 1;
    let i = 0;
    const items = node?.children.filter((c) => c.type === "element" && c.tagName === "li") ?? [];
    return (
      <ol data-pasos="">
        {Children.map(children, (child) => {
          if (!isValidElement<{ children?: ReactNode }>(child)) return child;
          const item = items[i++];
          n += 1;
          const title = t("recipe.step", { n });
          const at = all.findIndex((s) => s.offset === item?.position?.start.offset);
          const minutes = all[at]?.minutes ?? 0;
          return (
            <li className={cn(speakingSection, "md:text-paso")}>
              <SpeakTitle title={title} src={audio[`step:${at + 1}`]} className="mb-4">
                <h3 data-paso="">{title}</h3>
              </SpeakTitle>
              {child.props.children}
              {minutes > 0 && (
                // A box to be told when the time is up means nothing on paper.
                <div className="print:hidden">
                  <StepTimer
                    // No-break spaces: "(30 min)" never splits over two lines on a phone.
                    label={t("recipe.stepTimer", { time: formatMinutes(minutes).replace(/ /g, "\u00a0") })}
                    minutes={minutes}
                    src={audio[`notice:${at + 1}`]}
                    message={stepDoneSpeech(all, at)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ol>
    );
  },
});

/** The recipe's instructions. When they are a numbered list (as the parser writes them) every step gets its
 *  "Paso N" heading; any other text shows as written. Steps and `####` titles carry a ▶ to listen and steps with a
 *  time a timer, where `audio` has their MP3. */
export function RecipeSteps({ children, audio = {} }: { children: string; audio?: SectionAudio }) {
  return (
    <Markdown
      className={steps}
      components={stepComponents(recipeSteps(children), audio)}
      h4Sections={speakH4(audio, "instructions")}
    >
      {children}
    </Markdown>
  );
}
