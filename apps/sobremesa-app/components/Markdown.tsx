import ReactMarkdown, { type Components } from "react-markdown";
import { cn } from "@/lib/utils";

// Long text written by people (a recipe's story and steps, later memories) in Markdown. Raw HTML never renders:
// remarkDropHtml removes each tag and what it encloses (skipHtml alone keeps the text between `<script>` and
// `</script>`), and a link whose URL react-markdown cleaned (javascript:, data:…) shows as plain text.
// Sizes favor reading at arm's length in a kitchen: 18 px body, 20 px on wider screens, generous line height.
const prose = cn(
  "flex flex-col gap-4 text-lg leading-8 md:text-xl md:leading-9",
  "[&_h1,&_h2,&_h3,&_h4]:font-titulo [&_h1,&_h2,&_h3,&_h4]:font-bold [&_h1,&_h2,&_h3,&_h4]:text-cafe [&_h1,&_h2,&_h3,&_h4]:italic",
  "[&_h1,&_h2]:text-2xl [&_h3,&_h4]:text-xl",
  "[&_ol]:flex [&_ol]:list-decimal [&_ol]:flex-col [&_ol]:gap-4 [&_ol]:pl-7 [&_ol_li]:marker:font-semibold",
  "[&_li]:pl-1 [&_ul]:flex [&_ul]:list-disc [&_ul]:flex-col [&_ul]:gap-2 [&_ul]:pl-7",
  "[&_a]:text-secondary [&_a]:underline [&_a]:underline-offset-4",
  "[&_blockquote]:border-l-4 [&_blockquote]:border-cafe [&_blockquote]:pl-4 [&_blockquote]:text-cafe [&_blockquote]:italic",
);

type MdNode = { type: string; value?: string; children?: MdNode[] };

const VOID = /^(area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i;

/** Nodes whose children are inline text: only there is an HTML tag split into opening and closing nodes. */
const PHRASING = new Set([
  "paragraph",
  "heading",
  "emphasis",
  "strong",
  "delete",
  "link",
  "linkReference",
  "tableCell",
]);

/** Removes raw HTML from the Markdown tree. Every `html` node goes. Block HTML (`<script>…</script>` on its own
 *  lines) is already one node, so at block level nothing else is removed: an unclosed `<div>` never hides the
 *  paragraphs after it. Inline, tags are separate nodes, so everything from an opening tag to its closing tag
 *  goes too (an unclosed tag drops the rest of its paragraph, never more). */
function dropHtml(node: MdNode) {
  if (!node.children) return;
  const inline = PHRASING.has(node.type);
  const kept: MdNode[] = [];
  let open = "";
  for (const child of node.children) {
    if (child.type === "html") {
      if (!inline) continue;
      const html = child.value?.trim() ?? "";
      const tag = /^<(\/?)([a-z][\w-]*)/i.exec(html);
      if (open) {
        if (tag?.[1] && tag[2].toLowerCase() === open) open = "";
      } else if (
        tag &&
        !tag[1] &&
        !VOID.test(tag[2]) &&
        !html.endsWith("/>") &&
        !html.includes(`</${tag[2]}`)
      ) {
        open = tag[2].toLowerCase();
      }
      continue;
    }
    if (open) continue;
    dropHtml(child);
    kept.push(child);
  }
  node.children = kept;
}

const remarkDropHtml = () => (tree: MdNode) => dropHtml(tree);

const components: Components = {
  a: ({ href, title, children }) =>
    href ? (
      <a href={href} title={title}>
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
};

/** `components` replaces how some elements render (the recipe steps title each list item), on top of the safe links. */
export function Markdown({
  children,
  className,
  components: own,
}: {
  children: string;
  className?: string;
  components?: Components;
}) {
  return (
    <div className={cn(prose, className)}>
      <ReactMarkdown skipHtml remarkPlugins={[remarkDropHtml]} components={{ ...components, ...own }}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
