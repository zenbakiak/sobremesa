"use client";

import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { RecordSubscription } from "pocketbase";
import type { FieldValues, UseFormReturn } from "react-hook-form";
import type { RecipeStatus } from "@sobremesa/shared";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { type ContentKind, editHref } from "../kinds";
import { createDraft, updateDraft } from "./queries";
import { AUTOSAVE_TOAST, useAutosave } from "./useAutosave";

/** What an editor needs to know of the stored record (a recipe or a note). */
export type DraftMeta = {
  id: string;
  collectionId: string;
  slug: string;
  title: string;
  status: RecipeStatus;
};
type Stored = DraftMeta & { updated: string };

const metaOf = (r: DraftMeta): DraftMeta => ({
  id: r.id,
  collectionId: r.collectionId,
  slug: r.slug,
  title: r.title,
  status: r.status,
});

type Key<T> = Extract<keyof T, string>;

type Options<T extends FieldValues, R extends Stored> = {
  kind: ContentKind;
  /** The stored record, null for a new one. */
  record: R | null;
  authorId: string;
  form: UseFormReturn<T>;
  /** The body of the create or update for the changed fields. */
  patch: (changed: Key<T>[], values: T) => Promise<Record<string, unknown>> | Record<string, unknown>;
  savable: (field: Key<T>, value: unknown) => boolean;
  same: (a: unknown, b: unknown) => boolean;
  /** What the server holds of the form's fields (see useAutosave). */
  stored: T;
  /** Editable in any status, not only as a draft (an admin's drawer, PRD-25). Then nothing is saved by itself: the
   *  form checks everything first and calls `flush`. */
  anyStatus?: boolean;
};

/**
 * The stored side of an editor (recipe stepper, memory form): creates the draft once the title is valid (and moves
 * the URL to its /editar without remounting, so nothing typed is lost), saves changes by itself, changes the status,
 * and flags the form stale when someone else changes the record (never overwriting it).
 */
export function useDraft<T extends FieldValues & { title: string }, R extends Stored>({
  kind,
  record,
  authorId,
  form,
  patch,
  savable,
  same,
  stored: storedValues,
  anyStatus = false,
}: Options<T, R>) {
  const queryClient = useQueryClient();
  const [meta, setMeta] = useState<DraftMeta | null>(record && metaOf(record));
  const [stale, setStale] = useState(false);
  const id = useRef(record?.id ?? "");
  /** `updated` of the versions this page saved: their realtime events are not someone else's change. */
  const own = useRef(new Set(record ? [record.updated] : []));
  const editable = anyStatus || (meta?.status ?? "draft") === "draft";

  const stored = (saved: R) => {
    own.current.add(saved.updated);
    setMeta(metaOf(saved));
    void queryClient.invalidateQueries({ queryKey: [kind.collection, "mine"] });
    return saved;
  };

  const save = async (changed: Key<T>[], values: T) => {
    const body = await patch(changed, values);
    if (id.current) {
      stored(await updateDraft<R>(kind, id.current, body));
      return;
    }
    const created = stored(await createDraft<R>(kind, authorId, body));
    id.current = created.id;
    // Not router.replace: another page would mount and drop what was typed meanwhile (Next's history integration).
    window.history.replaceState(null, "", editHref(kind, created) ?? kind.base);
  };

  const autosave = useAutosave({
    form,
    save,
    savable,
    same,
    stored: storedValues,
    ready: (values) => !!id.current || savable("title" as Key<T>, values.title),
    enabled: editable && !anyStatus,
    // «Guardar» of the drawer saves everything or nothing (a slug taken keeps the title unsaved too).
    partial: !anyStatus,
  });

  useLive(meta ? [{ collection: kind.collection, topic: meta.id }] : [], (e: RecordSubscription) => {
    // A save of this page may still be on its way: compare once it has come back.
    void autosave.idle().then(() => {
      if (!own.current.has((e.record as { updated?: string }).updated ?? "")) setStale(true);
    });
  });

  /** Moves the record to another status (send to review, withdraw, unpublish, restore); rejects with the server's
   *  error. Pending changes are saved first. */
  const moveTo = async (to: RecipeStatus) => {
    await autosave.flush();
    if (!id.current) throw new Error(t("recipeForm.notCreated"));
    const saved = stored(await updateDraft<R>(kind, id.current, { status: to }));
    toast.success(t("myRecipes.changed", { title: saved.title, status: t(`recipeStatus.${to}`) }), {
      id: AUTOSAVE_TOAST,
    });
  };

  return { meta, stale, editable, flush: autosave.flush, moveTo };
}
