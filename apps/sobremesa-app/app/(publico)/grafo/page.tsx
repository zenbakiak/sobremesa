import type { Metadata } from "next";
import { connection } from "next/server";
import { LiveRefresh } from "@/components/LiveRefresh";
import { GraphHeader } from "@/features/grafo/components/GraphHeader";
import { GraphView } from "@/features/grafo/components/GraphView";
import { RecipeIndex } from "@/features/grafo/components/RecipeIndex";
import { graphSummary } from "@/features/grafo/graph";
import { graphMetadata } from "@/features/grafo/meta";
import { getGraph } from "@/features/grafo/queries";
import { t } from "@/lib/i18n";

export const metadata: Metadata = graphMetadata();

export default async function GraphPage() {
  await connection(); // published recipes and memories change: render per request
  const data = await getGraph();
  return (
    <div className="mx-auto flex w-full max-w-contenido flex-col gap-5 px-5 pt-5 pb-20 sm:gap-10 sm:pt-12 md:px-15">
      <LiveRefresh subs={[{ collection: "recipes" }, { collection: "terms" }, { collection: "notes" }]} />
      <GraphHeader summary={data && data.recipes.length > 0 ? graphSummary(data) : undefined} />
      {!data ? (
        <p role="alert" className="text-xl text-cafe italic">
          {t("graph.error")}
        </p>
      ) : data.recipes.length === 0 ? (
        <p className="text-xl text-cafe italic">{t("graph.empty")}</p>
      ) : (
        <>
          <GraphView data={data} />
          <RecipeIndex data={data} />
        </>
      )}
    </div>
  );
}
