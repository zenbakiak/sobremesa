import ReactMarkdown, { type Components } from "react-markdown";
import { type MdNode, remarkDropHtml } from "@/components/Markdown";

// The Markdown of a hero slide (PRD-14, HomeSlide0–2.png), written by admins. Same defenses as components/Markdown.tsx
// (no raw HTML, unsafe links as plain text), its own look: centered white text over the photo.
//   ### or ######  → eyebrow in spaced capitals ("BIENVENIDO A")
//   # Texto        → the logo's script at its hero size
//   ![alt](url)    → a centered image (the white logo)
//   > cita         → a large quote with wide letter spacing
//   — Firma        → right after a quote, a paragraph that starts with a dash: the signature between two rules

const DASH = /^\s*[—–-]\s*/;

/** Marks the signature: the paragraph after a top-level quote that starts with a dash (the dash removed), or a
 *  one-item list there (`- Emilia Pardo` is Markdown for a list). */
const remarkSignature = () => (tree: MdNode) => {
  const children = tree.children ?? [];
  tree.children = children.map((node, i) => {
    if (children[i - 1]?.type !== "blockquote") return node;
    let paragraph: MdNode | undefined;
    if (node.type === "paragraph" && DASH.test(node.children?.[0]?.value ?? "")) {
      const [first, ...rest] = node.children ?? [];
      paragraph = { ...node, children: [{ ...first, value: first.value?.replace(DASH, "") }, ...rest] };
    } else if (node.type === "list" && node.children?.length === 1) {
      paragraph = node.children[0].children?.find((c) => c.type === "paragraph");
    }
    if (!paragraph) return node;
    return { ...paragraph, data: { ...paragraph.data, hProperties: { dataFirma: "true" } } };
  });
};

const eyebrow = ({ children }: { children?: React.ReactNode }) => (
  <p className="text-xl tracking-widest uppercase md:text-2xl">{children}</p>
);

const components: Components = {
  // The page's h1 is the hero's own (Hero.tsx): what an admin writes never adds headings to it.
  h1: ({ children }) => <p className="font-logo text-8xl leading-none md:text-logo-hero">{children}</p>,
  h2: eyebrow,
  h3: eyebrow,
  h4: eyebrow,
  h5: eyebrow,
  h6: eyebrow,
  img: ({ src, alt }) =>
    typeof src === "string" && src ? (
      // eslint-disable-next-line @next/next/no-img-element -- any URL an admin writes, not optimizable
      <img src={src} alt={alt ?? ""} className="mx-auto h-auto w-64 max-w-full md:w-108" />
    ) : null,
  blockquote: ({ children }) => (
    <blockquote className="max-w-3xl font-titulo text-2xl leading-snug tracking-cita md:text-4xl md:leading-tight">
      {children}
    </blockquote>
  ),
  p: ({ node, children }) =>
    node?.properties.dataFirma ? (
      <p data-firma className="flex w-full items-center justify-center gap-6 md:gap-16">
        <span aria-hidden className="h-px w-12 bg-current md:w-52" />
        <span className="font-titulo text-xl font-bold md:text-2xl">{children}</span>
        <span aria-hidden className="h-px w-12 bg-current md:w-52" />
      </p>
    ) : (
      <p>{children}</p>
    ),
  a: ({ href, title, children }) =>
    href ? (
      <a href={href} title={title} className="underline underline-offset-4">
        {children}
      </a>
    ) : (
      <>{children}</>
    ),
};

export function SlideContent({ children }: { children: string }) {
  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-6 text-center text-white text-shadow-lg md:gap-8">
      <ReactMarkdown skipHtml remarkPlugins={[remarkDropHtml, remarkSignature]} components={components}>
        {children}
      </ReactMarkdown>
    </div>
  );
}
