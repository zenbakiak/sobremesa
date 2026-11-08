import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

export type StepInfo = { title: string; description: string };

/**
 * Vertical stepper after shadcn/studio "Stepper 12" (docs/diseno/capturas/shadcn-studio-steper-12.png), in the app's
 * tokens: a number in a rounded square, the title and description of each step, and the open step's content (with
 * its buttons) below its own header. A step whose header `canOpen` is a button; the others are plain text.
 */
export function RecipeStepper({
  steps,
  active,
  canOpen,
  onOpen,
  children,
}: {
  steps: StepInfo[];
  active: number;
  canOpen: (step: number) => boolean;
  onOpen: (step: number) => void;
  children: React.ReactNode;
}) {
  return (
    <ol aria-label={t("recipeForm.steps")} className="flex flex-col gap-6">
      {steps.map((step, i) => {
        const header = (
          <>
            <span
              aria-hidden
              className={cn(
                "flex size-10 shrink-0 items-center justify-center rounded-lg font-cuenta text-lg",
                i <= active ? "bg-secondary text-secondary-foreground" : "bg-muted text-muted-foreground",
                i === active && "ring-2 ring-ring ring-offset-2 ring-offset-background",
              )}
            >
              {i + 1}
            </span>
            <span className="flex flex-col gap-1 text-left">
              <span className="font-titulo text-xl font-bold text-cafe italic md:text-2xl">{step.title}</span>
              <span className="text-base text-muted-foreground">{step.description}</span>
            </span>
          </>
        );
        return (
          <li
            key={step.title}
            aria-current={i === active ? "step" : undefined}
            className="flex flex-col gap-5"
          >
            {i !== active && canOpen(i) ? (
              <button
                type="button"
                onClick={() => onOpen(i)}
                className="flex items-start gap-4 rounded-lg text-left"
              >
                {header}
              </button>
            ) : (
              <div className="flex items-start gap-4">{header}</div>
            )}
            {i === active && <div className="flex flex-col gap-6 md:pl-14">{children}</div>}
          </li>
        );
      })}
    </ol>
  );
}
