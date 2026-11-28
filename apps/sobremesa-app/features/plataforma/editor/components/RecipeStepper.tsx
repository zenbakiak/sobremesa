import { t } from "@/lib/i18n";

export type StepInfo = { title: string; description: string };

/**
 * Vertical stepper of CrearReceta.png (PRD-15): the three steps always listed, each a number in a small blue square,
 * its title in serif and its description; only the open step shows its content (with its buttons), below its own
 * header and on the page's background. A step whose header `canOpen` is a button; the others are plain text.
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
    <ol aria-label={t("recipeForm.steps")} className="flex flex-col gap-12">
      {steps.map((step, i) => {
        const header = (
          <>
            <span
              aria-hidden
              className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-formulario-azul font-serif text-base text-crema md:size-12"
            >
              {i + 1}
            </span>
            <span className="flex flex-col gap-2 text-left">
              <span className="font-serif text-2xl font-semibold text-foreground md:text-titulo-seccion">
                {step.title}
              </span>
              <span className="font-cuenta text-base text-foreground md:text-xl">{step.description}</span>
            </span>
          </>
        );
        return (
          <li
            key={step.title}
            aria-current={i === active ? "step" : undefined}
            className="flex flex-col gap-10"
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
            {i === active && <div className="flex flex-col gap-10">{children}</div>}
          </li>
        );
      })}
    </ol>
  );
}
