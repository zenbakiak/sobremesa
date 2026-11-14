"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { t } from "@/lib/i18n";
import { editHref, MEMORIES } from "../kinds";
import { memoryRecipeQuery } from "../queries";

/** /plataforma/memorias/[id]/editar, the editor of PRD-07: memories are now edited in their album's form (PRD-11,
 *  decision 1), so it sends there; to Mis memorias when the memory has no (published) recipe or can't be read. The
 *  session lives in the browser, so this can't be a server redirect. */
export function MemoryEditRedirect({ id }: { id: string }) {
  const router = useRouter();
  const note = useQuery(memoryRecipeQuery(id));
  const target = note.isError ? MEMORIES.base : note.data && (editHref(MEMORIES, note.data) ?? MEMORIES.base);
  useEffect(() => {
    if (target) router.replace(target);
  }, [target, router]);
  return (
    <p role="status" className="mx-auto w-full max-w-contenido px-5 pt-12 pb-20 text-lg md:px-15">
      {t("pegarRecuerdo.loading")}
    </p>
  );
}
