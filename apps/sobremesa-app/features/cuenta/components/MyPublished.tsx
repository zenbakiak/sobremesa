"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MemoryCard } from "@/components/MemoryCard";
import { RecipeGrid } from "@/components/RecipeGrid";
import { t } from "@/lib/i18n";
import { useLive } from "@/lib/live";
import { myMemoriesQuery, myRecipesQuery } from "../queries";

const heading = "font-titulo text-2xl font-bold text-cafe italic md:text-4xl";

/** The person's published recipes and memories, kept fresh as they change. */
export function MyPublished({ authorId }: { authorId: string }) {
  const queryClient = useQueryClient();
  const recipes = useQuery(myRecipesQuery(authorId));
  const memories = useQuery(myMemoriesQuery(authorId));
  useLive([{ collection: "recipes" }, { collection: "notes" }], (e) => {
    queryClient.invalidateQueries({ queryKey: [e.record.collectionName, "author", authorId] });
  });

  return (
    <>
      <section aria-labelledby="mis-recetas" className="flex flex-col gap-6">
        <h2 id="mis-recetas" className={heading}>
          {t("profile.recipes")}
        </h2>
        {recipes.isError && <p className="text-lg">{t("profile.loadError")}</p>}
        {recipes.data &&
          (recipes.data.length ? (
            <RecipeGrid
              recipes={recipes.data}
              className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
            />
          ) : (
            <p className="text-lg text-cafe italic">{t("profile.recipesEmpty")}</p>
          ))}
      </section>
      <section aria-labelledby="mis-memorias" className="flex flex-col gap-6">
        <h2 id="mis-memorias" className={heading}>
          {t("profile.memories")}
        </h2>
        {memories.isError && <p className="text-lg">{t("profile.loadError")}</p>}
        {memories.data &&
          (memories.data.length ? (
            <ul className="grid gap-6 md:grid-cols-2">
              {memories.data.map((memory) => (
                <li key={memory.id} className="aspect-memoria">
                  <MemoryCard memory={memory} />
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-lg text-cafe italic">{t("profile.memoriesEmpty")}</p>
          ))}
      </section>
    </>
  );
}
