"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import * as d3 from "d3";
import type { I18nText } from "@sobremesa/shared";
import { label, t } from "@/lib/i18n";

export type GraphData = {
  taxonomies: { key: string; name: I18nText }[];
  terms: { id: string; key: string; name: I18nText; taxonomy: string; parent?: string }[];
  recipes: { id: string; title: string; slug: string; terms: string[] | null }[];
  links: { source: string; target: string; s: number }[];
};

type Node = d3.SimulationNodeDatum & {
  id: string; type: "recipe" | "term"; label: string; sub: string; color: string; r: number; href: string;
};
type Link = d3.SimulationLinkDatum<Node> & { type: "tree" | "sim"; s?: number };

// One colour per classification, by taxonomy order (same palette idea as Linkeer).
const PALETTE = ["#2a78d6", "#eb6834", "#1baf7a", "#c98500", "#e87ba4", "#008300", "#4a3aa7", "#e34948", "#7a6a5d"];
// Ingredients add many nodes; start with them hidden.
const HIDDEN_BY_DEFAULT = ["ingredient"];

export default function Graph({ data }: { data: GraphData }) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement>(null);
  const tipRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(() => new Set(data.taxonomies.map((x) => x.key).filter((k) => !HIDDEN_BY_DEFAULT.includes(k))));
  const [showSim, setShowSim] = useState(true);

  const color = useMemo(() => {
    const m = new Map(data.taxonomies.map((x, i) => [x.key, PALETTE[i % PALETTE.length]]));
    return (tax: string) => m.get(tax) ?? "#8a8a84";
  }, [data]);
  const taxName = useMemo(() => new Map(data.taxonomies.map((x) => [x.key, label(x.name)])), [data]);

  useEffect(() => {
    const svgEl = svgRef.current!, tip = tipRef.current!;
    const terms = data.terms.filter((x) => visible.has(x.taxonomy));
    const termIds = new Set(terms.map((x) => x.id));
    const nodes: Node[] = [
      ...terms.map((x): Node => ({
        id: x.id, type: "term", label: label(x.name), sub: `${taxName.get(x.taxonomy)} · ${t("graph.clickFilter")}`,
        color: color(x.taxonomy), r: x.parent ? 9 : 12,
        href: x.taxonomy === "ingredient" ? `/buscar?ingredients=${x.key}` : `/buscar?terms=${x.taxonomy}:${x.key}`,
      })),
      ...data.recipes.map((r): Node => ({
        id: r.id, type: "recipe", label: r.title, sub: t("graph.recipe"), color: "var(--accent)", r: 8, href: `/recetas/${r.slug}`,
      })),
    ];
    const links: Link[] = [
      ...data.recipes.flatMap((r) => (r.terms ?? []).filter((id) => termIds.has(id)).map((id): Link => ({ source: id, target: r.id, type: "tree" }))),
      ...terms.filter((x) => x.parent && termIds.has(x.parent)).map((x): Link => ({ source: x.parent!, target: x.id, type: "tree" })),
      ...(showSim ? data.links.map((l): Link => ({ source: l.source, target: l.target, type: "sim", s: l.s })) : []),
    ];

    const svg = d3.select(svgEl);
    svg.selectAll("*").remove();
    const { width: W, height: H } = svgEl.getBoundingClientRect();
    const root = svg.append("g");
    const zoom = d3.zoom<SVGSVGElement, unknown>().scaleExtent([0.2, 4]).on("zoom", (ev) => root.attr("transform", ev.transform));
    svg.call(zoom);

    const link = root.append("g").selectAll("line").data(links).join("line").attr("class", (d) => "g-link" + (d.type === "sim" ? " sim" : ""));
    const node = root.append("g").selectAll<SVGGElement, Node>("g").data(nodes).join("g")
      .attr("class", (d) => "g-node " + d.type).attr("tabindex", 0).attr("role", "link").attr("aria-label", (d) => d.label);
    node.append("circle").attr("class", "hit").attr("r", (d) => Math.max(14, d.r + 6)); // hit target larger than the mark
    node.append("circle").attr("class", "dot").attr("r", (d) => d.r).attr("fill", (d) => d.color);
    const showRecipeLabels = data.recipes.length <= 15; // recipe titles only while they fit; otherwise on hover
    node.filter((d) => d.type === "term" || showRecipeLabels).append("text").attr("x", (d) => d.r + 5).attr("y", 4)
      .text((d) => (d.label.length > 26 ? d.label.slice(0, 25) + "…" : d.label));

    const sim = d3.forceSimulation(nodes)
      .force("link", d3.forceLink<Node, Link>(links).id((d) => d.id)
        .distance((l) => (l.type === "sim" ? 60 + (1 - (l.s ?? 0)) * 200 : 70))
        .strength((l) => (l.type === "sim" ? 0.2 : 0.5)))
      .force("charge", d3.forceManyBody<Node>().strength((d) => (d.type === "term" ? -380 : -260)))
      .force("collide", d3.forceCollide<Node>((d) => d.r + 30)) // room for the label beside each dot
      .force("x", d3.forceX(0).strength(0.05)).force("y", d3.forceY(0).strength(0.07))
      .stop();
    const draw = () => {
      link.attr("x1", (d) => (d.source as Node).x!).attr("y1", (d) => (d.source as Node).y!)
        .attr("x2", (d) => (d.target as Node).x!).attr("y2", (d) => (d.target as Node).y!);
      node.attr("transform", (d) => `translate(${d.x},${d.y})`);
    };
    sim.tick(300); draw(); // settle before showing: no jitter on open
    sim.on("tick", draw);  // later ticks only come from dragging

    // fit the whole graph (room on the right for labels)
    const xs = d3.extent(nodes, (d) => d.x!) as [number, number], ys = d3.extent(nodes, (d) => d.y!) as [number, number];
    const pad = 36, labelRoom = 120;
    if (nodes.length) {
      const k = Math.min(2, (W - pad * 2 - labelRoom) / Math.max(1, xs[1] - xs[0]), (H - pad * 2) / Math.max(1, ys[1] - ys[0]));
      svg.call(zoom.transform, d3.zoomIdentity.translate((W - labelRoom) / 2 - k * (xs[0] + xs[1]) / 2, H / 2 - k * (ys[0] + ys[1]) / 2).scale(k));
    }

    const near = new Map(nodes.map((n) => [n.id, new Set([n.id])]));
    for (const l of links) { const s = (l.source as Node).id, d = (l.target as Node).id; near.get(s)!.add(d); near.get(d)!.add(s); }
    const focus = (d: Node | null) => {
      svg.classed("hovering", !!d);
      node.classed("on", (n) => !!d && near.get(d.id)!.has(n.id));
      link.classed("on", (l) => !!d && ((l.source as Node).id === d.id || (l.target as Node).id === d.id));
    };
    const box = svgEl.parentElement!;
    node.on("pointerenter focus", (_, d) => {
        focus(d);
        tip.replaceChildren(d.label, Object.assign(document.createElement("small"), { textContent: d.sub }));
        tip.hidden = false;
      })
      .on("pointermove", (ev: PointerEvent) => {
        const b = box.getBoundingClientRect();
        tip.style.left = Math.min(ev.clientX - b.left + 14, b.width - 290) + "px";
        tip.style.top = ev.clientY - b.top + 14 + "px";
      })
      .on("pointerleave blur", () => { focus(null); tip.hidden = true; })
      .on("click keydown", (ev: Event, d) => {
        if (ev instanceof KeyboardEvent && ev.key !== "Enter") return;
        router.push(d.href);
      })
      .call(d3.drag<SVGGElement, Node>()
        .on("start", (ev, d) => { if (!ev.active) sim.alphaTarget(0.3).restart(); d.fx = d.x; d.fy = d.y; })
        .on("drag", (ev, d) => { d.fx = ev.x; d.fy = ev.y; })
        .on("end", (ev, d) => { if (!ev.active) sim.alphaTarget(0); d.fx = d.fy = null; }));

    return () => { sim.stop(); };
  }, [data, visible, showSim, color, taxName, router]);

  const toggle = (key: string) => setVisible((v) => {
    const next = new Set(v);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });

  return (
    <div className="graph">
      <div className="graph-head">
        <h1>{t("graph.title")}</h1>
        <span className="muted">{t("graph.stats", { recipes: data.recipes.length, terms: data.terms.length, links: data.links.length })}</span>
        <div className="legend" role="group" aria-label={t("graph.legend")}>
          {data.taxonomies.map((x) => (
            <label key={x.key} className="c">
              <input type="checkbox" checked={visible.has(x.key)} onChange={() => toggle(x.key)} />
              <i style={{ background: color(x.key) }} />{label(x.name)}
            </label>
          ))}
          <label><input type="checkbox" checked={showSim} onChange={() => setShowSim(!showSim)} /><i className="ln sim" />{t("graph.similar")}</label>
          <span><i className="ln" />{t("graph.belongs")}</span>
          <span><i style={{ background: "var(--accent)" }} />{t("graph.recipe")}</span>
        </div>
      </div>
      <svg ref={svgRef} role="img" aria-label={t("graph.aria")} />
      <div ref={tipRef} className="g-tip" hidden />
    </div>
  );
}
