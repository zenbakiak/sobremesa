// Draws the graph of graph.ts with d3-force into an <svg> (behavior ported from apps/web/app/grafo/Graph.tsx):
// settled before it shows, fit to the width, zoom and pan (touch too), draggable nodes, neighbors lit on hover or
// focus. Colors are the site's tokens as Tailwind classes; GraphCanvas.tsx owns the tooltip and the navigation.

import * as d3 from "d3";
import type { GraphLink, GraphNode } from "./graph";

type Node = d3.SimulationNodeDatum & GraphNode;
type Link = d3.SimulationLinkDatum<Node> & Pick<GraphLink, "kind" | "s">;

export type DrawHandlers = {
  /** A node got the pointer or the focus (null when it left); `at` is its point in the svg's box. */
  onFocus: (node: GraphNode | null, at?: { x: number; y: number }) => void;
  onOpen: (node: GraphNode) => void;
};

const LINK_CLASS: Record<GraphLink["kind"], string> = {
  tree: "stroke-cafe/30",
  sim: "stroke-cielo",
  album: "stroke-calendula/40",
};
const DIM = "opacity-20";
const LABEL_ROOM = 120; // room on the right for the labels beside the dots
const PAD = 36;

const truncate = (s: string) => (s.length > 26 ? `${s.slice(0, 25)}…` : s);

