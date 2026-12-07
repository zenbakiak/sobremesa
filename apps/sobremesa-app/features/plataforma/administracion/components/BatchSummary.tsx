import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t, tn } from "@/lib/i18n";
import type { BatchResult } from "../queries";

/** What a batch did: how many changed, and each one that failed with the server's reason. */
export function BatchSummary({
  result,
  nameOf,
  onClose,
}: {
  result: BatchResult;
  nameOf: (id: string) => string;
  onClose: () => void;
}) {
  return (
    <div role="status" className="flex items-start gap-4 rounded-lg border border-border bg-card p-4">
      <div className="flex-1">
        <p className="font-medium">
          {t("admin.batch.summaryTitle")}: {tn("admin.batch.ok", result.ok.length)}
        </p>
        {result.failed.length > 0 && (
          <>
            <p className="text-destructive">{tn("admin.batch.failed", result.failed.length)}</p>
            <ul className="list-disc pl-6">
              {result.failed.map((f) => (
                <li key={f.id}>
                  {nameOf(f.id)}: {f.error}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
      <Button type="button" variant="ghost" size="icon" aria-label={t("admin.close")} onClick={onClose}>
        <XIcon aria-hidden />
      </Button>
    </div>
  );
}
