import { LightbulbIcon } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { t } from "@/lib/i18n";

const TIPS = ["spelling", "region", "memory", "sharer", "quantities"];

/** The recommendations above the stepper (PRD-07 §3): always visible, not a dialog. */
export function RecipeTips() {
  return (
    <Alert role="note" className="border-border bg-muted px-5 py-4 text-foreground">
      <LightbulbIcon aria-hidden />
      <AlertTitle className="line-clamp-none text-lg font-semibold">{t("recipeForm.tipsTitle")}</AlertTitle>
      <AlertDescription className="text-base text-foreground">
        <ul className="list-disc space-y-1 pl-5">
          {TIPS.map((tip) => (
            <li key={tip}>{t(`recipeForm.tips.${tip}`)}</li>
          ))}
        </ul>
      </AlertDescription>
    </Alert>
  );
}
