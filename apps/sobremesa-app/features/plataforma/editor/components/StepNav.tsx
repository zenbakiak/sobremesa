import { ArrowLeftIcon, ArrowRightIcon, SendIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** "Anterior" / "Siguiente" under the open step and, on the last one, "Enviar a revisión" (drafts only). */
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
    <div className="flex flex-wrap justify-end gap-3">
      <Button
        type="button"
        variant="outline"
        size="lg"
        disabled={step === 0}
        onClick={onBack}
        className="text-base"
      >
        <ArrowLeftIcon aria-hidden />
        {t("recipeForm.back")}
      </Button>
      {step < last ? (
        <Button type="button" variant="secondary" size="lg" onClick={onNext} className="text-base">
          {t("recipeForm.next")}
          <ArrowRightIcon aria-hidden />
        </Button>
      ) : (
        canSend && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={sending}
            onClick={onSend}
            className="text-base"
          >
            {sending ? t("recipeForm.sending") : t("recipeForm.send")}
            <SendIcon aria-hidden />
          </Button>
        )
      )}
    </div>
  );
}
