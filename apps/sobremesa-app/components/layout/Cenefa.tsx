// Talavera strip under the header (Figma 247:92284). public/cenefa.webp comes from scripts/cenefa.ts.
// `relative z-10` keeps its shadow above the next section (hero photos, recipe panel); the shadow takes no clicks.
export function Cenefa() {
  return (
    <div
      aria-hidden
      className="relative z-10 h-10.25 bg-[url(/cenefa.webp)] bg-size-[auto_100%] bg-center bg-repeat-x shadow-cenefa print:hidden"
    />
  );
}
