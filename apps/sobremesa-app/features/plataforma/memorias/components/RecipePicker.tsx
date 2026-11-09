"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useController, useFormContext } from "react-hook-form";
import { XIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n";
import { useDebounced } from "@/lib/use-debounced";
import { EditorField } from "../../editor/components/EditorField";
import { relatedRecipesQuery } from "../queries";
import type { MemoryValues } from "../schemas";

/** The recipe a memory is about (optional): a search among the published recipes and the person's own; the chosen
 *  one shows with a button to remove it. `initialTitle` is the title of the stored one. */
export function RecipePicker({ authorId, initialTitle }: { authorId: string; initialTitle?: string }) {
  const { control } = useFormContext<MemoryValues>();
  const { field } = useController({ control, name: "recipe" });
  const [chosen, setChosen] = useState(initialTitle ?? "");
  const [q, setQ] = useState("");
  const debounced = useDebounced(q.trim(), 300);
  const results = useQuery({
    ...relatedRecipesQuery(authorId, debounced),
    enabled: !field.value && !!debounced,
  });

  const choose = (id: string, title: string) => {
    setChosen(title);
    setQ("");
    field.onChange(id);
  };

  if (field.value)
    return (
      <EditorField id="memory-recipe" label={t("memoryForm.recipe")} hint={t("memoryForm.recipeHint")}>
        {(a11y) => (
          <div className="flex flex-wrap items-center gap-3">
            <output
              id={a11y.id}
              aria-describedby={a11y["aria-describedby"]}
              className="text-lg font-semibold"
            >
              {chosen || t("memoryForm.recipeUnknown")}
            </output>
            <Button type="button" variant="outline" onClick={() => choose("", "")}>
              <XIcon aria-hidden />
              {t("memoryForm.recipeRemove")}
            </Button>
          </div>
        )}
      </EditorField>
    );

  return (
    <EditorField id="memory-recipe" label={t("memoryForm.recipe")} hint={t("memoryForm.recipeHint")}>
      {(a11y) => (
        <div className="flex flex-col gap-2">
          <Input
            {...a11y}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onBlur={field.onBlur}
            placeholder={t("memoryForm.recipePlaceholder")}
            className="h-11 max-w-xl bg-background text-lg md:text-lg"
          />
          {results.data &&
            (results.data.length ? (
              <ul aria-label={t("memoryForm.recipeResults")} className="flex max-w-xl flex-col gap-1">
                {results.data.map((r) => (
                  <li key={r.id}>
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-auto w-full justify-start text-left text-base whitespace-normal"
                      onClick={() => choose(r.id, r.title)}
                    >
                      {r.title}
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-base text-muted-foreground">{t("memoryForm.recipeNone")}</p>
            ))}
        </div>
      )}
    </EditorField>
  );
}
