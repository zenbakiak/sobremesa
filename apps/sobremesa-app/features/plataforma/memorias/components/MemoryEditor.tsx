"use client";

import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { t } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { editorTaxonomyQuery } from "../../editor/queries";
import { termOptions } from "../../editor/values";
import { editorMemoryQuery } from "../queries";
import { MemoryForm } from "./MemoryForm";

/** /plataforma/memorias/new (no `id`) and /plataforma/memorias/[id]/editar: loads the memory and the terms, then
 *  renders the form once with them. Rendered inside RequireSession. */
export function MemoryEditor({ id }: { id?: string }) {
  const session = useSession();
  const taxonomy = useQuery(editorTaxonomyQuery());
  const note = useQuery({ ...editorMemoryQuery(id ?? ""), enabled: !!id });

  if (note.isError) {
    const missing = note.error instanceof ClientResponseError && note.error.status === 404;
    return (
      <p role="alert" className="text-lg">
        {t(missing ? "memoryForm.notFound" : "memoryForm.loadError")}
      </p>
    );
  }
  // Not a cached copy: it may predate the last saves, and the form takes its values only once.
  if (!session || !taxonomy.data || (id && !note.isFetchedAfterMount)) {
    return (
      <p role="status" className="text-lg">
        {t("memoryForm.loading")}
      </p>
    );
  }
  return (
    <MemoryForm
      key={id ?? "new"}
      note={note.data ?? null}
      options={termOptions(taxonomy.data)}
      authorId={session.id}
    />
  );
}
