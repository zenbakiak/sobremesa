"use client";

import Link from "next/link";
import { PlusIcon } from "lucide-react";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { pasteHref } from "../album";

/** "Agregar recuerdo +" (RecipeDetailV4.png): the form that pastes a memory in the album of `slug`; without a session,
 *  sign in first and come back to it. Until the session is read it points at the form, which asks for it too. */
export function AddMemoryLink({ slug }: { slug: string }) {
  const session = useSession();
  const form = pasteHref(slug);
  return (
    <Link
      href={session === null ? `/entrar?next=${encodeURIComponent(form)}` : form}
      className="inline-flex min-h-12 items-center gap-4 rounded-full bg-receta-acento px-6 py-2 font-serif text-xl text-tinta hover:bg-receta-acento/80 hover:text-tinta md:text-2xl"
    >
      {t("addMemory.cta")}
      <PlusIcon aria-hidden className="size-6" />
    </Link>
  );
}
