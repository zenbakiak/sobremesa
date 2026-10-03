import type { Metadata } from "next";
import { serverPb } from "@/lib/pb";
import { t } from "@/lib/i18n";
import Graph, { type GraphData } from "./Graph";
import LiveRefresh from "@/components/LiveRefresh";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: t("graph.title") };

export default async function GraphPage() {
  const data = await serverPb().send<GraphData>("/api/sobremesa/graph", {});
  return (
    <>
      <LiveRefresh subs={[{ collection: "recipes" }, { collection: "terms" }]} />
      <Graph data={data} />
    </>
  );
}
