import { t } from "@/lib/i18n";
import type { MemoryCardData } from "../queries";
import { MemoryCard } from "@/components/MemoryCard";

/** Memories, poems and stories about one recipe, at the foot of its page. Nothing when there are none. */
export function RecipeMemories({ memories }: { memories: MemoryCardData[] }) {
  if (memories.length === 0) return null;
  return (
    <section aria-labelledby="receta-memorias" className="flex flex-col gap-5">
      <h2 id="receta-memorias" className="font-titulo text-3xl font-bold text-cafe italic">
        {t("recipe.memories")}
      </h2>
      <ul className="grid gap-5 md:grid-cols-2">
        {memories.map((memory) => (
          <li key={memory.id} className="aspect-memoria">
            <MemoryCard memory={memory} />
          </li>
        ))}
      </ul>
    </section>
  );
}
