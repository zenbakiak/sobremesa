import Link from "next/link";
import { t, tn } from "@/lib/i18n";
import { recipeIndex, type GraphData } from "../graph";

/** Under the canvas: every recipe of the graph with its link (and its album's), for whoever doesn't use the graph. */
export function RecipeIndex({ data }: { data: GraphData }) {
  return (
    <section aria-labelledby="grafo-lista" className="flex flex-col gap-4">
      <h2 id="grafo-lista" className="font-titulo text-2xl text-cafe italic">
        {t("graph.list")}
      </h2>
      <ul className="columns-1 gap-8 sm:columns-2 lg:columns-3">
        {recipeIndex(data).map((r) => (
          <li key={r.id} className="break-inside-avoid py-1 text-base">
            <Link href={r.href} className="text-secondary underline underline-offset-4">
              {r.title}
            </Link>
            {r.album && (
              <>
                {" · "}
                <Link href={r.album.href} className="text-cafe underline underline-offset-4">
                  {tn("graph.listAlbum", r.album.memories)}
                </Link>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
