"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { t } from "@/lib/i18n";
import { drawGraph } from "../draw";
import type { GraphLink, GraphNode } from "../graph";

type Tip = { node: GraphNode; x: number; y: number };

/** The d3 canvas (draw.ts) and the tooltip of the node under the pointer or the focus. Click or Enter opens it. */
export function GraphCanvas({ nodes, links }: { nodes: GraphNode[]; links: GraphLink[] }) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const [tip, setTip] = useState<Tip | null>(null);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const graph = drawGraph(
      svg,
      { nodes, links },
      {
        onFocus: (node, at) => setTip(node && at ? { node, ...at } : null),
        onOpen: (node) => router.push(node.href),
      },
    );
    let width = svg.getBoundingClientRect().width;
    const resize = new ResizeObserver(() => {
      const next = svg.getBoundingClientRect().width;
      if (next !== width) graph.fit(); // a new width (rotated phone, resized window): fit again
      width = next;
    });
    resize.observe(svg);
    return () => {
      resize.disconnect();
      graph.stop();
    };
  }, [nodes, links, router]);

  return (
    <div className="relative overflow-hidden rounded-lg border border-border bg-papel">
      <svg
        ref={svgRef}
        role="group"
        aria-label={t("graph.canvas")}
        className="block h-120 w-full touch-none md:h-160"
      />
      {tip && (
        <div
          role="tooltip"
          className="pointer-events-none absolute z-10 flex max-w-72 flex-col rounded-md border border-border bg-crema px-3 py-2 text-sm text-tinta shadow-papel"
          style={{ left: tip.x, top: tip.y }}
        >
          {tip.node.label}
          <small className="text-cafe">{tip.node.type}</small>
        </div>
      )}
    </div>
  );
}
