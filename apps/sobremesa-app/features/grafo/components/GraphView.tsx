"use client";

import { useMemo, useState } from "react";
import { buildGraph, initialFilters, legend, type GraphData } from "../graph";
import { GraphCanvas } from "./GraphCanvas";
import { GraphFilters } from "./GraphFilters";

/** The filters and the canvas they drive (Ingredientes starts off). */
export function GraphView({ data }: { data: GraphData }) {
  const [on, setOn] = useState(() => initialFilters(data));
  const items = useMemo(() => legend(data), [data]);
  const { nodes, links } = useMemo(() => buildGraph(data, on), [data, on]);

  const toggle = (key: string) =>
    setOn((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <div className="flex flex-col gap-4">
      <GraphFilters items={items} on={on} onToggle={toggle} />
      <GraphCanvas nodes={nodes} links={links} />
    </div>
  );
}
