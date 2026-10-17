"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import type { Media, Note, NoteKind, Recipe, RecipeStatus, User } from "@sobremesa/shared";
import { fileUrl, pb } from "@/lib/pb";
import { noteFromForm, splitList } from "@/lib/forms";
import { useLive } from "@/lib/live";
import { mediaTarget, mediaType, noteTarget } from "@/lib/stats";
import { taxonomies, withOptions, type TaxonomyWithTerms } from "@/lib/catalog";
import { label, t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";
import { DailyStatsTable } from "@/components/Stats";

const NOTE_KINDS: NoteKind[] = ["story", "poem", "memory"];
const NOTE_TAXONOMIES = (tx: TaxonomyWithTerms) => tx.key !== "ingredient_category";
const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp,image/gif,audio/*,video/mp4,video/webm,video/quicktime,application/pdf";

type RecipeOption = Pick<Recipe, "id" | "title" | "author" | "status">;

function NoteEditor({ id, user }: { id: string; user: User }) {
  const [note, setNote] = useState<Note | null>(null);
  const [media, setMedia] = useState<Media[]>([]);
  const [recipes, setRecipes] = useState<RecipeOption[]>([]);
  const [taxs, setTaxs] = useState<TaxonomyWithTerms[]>([]);
  const [msg, setMsg] = useState("");
  // Same rule as the recipe editor: never overwrite the form with remote changes; offer to reload.
  const [stale, setStale] = useState(false);
  const known = useRef("");
  const saving = useRef(false);

  const loadNote = () => pb().collection("notes").getOne<Note>(id).then((n) => {
    known.current = n.updated;
    setStale(false);
    setNote(n);
  });
  const loadMedia = () => pb().collection("media")
    .getFullList<Media>({ filter: pb().filter("note = {:id}", { id }), sort: "sort,created" }).then(setMedia);

  useEffect(() => {
    loadNote();
    loadMedia();
    taxonomies(pb()).then(setTaxs);
    // Own recipes and published ones (what the API lets a note link to).
    // ponytail: one list of every visible recipe; a search box when there are thousands.
    pb().collection("recipes").getFullList<RecipeOption>({ fields: "id,title,author,status", sort: "title" }).then(setRecipes);
  }, [id]);

  useLive([{ collection: "notes", topic: id }], (e) => {
    if (!saving.current && e.record.updated !== known.current) setStale(true);
  });
  useLive([{ collection: "media", filter: `note = "${id}"` }], loadMedia);

  if (!note) return <p className="muted">{t("common.loading")}</p>;
  const n = note;

  async function save(form: FormData, status?: RecipeStatus) {
    setMsg("");
    const cover = form.get("cover") as File | null;
    saving.current = true;
    try {
      const updated = await pb().collection("notes").update<Note>(id, {
        ...noteFromForm(form),
        ...(cover?.size ? { cover } : {}),
        ...(status && { status }),
      });
      known.current = updated.updated;
      setStale(false);
      setNote(updated);
      setMsg(t("editor.saved"));
    } catch (e) {
      const data = (e as { response?: { data?: Record<string, { message: string }> } }).response?.data;
      setMsg(t("common.error", { message: data?.embeds?.message ?? (e as Error).message }));
    } finally {
      saving.current = false;
    }
  }

  async function upload(form: HTMLFormElement) {
    const data = new FormData(form);
    const files = data.getAll("file").filter((f) => (f as File).size) as File[];
    setMsg("");
    try {
      for (const [i, file] of files.entries()) {
        await pb().collection("media").create({
          note: id, file, sort: media.length + i,
          title: data.get("title"), description: data.get("description"), tags: splitList(data.get("tags")),
        });
      }
      form.reset();
      loadMedia();
    } catch (e) {
      setMsg(t("common.error", { message: (e as Error).message }));
    }
  }

  async function saveMedia(m: Media, form: FormData) {
    await pb().collection("media").update(m.id, {
      title: form.get("title"), description: form.get("description"), tags: splitList(form.get("tags")),
    });
    loadMedia();
  }

  async function deleteMedia(m: Media) {
    await pb().collection("media").delete(m.id);
    setMedia(media.filter((x) => x.id !== m.id));
  }

  // Link options: the current recipe always stays selectable, even if it's someone else's draft (editors).
  const options = recipes.filter((r) => r.author === user.id || r.status === "published" || r.id === n.recipe);

  return (
    <>
      <p><Link href="/mi-cocina">← {t("kitchen.title")}</Link></p>
      {stale && (
        <p className="note stale-banner" role="status">
          {t("noteEditor.stale")} <button type="button" className="secondary" onClick={loadNote}>{t("editor.reload")}</button>
        </p>
      )}
      <form key={n.updated} action={(f) => save(f)}>
        <p>
          <span className="badge">{t(`status.${n.status}`)}</span>{" "}
          {n.status === "published" && <Link href={`/notas/${n.slug}`}>{t("editor.view")}</Link>}
        </p>
        {n.review_note && <p className="note">{t("editor.reviewNote", { note: n.review_note })}</p>}
        <div className="row">
          <label>{t("editor.title")}<input type="text" name="title" defaultValue={n.title} required /></label>
          <label>{t("notes.kind")}
            <select name="kind" defaultValue={n.kind}>
              <option value="">—</option>
              {NOTE_KINDS.map((k) => <option key={k} value={k}>{t(`note.${k}`)}</option>)}
            </select>
          </label>
        </div>
        <label>{t("editor.summary")}<input type="text" name="summary" defaultValue={n.summary} /></label>
        <label>{t("noteEditor.recipe")}
          <select name="recipe" defaultValue={n.recipe}>
            <option value="">{t("noteEditor.noRecipe")}</option>
            {options.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
          </select>
        </label>
        <label>{t("notes.body")}<textarea name="body" rows={12} defaultValue={n.body} /></label>
        <label>{t("noteEditor.embeds")}
          <textarea name="embeds" rows={4} defaultValue={(n.embeds ?? []).map((e) => e.url).join("\n")} placeholder="https://www.youtube.com/watch?v=…" />
        </label>
        {withOptions(taxs).filter(NOTE_TAXONOMIES).map((tx) => (
          <fieldset key={tx.id}>
            <legend>{label(tx.name)}</legend>
            <div className="chips">
              {tx.terms.map((term) => (
                <label key={term.id} className="chip">
                  <input type={tx.multiple ? "checkbox" : "radio"} name="terms" value={term.id} defaultChecked={n.terms.includes(term.id)} /> {label(term.name)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label>{t("editor.tags")}<input type="text" name="tags" defaultValue={(n.tags ?? []).join(", ")} /></label>
        <label>{t("editor.cover")}
          {n.cover && <img src={fileUrl(n, n.cover, "600x400")} alt="" style={{ maxWidth: 240 }} />}
          <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" />
        </label>
        <div className="row">
          <button>{t("editor.save")}</button>
          {n.status === "draft" && <button className="secondary" formAction={(f) => save(f, "in_review")}>{t("editor.submit")}</button>}
          {n.status === "in_review" && <button className="secondary" formAction={(f) => save(f, "draft")}>{t("editor.withdraw")}</button>}
          {n.status === "published" && <button className="secondary" formAction={(f) => save(f, "archived")}>{t("noteEditor.archive")}</button>}
          {n.status === "archived" && <button className="secondary" formAction={(f) => save(f, "draft")}>{t("editor.withdraw")}</button>}
        </div>
        {msg && <p role="status">{msg}</p>}
      </form>

      <h2>{t("notes.mediaTitle")}</h2>
      {media.map((m) => (
        <form key={`${m.id}-${m.updated}`} className="list-item media-edit" action={(f) => saveMedia(m, f)}>
          {mediaType(m.file) === "image"
            ? <img src={fileUrl(m, m.file, "600x400")} alt="" />
            : <a href={fileUrl(m, m.file)} target="_blank" rel="noopener">{m.file}</a>}
          <div>
            <input type="text" name="title" defaultValue={m.title} placeholder={t("media.title")} aria-label={t("media.title")} />
            <input type="text" name="description" defaultValue={m.description} placeholder={t("media.description")} aria-label={t("media.description")} />
            <input type="text" name="tags" defaultValue={(m.tags ?? []).join(", ")} placeholder={t("editor.tags")} aria-label={t("editor.tags")} />
          </div>
          <span>
            <button>{t("editor.save")}</button>{" "}
            <button type="button" className="secondary" onClick={() => deleteMedia(m)}>{t("notes.delete")}</button>
          </span>
        </form>
      ))}
      <form onSubmit={(e) => { e.preventDefault(); upload(e.currentTarget); }}>
        <label>{t("media.files")}<input type="file" name="file" multiple accept={MEDIA_ACCEPT} required /></label>
        <div className="row">
          <label>{t("media.title")}<input type="text" name="title" /></label>
          <label>{t("media.description")}<input type="text" name="description" /></label>
          <label>{t("editor.tags")}<input type="text" name="tags" /></label>
        </div>
        <button>{t("media.upload")}</button>
      </form>

      <DailyStatsTable targets={[
        { target: noteTarget(n), label: n.title },
        ...media.map((m) => ({ target: mediaTarget(m), label: m.title || m.file })),
      ]} />
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RequireUser>{(user) => <NoteEditor id={id} user={user} />}</RequireUser>;
}
