import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { pasteHref } from "../album";

/** "+ Pegar un recuerdo" in cobalt, to the form of the album of `slug`. */
export function PasteLink({ slug, className }: { slug: string; className?: string }) {
  return (
    <Link
      href={pasteHref(slug)}
      className={buttonVariants({
        variant: "secondary",
        className: cn("hover:text-secondary-foreground", className),
      })}
    >
      <PlusIcon aria-hidden className="size-4" />
      {t("album.paste")}
    </Link>
  );
}
