import { ChefHatIcon } from "lucide-react";
import { t } from "@/lib/i18n";

const TIPS = ["spelling", "region", "memory", "sharer", "quantities"];

/** The bullet of CrearReceta.png: a spoon, bowl up (lucide has none). */
function SpoonIcon() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      className="size-6 shrink-0"
    >
      <ellipse cx="16" cy="8" rx="3.5" ry="5.5" transform="rotate(45 16 8)" />
      <path d="M13 11 3.5 20.5" />
    </svg>
  );
}

/** The recommendations above the stepper (PRD-07 §3), in the salmon card of CrearReceta.png (PRD-15): always
 *  visible, not a dialog. */
export function RecipeTips() {
  return (
    <div
      role="note"
      className="flex flex-col gap-4 rounded-2xl bg-formulario-salmon px-5 py-6 text-cafe md:px-12 md:py-12"
    >
      <p className="flex items-center gap-3 font-serif text-xl font-semibold md:text-tarjeta">
        <ChefHatIcon aria-hidden className="size-6 shrink-0" />
        {t("recipeForm.tipsTitle")}
      </p>
      <ul className="flex flex-col gap-3 font-cuenta text-base md:text-xl">
        {TIPS.map((tip) => (
          <li key={tip} className="flex items-center gap-4">
            <SpoonIcon />
            {t(`recipeForm.tips.${tip}`)}
          </li>
        ))}
      </ul>
    </div>
  );
}
