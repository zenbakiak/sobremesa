"use client";

import { useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { label, t } from "@/lib/i18n";
import { taxonomyErrors } from "../errors";
import { TAXONOMIES_KEY, TERMS_KEY, USAGE_KEY, moveTerm } from "../queries";
import { type TermUse, moveTargets, movedText, usesText } from "../terms";

/** "Mover a…" of a term in use: a dialog with the other terms of its taxonomy (not those under it) and a search box.
 *  Moving sends no realtime events, so on success it fetches taxonomies, terms and uses again, then says what moved. */
export function MoveTermDialog({
  term,
  taxonomy,
  terms,
  use,
}: {
  term: Term;
  taxonomy: Taxonomy;
  terms: Term[];
  use: TermUse;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [to, setTo] = useState("");
  const id = useId();
  const name = label(term.name);
  const targets = moveTargets(terms, term, query);
  // A choice the search hides is no choice: nothing moves where the person can't see.
  const chosen = targets.some((x) => x.id === to) ? to : "";

  const move = useMutation({
    mutationFn: () => moveTerm(term.id, chosen),
    onSuccess: async (moved) => {
      await Promise.all(
        [TAXONOMIES_KEY, TERMS_KEY, USAGE_KEY].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      const what = movedText(moved);
      toast.success(what ? t("taxonomyAdmin.moved", { what }) : t("taxonomyAdmin.movedNothing"));
      setOpen(false);
    },
  });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    setQuery("");
    setTo("");
    move.reset();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button type="button" variant="outline" size="sm" aria-label={t("taxonomyAdmin.moveOf", { name })}>
          {t("taxonomyAdmin.move")}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{t("taxonomyAdmin.moveTitle", { name })}</DialogTitle>
          <DialogDescription>
            {t("taxonomyAdmin.moveBody", { name, uses: usesText(use), taxonomy: label(taxonomy.name) })}
          </DialogDescription>
        </DialogHeader>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (chosen) move.mutate();
          }}
        >
          <div className="flex flex-col gap-2">
            <Label htmlFor={`${id}-search`} className="text-base">
              {t("taxonomyAdmin.moveSearch")}
            </Label>
            <Input
              id={`${id}-search`}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 text-base"
            />
          </div>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base">{t("taxonomyAdmin.moveTarget")}</legend>
            {targets.length ? (
              <ul className="flex max-h-64 flex-col overflow-y-auto rounded-md border">
                {targets.map((target) => (
                  <li key={target.id} className="border-b last:border-b-0">
                    <label className="flex cursor-pointer items-center gap-3 px-3 py-2 text-base has-checked:bg-muted">
                      <input
                        type="radio"
                        name={`${id}-to`}
                        value={target.id}
                        checked={chosen === target.id}
                        onChange={() => setTo(target.id)}
                        className="size-4 accent-primary"
                      />
                      {label(target.name)}
                    </label>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-muted-foreground">{t("taxonomyAdmin.moveNone")}</p>
            )}
          </fieldset>
          {move.isError && (
            <p role="alert" className="text-base font-medium text-destructive">
              {taxonomyErrors(move.error, []).form}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {t("taxonomyAdmin.cancel")}
            </Button>
            <Button type="submit" variant="secondary" disabled={!chosen || move.isPending}>
              {move.isPending ? t("taxonomyAdmin.moving") : t("taxonomyAdmin.moveConfirm")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
