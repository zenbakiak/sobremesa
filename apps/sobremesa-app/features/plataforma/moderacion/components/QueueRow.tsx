import Image from "next/image";
import Link from "next/link";
import { ImageIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { reviewHref, type ReviewKind } from "../params";
import type { QueueItem } from "../queries";

const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "long", timeStyle: "short" });

/** One record waiting in review: cover, title, author, when it was sent and the link to review it. */
export function QueueRow({ kind, item }: { kind: ReviewKind; item: QueueItem }) {
  const title = item.title || t("myRecipes.untitled");
  return (
    <li className="flex items-start gap-4 border-b border-foreground/20 py-6 sm:gap-6">
      <div className="relative flex aspect-3/2 w-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted sm:w-36">
        {item.cover ? (
          <Image
            src={fileUrl(item, item.cover, "600x400")}
            alt=""
            fill
            sizes="(min-width: 640px) 9rem, 5rem"
            className="object-cover"
          />
        ) : (
          <ImageIcon aria-hidden className="size-8 text-muted-foreground" />
        )}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <h2 className="font-titulo text-2xl font-bold break-words text-cafe italic">{title}</h2>
        <p className="text-base text-muted-foreground">
          {t("moderation.by", { name: item.expand?.author?.name || t("moderation.noAuthor") })}
          {" · "}
          <time dateTime={item.updated}>
            {t("moderation.sent", { date: date.format(new Date(item.updated)) })}
          </time>
        </p>
        <div>
          <Button asChild variant="outline">
            <Link href={reviewHref(kind, item.id)} aria-label={t("moderation.reviewOf", { title })}>
              {t("moderation.review")}
            </Link>
          </Button>
        </div>
      </div>
    </li>
  );
}
