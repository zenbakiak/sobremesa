import type { NutritionFacts } from "@sobremesa/shared";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { t } from "@/lib/i18n";
import { NutritionTable, hasNutrition } from "./NutritionTable";

/** Below the ingredients, a link that opens the nutrition facts in a dialog; nothing when the server left none. */
export function NutritionDialog({ facts, manual }: { facts: NutritionFacts | null; manual: boolean }) {
  if (!hasNutrition(facts)) return null;
  return (
    <Dialog>
      <DialogTrigger className="cursor-pointer self-start text-lg text-receta-acento underline underline-offset-4 print:hidden">
        {t("nutrition.open")}
      </DialogTrigger>
      <DialogContent
        aria-describedby={undefined}
        className="max-h-[calc(100svh-2rem)] overflow-y-auto font-receta text-cafe sm:max-w-2xl"
      >
        <DialogHeader>
          <DialogTitle className="text-3xl font-semibold text-receta-acento italic">
            {t("nutrition.title")}
          </DialogTitle>
        </DialogHeader>
        <NutritionTable facts={facts} manual={manual} />
      </DialogContent>
    </Dialog>
  );
}
