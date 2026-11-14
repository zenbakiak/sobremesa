import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { pasteHref } from "../album";

/** "+ Pegar un recuerdo" in cobalt, to the form of the album of `slug`. */
export function PasteLink({ slug, className }: { slug: string; className?: string }) {
  return (
    <Link
      href={pasteHref(slug)}
      className={cn(
        "inline-flex min-h-12 items-center justify-center gap-2 rounded-md bg-cobalto px-6 py-2 text-base font-medium text-crema hover:bg-cobalto/90 hover:text-crema",
        className,
      )}
    >
      <PlusIcon aria-hidden className="size-4" />
      {t("album.paste")}
    </Link>
  );
}
