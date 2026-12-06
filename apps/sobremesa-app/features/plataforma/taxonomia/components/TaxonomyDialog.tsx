"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import type { Taxonomy } from "@sobremesa/shared";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { label, t } from "@/lib/i18n";
import { TaxonomyForm } from "./TaxonomyForm";

/** The button and dialog that create a taxonomy or, with `taxonomy`, edit its name, description and whether a recipe
 *  takes one or several of its values. */
export function TaxonomyDialog({ taxonomy }: { taxonomy?: Taxonomy }) {
  const [open, setOpen] = useState(false);
  const name = taxonomy && label(taxonomy.name);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {taxonomy ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label={t("taxonomyAdmin.editTaxonomyOf", { name: name ?? "" })}
          >
            {t("taxonomyAdmin.edit")}
          </Button>
        ) : (
          <Button type="button" variant="secondary" className="self-start">
            <PlusIcon aria-hidden />
            {t("taxonomyAdmin.newTaxonomy")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {t(taxonomy ? "taxonomyAdmin.editTaxonomy" : "taxonomyAdmin.newTaxonomy")}
          </DialogTitle>
          {name && <DialogDescription>{name}</DialogDescription>}
        </DialogHeader>
        <TaxonomyForm taxonomy={taxonomy} onDone={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
