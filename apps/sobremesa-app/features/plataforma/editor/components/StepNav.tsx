import { ArrowLeftIcon, ArrowRightIcon, SendIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** The pills of CrearReceta.png: serif text with its arrow after it. */
const PILL = "text-xl [&_svg:not([class*='size-'])]:size-5";

/** "Anterior ←" / "Siguiente →" at the right under the open step and, on the last one, "Enviar a revisión" in the
 *  place of "Siguiente" (drafts only). */
export function StepNav({
  step,
  last,
  canSend,
  sending,
  onBack,
  onNext,
  onSend,
}: {
  step: number;
  last: number;
  canSend: boolean;
  sending: boolean;
  onBack: () => void;
  onNext: () => void;
  onSend: () => void;
}) {
  return (
    <div className="flex flex-wrap justify-end gap-4 md:gap-10">
      <Button
        type="button"
        disabled={step === 0}
        onClick={onBack}
        size="lg"
        className={cn(PILL, "bg-formulario-durazno text-cafe hover:bg-formulario-durazno/80")}
      >
        {t("recipeForm.back")}
        <ArrowLeftIcon aria-hidden />
      </Button>
      {step < last ? (
        <Button type="button" onClick={onNext} variant="acento" size="lg" className={PILL}>
          {t("recipeForm.next")}
          <ArrowRightIcon aria-hidden />
        </Button>
      ) : (
        canSend && (
          <Button
            type="button"
            disabled={sending}
            onClick={onSend}
            variant="acento"
            size="lg"
            className={PILL}
          >
            {sending ? t("recipeForm.sending") : t("recipeForm.send")}
            <SendIcon aria-hidden />
          </Button>
        )
      )}
    </div>
  );
}
