import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { FormMessage } from "./FormMessage";

/** /correos/baja: what came of the unsubscribe link of a notification mail (`ok`: they are off now; otherwise the
 *  link was altered, expired or used), and the way to the switch in the settings. */
export function UnsubscribeResult({ ok }: { ok: boolean }) {
  return (
    <div className="flex flex-col items-start gap-6">
      {ok ? <FormMessage success={t("unsubscribe.ok")} /> : <FormMessage error={t("unsubscribe.invalid")} />}
      <Button asChild variant="secondary" size="lg" className="text-base">
        <Link href="/cuenta/configuracion">{t("unsubscribe.settings")}</Link>
      </Button>
    </div>
  );
}
