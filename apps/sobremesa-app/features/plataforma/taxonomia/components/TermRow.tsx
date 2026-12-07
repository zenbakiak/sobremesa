"use client";

import { useQueryClient } from "@tanstack/react-query";
import { ArrowDownIcon, ArrowUpIcon } from "lucide-react";
import type { Taxonomy, Term } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { label, t } from "@/lib/i18n";
import { TERMS_KEY, USAGE_KEY, deleteTerm, type VisibilityChange } from "../queries";
import { type TermUse, inRecords, inUse, usesText } from "../terms";
import { ClearTermDialog } from "./ClearTermDialog";
import { ConfirmDelete } from "./ConfirmDelete";
import { MoveTermDialog } from "./MoveTermDialog";
import { TermDialog } from "./TermDialog";

/** A term of a taxonomy: its visibility box, what uses it and its synonyms, then Subir/Bajar, Editar, Mover a… (when
 *  something uses it), Quitar de recetas y memorias (when some have it) and Borrar (only when nothing uses it). */
export function TermRow({
  term,
  taxonomy,
  terms,
  use,
  first,
  last,
  sorting,
  onChange,
  onSort,
}: {
  term: Term;
  taxonomy: Taxonomy;
  terms: Term[];
  use: TermUse;
  first: boolean;
  last: boolean;
  sorting: boolean;
  onChange: (change: VisibilityChange) => void;
  onSort: (step: -1 | 1) => void;
}) {
  const queryClient = useQueryClient();
  const name = label(term.name);
  const id = `term-${term.id}`;
  const synonyms = Array.isArray(term.meta?.synonyms) ? term.meta.synonyms.join(", ") : "";
  const used = inUse(use);

  return (
    <li className="flex flex-col gap-3 border-b py-4 lg:flex-row lg:items-start lg:justify-between">
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex items-center gap-3">
          <Checkbox
            id={id}
            checked={term.active}
            onCheckedChange={(on) =>
              onChange({ collection: "terms", id: term.id, patch: { active: on === true } })
            }
            className="size-5 bg-background"
          />
          <Label htmlFor={id} className="font-cuenta text-lg font-normal">
            {name}
          </Label>
        </div>
        <p className="ps-8 text-base text-muted-foreground">{usesText(use)}</p>
        {synonyms && (
          <p className="ps-8 text-sm break-words text-muted-foreground">
            {t("taxonomyAdmin.synonymsList", { list: synonyms })}
          </p>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 ps-8 lg:max-w-md lg:justify-end lg:ps-0">
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={first || sorting}
          onClick={() => onSort(-1)}
          aria-label={t("taxonomyAdmin.moveUp", { name })}
        >
          <ArrowUpIcon aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon-sm"
          disabled={last || sorting}
          onClick={() => onSort(1)}
          aria-label={t("taxonomyAdmin.moveDown", { name })}
        >
          <ArrowDownIcon aria-hidden />
        </Button>
        <TermDialog taxonomy={taxonomy} term={term} />
        {used && <MoveTermDialog term={term} taxonomy={taxonomy} terms={terms} use={use} />}
        {inRecords(use) && <ClearTermDialog term={term} taxonomy={taxonomy} use={use} />}
        <ConfirmDelete
          label={t("taxonomyAdmin.deleteTermOf", { name })}
          title={t("taxonomyAdmin.deleteTermTitle", { name })}
          body={t("taxonomyAdmin.deleteTermBody")}
          blocked={used ? t("taxonomyAdmin.termInUse") : undefined}
          done={t("taxonomyAdmin.termDeleted")}
          failed={t("taxonomyAdmin.termDeleteError")}
          onDelete={async () => {
            await deleteTerm(term.id);
            await Promise.all([
              queryClient.invalidateQueries({ queryKey: TERMS_KEY }),
              queryClient.invalidateQueries({ queryKey: USAGE_KEY }),
            ]);
          }}
        />
      </div>
    </li>
  );
}
