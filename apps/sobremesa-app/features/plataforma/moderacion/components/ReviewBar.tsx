import Link from "next/link";
import { ArrowLeftIcon } from "lucide-react";
import type { RecipeStatus } from "@sobremesa/shared";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { QUEUE_BASE, type ReviewKind } from "../params";
import { ReviewActions } from "./ReviewActions";

/** Above the preview: back to the queue and the decision. Once the record left review (someone else moderated it,
 *  or its author withdrew it) there is nothing to decide: it says so instead. */
export function ReviewBar({
  kind,
  record,
}: {
  kind: ReviewKind;
  record: { id: string; title: string; status: RecipeStatus };
}) {
  const title = record.title || t("myRecipes.untitled");
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-6 px-5 pt-8 pb-10 md:px-15">
      <div>
        <Button asChild variant="ghost" className="-ml-3 text-base">
          <Link href={QUEUE_BASE[kind]}>
            <ArrowLeftIcon aria-hidden />
            {t("moderation.back")}
          </Link>
        </Button>
      </div>
      <p className="font-titulo text-2xl font-bold text-cafe italic md:text-3xl">
        {t(`moderation.reviewing.${kind}`)}
      </p>
      {record.status === "in_review" ? (
        <ReviewActions kind={kind} id={record.id} title={title} />
      ) : (
        <Alert role="status">
          <AlertTitle>{t("moderation.notInReview")}</AlertTitle>
          <AlertDescription>
            {t("moderation.notInReviewBody", { status: t(`recipeStatus.${record.status}`) })}
          </AlertDescription>
        </Alert>
      )}
    </div>
  );
}
