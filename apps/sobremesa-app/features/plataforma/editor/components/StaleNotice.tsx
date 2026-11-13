"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

/** The recipe or memory changed on the server (an editor, another tab): offer to reload instead of overwriting the
 *  form. `messages` is the prefix of its texts. */
export function StaleNotice({ messages }: { messages: "recipeForm" | "memoryForm" }) {
  return (
    <Alert className="border-secondary bg-muted px-5 py-4 text-foreground">
      <AlertTitle className="line-clamp-none text-lg font-semibold">{t(`${messages}.staleTitle`)}</AlertTitle>
      <AlertDescription className="gap-3 text-base text-foreground">
        <p>{t(`${messages}.staleBody`)}</p>
        <Button type="button" variant="outline" onClick={() => window.location.reload()}>
          {t("form.reload")}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
