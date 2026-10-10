import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Markdown from "react-markdown";
import { fileUrl } from "@/lib/pb";
import { label, t } from "@/lib/i18n";
import { jsonLdScript, recipeDescription, recipeJsonLd } from "@/lib/seo";
import { getNotes, getRecipe, recipeUrl, shareImage } from "@/lib/recipes";
import { siteOpenGraph } from "@/lib/site-meta";
import LiveRefresh from "@/components/LiveRefresh";
import NutritionTable from "@/components/NutritionTable";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRecipe((await params).slug);
  if (!r) return { title: t("recipe.notFound"), robots: { index: false } };
  const description = recipeDescription(r);
  const image = { url: shareImage(r), width: 1200, height: 630, alt: r.title };
  const tags = [...(r.expand?.terms?.map((x) => label(x.name)) ?? []), ...(r.tags ?? [])];
  return {
    title: r.title,
    description,
    alternates: { canonical: recipeUrl(r) },
    openGraph: {
      ...siteOpenGraph,
      type: "article",
      url: recipeUrl(r),
      title: r.title,
      description,
      images: [image],
      publishedTime: r.published_at || undefined,
      modifiedTime: r.updated,
      authors: r.expand?.author?.name ? [r.expand.author.name] : undefined,
      tags,
    },
    twitter: { card: "summary_large_image", title: r.title, description, images: [image] },
  };
}

export default async function RecipePage({ params }: Props) {
  const recipe = await getRecipe((await params).slug);
  if (!recipe) notFound();
  const r = recipe;
  const notes = await getNotes(r.id);
  const jsonLd = recipeJsonLd(r, {
    url: recipeUrl(r),
    image: shareImage(r),
    terms: r.expand?.terms,
    taxonomyOf: (x) => (x as { expand?: { taxonomy?: { key: string } } }).expand?.taxonomy?.key ?? "",
  });
  const lines = r.ingredient_lines ?? [];
  const groups = [...new Set(lines.map((l) => l.group ?? ""))];

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(jsonLd) }} />
      <LiveRefresh subs={[{ collection: "recipes", topic: r.id }, { collection: "notes", filter: `recipe = "${r.id}"` }]} />
      <div className="recipe-head">
        <div>
          <h1>{r.title}</h1>
          {r.summary && <p>{r.summary}</p>}
          <div className="recipe-meta">
            {r.prep_minutes > 0 && <span>{t("recipe.prep", { n: r.prep_minutes })}</span>}
            {r.cook_minutes > 0 && <span>{t("recipe.cook", { n: r.cook_minutes })}</span>}
            {r.servings > 0 && <span>{t("recipe.servings", { n: r.servings })}</span>}
            {r.difficulty && <span>{t(`difficulty.${r.difficulty}`)}</span>}
          </div>
          <div className="chips">
            {r.expand?.terms?.map((term) => <span key={term.id} className="chip">{label(term.name)}</span>)}
            {r.tags?.map((tag) => <span key={tag} className="chip">#{tag}</span>)}
          </div>
          {r.expand?.author && <p className="muted">{t("recipe.by", { name: r.expand.author.name || "—" })}</p>}
          {r.source && <p className="muted">{t("recipe.source", { source: r.source })}</p>}
        </div>
        {r.cover && <img src={fileUrl(r, r.cover, "1200x800")} alt={r.title} />}
      </div>

      {r.story && (
        <section>
          <h2>{t("recipe.story")}</h2>
          <Markdown>{r.story}</Markdown>
        </section>
      )}

      <div className="recipe-body">
        <section>
          <h2>{t("recipe.ingredients")}</h2>
          {groups.map((g) => (
            <div key={g}>
              {g && <h3>{g}</h3>}
              <ul className="ingredients">
                {lines.filter((l) => (l.group ?? "") === g).map((l, i) => <li key={i}>{l.text}</li>)}
              </ul>
            </div>
          ))}
        </section>
        <section>
          <h2>{t("recipe.instructions")}</h2>
          <Markdown>{r.instructions}</Markdown>
        </section>
      </div>

      <NutritionTable facts={r.nutrition} manual={r.nutrition_manual} />

      {r.gallery?.length > 0 && (
        <div className="grid">{r.gallery.map((f) => <img key={f} src={fileUrl(r, f, "600x400")} alt="" loading="lazy" />)}</div>
      )}

      {notes.length > 0 && (
        <section>
          <h2>{t("recipe.notes")}</h2>
          {notes.map((n) => (
            <div key={n.id} className={`note ${n.kind}`}>
              <span className="badge">{t(`note.${n.kind}`)}</span>
              {n.title && <h3>{n.title}</h3>}
              {n.body && <div className="body"><Markdown>{n.body}</Markdown></div>}
              {n.media.map((m) =>
                /\.(mp3|m4a|ogg|webm|wav)$/i.test(m)
                  ? <audio key={m} controls src={fileUrl(n, m)} />
                  : <img key={m} src={fileUrl(n, m, "600x400")} alt="" loading="lazy" />,
              )}
              {n.video_url && <p><Link href={n.video_url} target="_blank" rel="noopener">{n.video_url}</Link></p>}
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