export function drawGraph(
  svgEl: SVGSVGElement,
  graph: { nodes: GraphNode[]; links: GraphLink[] },
  on: DrawHandlers,
) {
  const nodes: Node[] = graph.nodes.map((n) => ({ ...n }));
  const links: Link[] = graph.links.map((l) => ({ ...l }));
  const svg = d3.select(svgEl);
  svg.selectAll("*").remove();
  const root = svg.append("g");
  const zoom = d3
    .zoom<SVGSVGElement, unknown>()
    .scaleExtent([0.2, 4])
    .on("zoom", (ev) => root.attr("transform", ev.transform));
  svg.call(zoom);

  const link = root
    .append("g")
    .selectAll("line")
    .data(links)
    .join("line")
    .attr("stroke-dasharray", (d) => (d.kind === "sim" ? "4 4" : null))
    .attr("class", (d) => `stroke-2 transition-opacity ${LINK_CLASS[d.kind]}`);
  const node = root
    .append("g")
    .selectAll<SVGGElement, Node>("g")
    .data(nodes)
    .join("g")
    .attr("class", "group cursor-pointer outline-none transition-opacity")
    .attr("tabindex", 0)
    .attr("role", "link")
    .attr("data-kind", (d) => d.kind)
    .attr("aria-label", (d) => `${d.label}, ${d.type}`);

  // Focus ring, then a hit target larger than the mark.
  node
    .append("circle")
    .attr("r", (d) => d.size + 5)
    .attr("class", "fill-none stroke-cobalto stroke-2 opacity-0 group-focus-visible:opacity-100");
  node
    .append("circle")
    .attr("r", (d) => Math.max(14, d.size + 6))
    .attr("class", "fill-transparent");
  node
    .filter((d) => d.kind !== "album")
    .append("circle")
    .attr("r", (d) => d.size)
    .attr("class", (d) => `${d.swatch.fill} stroke-crema stroke-2`);
  // An album is a card pasted on the page: a rounded square, a little tilted, with its number of memories.
  const album = node.filter((d) => d.kind === "album");
  album
    .append("rect")
    .attr("x", (d) => -d.size)
    .attr("y", (d) => -d.size)
    .attr("width", (d) => d.size * 2)
    .attr("height", (d) => d.size * 2)
    .attr("rx", 4)
    .attr("transform", "rotate(-6)")
    .attr("class", (d) => `${d.swatch.fill} stroke-crema stroke-2`);
  album
    .append("text")
    .attr("text-anchor", "middle")
    .attr("dy", "0.35em")
    .attr("class", "pointer-events-none fill-crema text-xs font-bold")
    .text((d) => String(d.count ?? ""));
  node
    .filter((d) => d.labelled)
    .append("text")
    .attr("x", (d) => d.size + 5)
    .attr("y", 4)
    .attr("class", "fill-tinta text-xs")
    .text((d) => truncate(d.label));

  const sim = d3
    .forceSimulation(nodes)
    .force(
      "link",
      d3
        .forceLink<Node, Link>(links)
        .id((d) => d.id)
        .distance((l) => (l.kind === "sim" ? 60 + (1 - (l.s ?? 0)) * 200 : l.kind === "album" ? 40 : 70))
        .strength((l) => (l.kind === "sim" ? 0.2 : l.kind === "album" ? 1 : 0.5)),
    )
    .force(
      "charge",
      d3.forceManyBody<Node>().strength((d) => (d.kind === "term" ? -380 : -260)),
    )
    .force(
      "collide",
      d3.forceCollide<Node>((d) => d.size + 30),
    )
    .force("x", d3.forceX(0).strength(0.05))
    .force("y", d3.forceY(0).strength(0.07))
    .stop();
  const tick = () => {
    link
      .attr("x1", (d) => (d.source as Node).x ?? 0)
      .attr("y1", (d) => (d.source as Node).y ?? 0)
      .attr("x2", (d) => (d.target as Node).x ?? 0)
      .attr("y2", (d) => (d.target as Node).y ?? 0);
    node.attr("transform", (d) => `translate(${d.x ?? 0},${d.y ?? 0})`);
  };
  sim.tick(300); // settle before showing: no jitter on open
  tick();
  sim.on("tick", tick); // later ticks only come from dragging

  /** Fits the whole graph to the svg's current size. */
  const fit = () => {
    if (!nodes.length) return;
    const { width: W, height: H } = svgEl.getBoundingClientRect();
    const [x0, x1] = d3.extent(nodes, (d) => d.x ?? 0) as [number, number];
    const [y0, y1] = d3.extent(nodes, (d) => d.y ?? 0) as [number, number];
    const room = W > 600 ? LABEL_ROOM : LABEL_ROOM / 2;
    const k = Math.min(2, (W - PAD * 2 - room) / Math.max(1, x1 - x0), (H - PAD * 2) / Math.max(1, y1 - y0));
    const at = d3.zoomIdentity.translate((W - room) / 2 - (k * (x0 + x1)) / 2, H / 2 - (k * (y0 + y1)) / 2);
    svg.call(zoom.transform, at.scale(Math.max(0.2, k)));
  };
  fit();

  const near = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
  for (const l of links) {
    const s = (l.source as Node).id;
    const d = (l.target as Node).id;
    near.get(s)?.add(d);
    near.get(d)?.add(s);
  }
  const highlight = (d: Node | null) => {
    node.classed(DIM, (n) => !!d && !near.get(d.id)?.has(n.id));
    link.classed(DIM, (l) => !!d && (l.source as Node).id !== d.id && (l.target as Node).id !== d.id);
  };
  const point = (el: Element) => {
    const box = svgEl.getBoundingClientRect();
    const r = el.getBoundingClientRect();
    return { x: r.right - box.left, y: r.bottom - box.top };
  };

  node
    .on("pointerenter focus", function (_, d) {
      highlight(d);
      on.onFocus(d, point(this));
    })
    .on("pointerleave blur", () => {
      highlight(null);
      on.onFocus(null);
    })
    .on("click", (_, d) => on.onOpen(d))
    .on("keydown", (ev: KeyboardEvent, d) => {
      if (ev.key === "Enter") on.onOpen(d);
    })
    .call(
      d3
        .drag<SVGGElement, Node>()
        .on("start", (ev, d) => {
          if (!ev.active) sim.alphaTarget(0.3).restart();
          d.fx = d.x;
          d.fy = d.y;
        })
        .on("drag", (ev, d) => {
          d.fx = ev.x;
          d.fy = ev.y;
        })
        .on("end", (ev, d) => {
          if (!ev.active) sim.alphaTarget(0);
          d.fx = d.fy = null;
        }),
    );

  return {
    fit,
    stop: () => {
      sim.stop();
      svg.on(".zoom", null);
    },
  };
}
