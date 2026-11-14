import Image from "next/image";
import { ImageIcon } from "lucide-react";
import type { RecipeStatus } from "@sobremesa/shared";
import { Badge } from "@/components/ui/badge";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import type { ContentKind } from "../kinds";
import type { MyItem } from "../queries";
import { MemoryRowInfo } from "./MemoryRowInfo";
import { RowActions } from "./RowActions";

const badge: Record<RecipeStatus, "outline" | "secondary" | "default" | "ghost"> = {
  draft: "outline",
  in_review: "secondary",
  published: "default",
  archived: "ghost",
};

const date = new Intl.DateTimeFormat("es-MX", { dateStyle: "long" });

/** One row of "Mis recetas" or "Mis memorias": cover, title (for an untitled memory, such as a quote, the start of
 *  its text), status, last change, a memory's kind and album, the editor's note if any, and its actions. */
export function MyListRow({ kind, item }: { kind: ContentKind; item: MyItem }) {
  const title = item.title || item.body || t("myRecipes.untitled");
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
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="font-titulo text-2xl font-bold break-words text-cafe italic">{title}</h2>
          <Badge variant={badge[item.status]} className="text-sm">
            {t(`recipeStatus.${item.status}`)}
          </Badge>
        </div>
        <p className="text-base text-muted-foreground">
          <time dateTime={item.updated}>
            {t("myRecipes.updated", { date: date.format(new Date(item.updated)) })}
          </time>
        </p>
        {kind.collection === "notes" && <MemoryRowInfo item={item} />}
        {item.review_note && (
          <div className="rounded-md border bg-muted px-4 py-3">
            <p className="font-semibold">{t("myRecipes.reviewNote")}</p>
            <p className="whitespace-pre-line">{item.review_note}</p>
          </div>
        )}
        <RowActions kind={kind} item={item} title={title} />
      </div>
    </li>
  );
}
