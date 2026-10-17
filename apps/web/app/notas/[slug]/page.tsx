import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import Markdown from "react-markdown";
import { fileUrl } from "@/lib/pb";
import { label, t } from "@/lib/i18n";
import { getMedia, getNote, noteDescription, noteShareImage, noteUrl } from "@/lib/notes";
import { mediaTarget, noteTarget } from "@/lib/stats";
import { siteOpenGraph } from "@/lib/site-meta";
import LiveRefresh from "@/components/LiveRefresh";
import EmbedFrame from "@/components/EmbedFrame";
import MediaItem from "@/components/MediaItem";
import { Heart, StatsScope } from "@/components/Stats";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const n = await getNote((await params).slug);
  if (!n) return { title: t("notes.notFound"), robots: { index: false } };
  const description = noteDescription(n);
  const image = { url: noteShareImage(n), width: 1200, height: 630, alt: n.title };
  return {
    title: n.title,
    description,
    alternates: { canonical: noteUrl(n) },
    openGraph: {
      ...siteOpenGraph,
      type: "article",
      url: noteUrl(n),
      title: n.title,
      description,
      images: [image],
      publishedTime: n.published_at || undefined,
      modifiedTime: n.updated,
      authors: n.expand?.author?.name ? [n.expand.author.name] : undefined,
      tags: [...(n.expand?.terms?.map((x) => label(x.name)) ?? []), ...(n.tags ?? [])],
    },
    twitter: { card: "summary_large_image", title: n.title, description, images: [image] },
  };
}

export default async function NotePage({ params }: Props) {
  const note = await getNote((await params).slug);
  if (!note) notFound();
  const n = note;
  const media = await getMedia(n.id);
  const recipe = n.expand?.recipe;
  const target = noteTarget(n);

  return (
    <article className={`note-page ${n.kind}`}>
      <LiveRefresh subs={[{ collection: "notes", topic: n.id }, { collection: "media", filter: `note = "${n.id}"` }]} />
      <StatsScope targets={[target, ...media.map(mediaTarget)]} view={target}>
        <header>
          {n.kind && <span className="badge">{t(`note.${n.kind}`)}</span>}
          <h1>{n.title}</h1>
          {n.summary && <p className="lead">{n.summary}</p>}
          <p className="muted">
            {n.expand?.author && t("recipe.by", { name: n.expand.author.name || "—" })}
            {recipe && <> · {t("notes.about")} <Link href={`/recetas/${recipe.slug}`}>{recipe.title}</Link></>}
          </p>
          <div className="chips">
            {n.expand?.terms?.map((term) => <span key={term.id} className="chip">{label(term.name)}</span>)}
            {n.tags?.map((tag) => <span key={tag} className="chip">#{tag}</span>)}
          </div>
          <Heart target={target} />
        </header>
        {n.cover && <img className="cover" src={fileUrl(n, n.cover, "1200x800")} alt={n.title} />}
        {n.body && <div className="body"><Markdown>{n.body}</Markdown></div>}
        {(n.embeds ?? []).map((e) => <EmbedFrame key={e.src} embed={e} />)}
        {media.length > 0 && (
          <section>
            <h2>{t("notes.mediaTitle")}</h2>
            <div className="media-grid">
              {media.map((m) => (
                <MediaItem key={m.id} target={mediaTarget(m)} file={m.file} url={fileUrl(m, m.file)} thumb={fileUrl(m, m.file, "600x400")}
                  title={m.title} description={m.description} tags={m.tags} />
              ))}
            </div>
          </section>
        )}
      </StatsScope>
    </article>
  );
}
