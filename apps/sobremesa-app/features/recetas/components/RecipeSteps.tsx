import { Children, isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";
import { Markdown } from "@/components/Markdown";
import { t } from "@/lib/i18n";

// The prose styles target `h3` and `ol` inside the Markdown; the attribute selectors below are more specific, so
// the steps' own look wins whatever the order of the generated CSS.
const steps = [
  "[&_[data-pasos]]:list-none [&_[data-pasos]]:gap-12 [&_[data-pasos]]:pl-0 [&_[data-pasos]>li]:pl-0",
  "[&_[data-paso]]:mb-4 [&_[data-paso]]:font-receta [&_[data-paso]]:text-2xl [&_[data-paso]]:font-semibold",
  "[&_[data-paso]]:text-receta-acento md:[&_[data-paso]]:text-3xl",
].join(" ");

/** A numbered list becomes the steps: each item under its own "Paso N" heading, counting from the list's start. */
const components: Components = {
  ol: ({ children, start }) => {
    let n = (start ?? 1) - 1;
    return (
      <ol data-pasos="">
        {Children.map(children, (child) => {
          if (!isValidElement<{ children?: ReactNode }>(child)) return child;
          n += 1;
          return (
            <li>
              <h3 data-paso="">{t("recipe.step", { n })}</h3>
              {child.props.children}
            </li>
          );
        })}
      </ol>
    );
  },
};

/** The recipe's instructions. When they are a numbered list (as the parser writes them) every step gets its
 *  "Paso N" heading; any other text shows as written. */
export function RecipeSteps({ children }: { children: string }) {
  return (
    <Markdown className={steps} components={components}>
      {children}
    </Markdown>
  );
}
