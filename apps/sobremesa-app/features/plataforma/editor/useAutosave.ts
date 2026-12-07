"use client";

import { useCallback, useEffect, useRef } from "react";
import type { FieldValues, Path, UseFormReturn } from "react-hook-form";
import { ClientResponseError } from "pocketbase";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { fieldErrors } from "./review-errors";

/** One toast at a time: each save replaces the last one. */
export const AUTOSAVE_TOAST = "autosave";
export const AUTOSAVE_DELAY = 1000;

/** A top-level field of the form (the autosave compares and saves whole fields). */
type Key<T> = Extract<keyof T, string>;

type Options<T extends FieldValues> = {
  form: UseFormReturn<T>;
  /** Saves the changed fields; rejects with the server's error. */
  save: (changed: Key<T>[], values: T) => Promise<void>;
  /** Whether a field's value can be saved as it is (an empty title can't). */
  savable: (field: Key<T>, value: unknown) => boolean;
  /** Whether anything can be saved yet (a new recipe waits for its title). */
  ready: (values: T) => boolean;
  /** Same value of a field (lists by their items). */
  same: (a: unknown, b: unknown) => boolean;
  /** What the server holds (defaults to the form's values): a field that differs from it is saved. */
  stored?: T;
  enabled: boolean;
  delay?: number;
  /** When the server refuses some fields, save the others anyway (the default). False: all or nothing. */
  partial?: boolean;
};

/**
 * Saves a form by itself (PRD-07 §3): `delay` ms after the last change, one call with only the fields that changed
 * since the last save and can be saved, then a "Cambios guardados" toast. A failed save shows the server's message,
 * marks those fields unsaved and keeps what was typed; the next change tries them again. When the server names the
 * fields it refused, only those stay unsaved (with its message): the others are saved in a second call, unless
 * `partial` is false (then nothing is saved and the refused ones show why). Saves never
 * overlap.
 */
export function useAutosave<T extends FieldValues>({
  form,
  save,
  savable,
  ready,
  same,
  stored,
  enabled,
  delay = AUTOSAVE_DELAY,
  partial = true,
}: Options<T>) {
  const saved = useRef<T>(stored ?? form.getValues());
  const queue = useRef<Promise<void>>(Promise.resolve());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ save, savable, ready, same });
  useEffect(() => {
    latest.current = { save, savable, ready, same };
  });

  /** Saves what is pending now; resolves when every save so far has finished. */
  const flush = useCallback(() => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      const { save, savable, ready, same } = latest.current;
      const values = { ...form.getValues() };
      if (!ready(values)) return;
      const changed = (Object.keys(values) as Key<T>[]).filter(
        (k) => !same(values[k], saved.current[k]) && savable(k, values[k]),
      );
      if (!changed.length) return;
      const attempt = async (fields: Key<T>[]) => {
        await save(fields, values);
        saved.current = { ...saved.current, ...pick(values, fields) };
      };
      try {
        await attempt(changed);
        // Same toast as a failed save: drop its description.
        toast.success(t("recipeForm.saved"), { id: AUTOSAVE_TOAST, description: undefined });
      } catch (err) {
        // The fields the server names are the ones left unsaved; the rest are saved again without them.
        const rejected = fieldErrors(err, (name) => changed.find((k) => k === name)).fields;
        const named = Object.keys(rejected) as Key<T>[];
        const rest = changed.filter((k) => !named.includes(k));
        let unsaved = named.length ? named : changed;
        let description = describe(err);
        if (partial && named.length && rest.length) {
          try {
            await attempt(rest);
          } catch (again) {
            unsaved = changed;
            description = `${description} ${describe(again)}`;
          }
        }
        toast.error(t("recipeForm.saveError"), { id: AUTOSAVE_TOAST, description });
        for (const k of unsaved) {
          const reason = rejected[k];
          form.setError(k as unknown as Path<T>, {
            type: "server",
            message: reason ? t("recipeForm.unsavedBecause", { reason }) : t("recipeForm.unsaved"),
          });
        }
      }
    });
    return queue.current;
  }, [form, partial]);

  useEffect(() => {
    if (!enabled) return;
    const sub = form.watch(() => {
      clearTimeout(timer.current);
      timer.current = setTimeout(flush, delay);
    });
    return () => {
      sub.unsubscribe();
      clearTimeout(timer.current);
    };
  }, [form, enabled, delay, flush]);

  return { flush, idle: () => queue.current };
}

/** What to tell about a failed save: the server's messages for its fields (in Spanish, unlike PocketBase's generic
 *  "Failed to update record."), else its message, else the error's. */
function describe(err: unknown) {
  if (!(err instanceof ClientResponseError)) return err instanceof Error ? err.message : t("form.unexpected");
  const fields = Object.values(fieldErrors(err, (name) => name).fields);
  return fields.length ? fields.join(" ") : fieldErrors(err, () => undefined).message;
}

const pick = <T extends FieldValues>(values: T, keys: Key<T>[]) =>
  Object.fromEntries(keys.map((k) => [k, values[k]])) as unknown as Partial<T>;
