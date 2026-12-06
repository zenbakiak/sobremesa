import type { ReactNode } from "react";
import ReactMarkdown, { type Components, type Options } from "react-markdown";
import remarkGfm from "remark-gfm";
import { dropHtml, groupH4, plainText } from "@sobremesa/shared";
import { cn } from "@/lib/utils";

// Long text written by people (a recipe's story and steps, later memories) in Markdown. Raw HTML never renders:
// remarkDropHtml removes each tag and what it encloses (skipHtml alone keeps the text between `<script>` and
// `</script>`), and a link whose URL react-markdown cleaned (javascript:, data:…) shows as plain text.
// Sizes favor reading at arm's length in a kitchen: 18 px body, 20 px on wider screens, generous line height.
// `wrap-anywhere`: a long run without spaces (a URL pasted as text) breaks instead of widening the page; `break-words`
// alone would not, since each block is a flex item that grows to its longest word.
const prose = cn(
  "flex flex-col gap-4 text-lg leading-8 wrap-anywhere md:text-xl md:leading-9",
  "[&_h1,&_h2,&_h3,&_h4]:font-titulo [&_h1,&_h2,&_h3,&_h4]:font-bold [&_h1,&_h2,&_h3,&_h4]:text-cafe [&_h1,&_h2,&_h3,&_h4]:italic",
  "[&_h1,&_h2]:text-2xl [&_h3,&_h4]:text-xl",
  "[&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-4 [&_ol]:pl-7 [&_ol_li]:marker:font-semibold",
  "[&_li]:pl-1 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-7",
  "[&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-4",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-cafe [&_blockquote]:pl-4 [&_blockquote]:text-cafe [&_blockquote]:italic",
  // GFM tables (`gfm`): words wrap normally inside them (`wrap-anywhere` would squeeze each column to one letter) and
  // the table scrolls sideways inside its wrapper (see `components`) instead of widening the page.
  "[&_table]:min-w-full [&_table]:text-base [&_table]:wrap-normal md:[&_table]:text-lg",
  "[&_th]:text-left [&_th]:font-semibold [&_th]:text-cafe [&_thead]:border-b-2 [&_thead]:border-cafe",
  "[&_tbody_tr]:border-b [&_tbody_tr]:border-border [&_td,&_th]:px-3 [&_td,&_th]:py-2 [&_td,&_th]:align-top",
);

export type MdNode = {
  type: string;
  value?: string;
  depth?: number;
  children?: MdNode[];
  data?: { hName?: string; hProperties?: Record<string, string | number> };
};

/** Removes raw HTML and what it encloses (see above); for every Markdown written by people. */
export const remarkDropHtml = () => (tree: MdNode) => dropHtml(tree);

/** Wraps each top-level `####` and what follows it (shared `groupH4`, the same sections the voice reads) in a
 *  `section`, and tells each `h4` which one it is, from 1. */
const remarkSectionH4 = () => (tree: MdNode) => {
  let n = 0;
  tree.children = groupH4(tree.children ?? []).map((g) => {
    if (!Array.isArray(g)) return g;
    const [h4] = g;
    h4.data = { ...h4.data, hProperties: { dataSection: ++n, dataTitle: plainText(h4).trim() } };
    return { type: "h4Section", children: g, data: { hName: "section" } };
  });
};

/** How the `####` sections look: their `className` and their title row, built from the `h4`, its text and the
 *  section's number (from 1, as `h4:<field>:<n>` of `speechSections` counts them). */
export type H4Sections = {
  className: string;
  title: (h4: ReactNode, section: { n: number; title: string }) => ReactNode;
};

function h4Components({ className, title }: H4Sections): Components {
  return {
    section: ({ children }) => <section className={cn("flex flex-col gap-4", className)}>{children}</section>,
    h4: ({ node, children }) =>
      title(<h4>{children}</h4>, {
        n: Number(node?.properties.dataSection ?? 0),
        title: String(node?.properties.dataTitle ?? ""),
      }),
  };
}

const components: Components = {
  a: ({ href, title, children }) =>
    href ? (
      <a href={href} title={title}>
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
  table: ({ children }) => (
    <div className="overflow-x-auto">
      <table>{children}</table>
    </div>
  ),
};

// `singleTilde: false`: "2~3 tazas" is a range, not the start of a strikethrough; only `~~text~~` strikes through.
const gfmPlugins: NonNullable<Options["remarkPlugins"]> = [[remarkGfm, { singleTilde: false }]];

/** `components` replaces how some elements render (the recipe steps title each list item), on top of the safe links.
 *  `h4Sections` (off by default) groups each `####` with its text so its title can carry an action (▶ listen).
 *  `gfm` (off by default; the legal pages) adds GitHub's tables, strikethrough and bare links. Recipes and memories
 *  stay without it: the voice (`@sobremesa/shared` speech) parses plain CommonMark and must read what is shown. */
export function Markdown({
  children,
  className,
  components: own,
  h4Sections,
  gfm,
}: {
  children: string;
  className?: string;
  components?: Components;
  h4Sections?: H4Sections;
  gfm?: boolean;
}) {
  return (
    <div className={cn(prose, className)}>
      <ReactMarkdown
        skipHtml
        remarkPlugins={[...(gfm ? gfmPlugins : []), remarkDropHtml, ...(h4Sections ? [remarkSectionH4] : [])]}
        components={{ ...components, ...(h4Sections && h4Components(h4Sections)), ...own }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
