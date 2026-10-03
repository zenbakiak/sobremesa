"use client";

import { use, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  matchIngredient, parseIngredientLine, NUTRIENTS,
  type Ingredient, type IngredientLine, type Note, type NoteKind, type Recipe, type RecipeStatus, type User,
} from "@sobremesa/shared";
import { fileUrl, pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { taxonomies, type TaxonomyWithTerms } from "@/lib/catalog";
import { label, t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";
import { NutritionStatus, nutrientUnit } from "@/components/NutritionTable";

const NOTE_KINDS: NoteKind[] = ["story", "poem", "memory", "photo", "audio", "video"];
// Shown in the editor; "ingredient_category" classifies ingredients, not recipes.
const RECIPE_TAXONOMIES = (tx: TaxonomyWithTerms) => tx.key !== "ingredient_category";

/** Textarea lines -> ingredient_lines. A line ending in ":" starts a group ("Para la salsa:"). */
function toLines(text: string, catalog: Ingredient[]): IngredientLine[] {
  let group = "";
  const out: IngredientLine[] = [];
  for (const raw of text.split("\n").map((l) => l.trim()).filter(Boolean)) {
    if (raw.endsWith(":")) { group = raw.slice(0, -1); continue; }
    const { name, ...line } = parseIngredientLine(raw);
    const match = matchIngredient(name, catalog);
    out.push({ ...line, ...(group && { group }), ...(match && { ingredient: match.id }) });
  }
  return out;
}

function fromLines(lines: IngredientLine[] | null): string {
  let group = "";
  return (lines ?? []).map((l) => {
    const head = (l.group ?? "") !== group ? `${(group = l.group ?? "") && `${group}:\n`}` : "";
    return head + l.text;
  }).join("\n");
}

/** Per-serving values typed in the nutrition table, or null when they match the stored estimate. */
function editedNutrition(form: FormData, r: Recipe) {
  const current = r.nutrition?.per_serving ?? {};
  const typed = Object.fromEntries(NUTRIENTS.map((n) => {
    const raw = String(form.get(`n_${n}`) ?? "").trim().replace(",", ".");
    return [n, raw === "" ? null : Number(raw)];
  }));
  const same = NUTRIENTS.every((n) => (typed[n] ?? null) === (current[n] ?? null));
  return same ? null : Object.fromEntries(Object.entries(typed).filter(([, v]) => v !== null && !Number.isNaN(v)));
}

function Editor({ id, user }: { id: string; user: User }) {
  const [recipe, setRecipe] = useState<Recipe | null>(null);
  const [taxs, setTaxs] = useState<TaxonomyWithTerms[]>([]);
  const [catalog, setCatalog] = useState<Ingredient[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [msg, setMsg] = useState("");
  // Realtime: someone else (another tab, an editor) changed the recipe. We never overwrite the form
  // under the user's hands; we offer to reload instead.
  const [stale, setStale] = useState(false);
  const known = useRef(""); // `updated` of the version this form shows
  const saving = useRef(false);

  const loadRecipe = () => pb().collection("recipes").getOne<Recipe>(id).then((r) => {
    known.current = r.updated;
    setStale(false);
    setRecipe(r);
  });
  const loadNotes = () => pb().collection("notes")
    .getFullList<Note>({ filter: pb().filter("recipe = {:id}", { id }), sort: "sort,created" }).then(setNotes);

  useEffect(() => {
    loadRecipe();
    loadNotes();
    taxonomies(pb()).then(setTaxs);
    pb().collection("ingredients").getFullList<Ingredient>().then(setCatalog);
  }, [id]);

  useLive([{ collection: "recipes", topic: id }], (e) => {
    if (!saving.current && e.record.updated !== known.current) setStale(true);
  });
  useLive([{ collection: "notes", filter: `recipe = "${id}"` }], loadNotes);

  if (!recipe) return <p className="muted">{t("common.loading")}</p>;

  async function save(form: FormData, status?: RecipeStatus, recalc = false) {
    const edited = recalc ? null : editedNutrition(form, recipe!);
    setMsg("");
    const cover = form.get("cover") as File | null;
    saving.current = true;
    try {
      const updated = await pb().collection("recipes").update<Recipe>(id, {
        title: form.get("title"),
        summary: form.get("summary"),
        story: form.get("story"),
        instructions: form.get("instructions"),
        ingredient_lines: toLines(String(form.get("ingredients")), catalog),
        prep_minutes: Number(form.get("prep_minutes") || 0),
        cook_minutes: Number(form.get("cook_minutes") || 0),
        servings: Number(form.get("servings") || 0),
        difficulty: form.get("difficulty"),
        terms: form.getAll("terms"),
        tags: String(form.get("tags")).split(",").map((s) => s.trim()).filter(Boolean),
        source: form.get("source"),
        ...(cover?.size ? { cover } : {}),
        ...(status && { status }),
        // Typing in the nutrition table freezes it; "Recalcular" hands it back to the server.
        ...(edited && { nutrition: { ...recipe!.nutrition, per_serving: edited }, nutrition_manual: true }),
        ...(recalc && { nutrition_manual: false }),
      });
      known.current = updated.updated;
      setStale(false);
      setRecipe(updated);
      setMsg(t("editor.saved"));
    } catch (e) {
      setMsg(t("common.error", { message: (e as Error).message }));
    } finally {
      saving.current = false;
    }
  }

  async function addNote(form: FormData) {
    const media = form.getAll("media").filter((f) => (f as File).size);
    const note = await pb().collection("notes").create<Note>({
      recipe: id, author: user.id, kind: form.get("kind"), title: form.get("title"), body: form.get("body"),
      video_url: form.get("video_url"), media, sort: notes.length,
    });
    setNotes([...notes, note]);
  }

  async function deleteNote(noteId: string) {
    await pb().collection("notes").delete(noteId);
    setNotes(notes.filter((n) => n.id !== noteId));
  }

  const r = recipe;
  return (
    <>
      {stale && (
        <p className="note stale-banner" role="status">
          {t("editor.stale")} <button type="button" className="secondary" onClick={loadRecipe}>{t("editor.reload")}</button>
        </p>
      )}
      {/* key: a new version (own save or reload) remounts the form so its default values refresh */}
      <form key={r.updated} action={(f) => save(f)}>
        <p>
          <span className="badge">{t(`status.${r.status}`)}</span>{" "}
          {r.status === "published" && <Link href={`/recetas/${r.slug}`}>{t("editor.view")}</Link>}
        </p>
        {r.review_note && <p className="note">{t("editor.reviewNote", { note: r.review_note })}</p>}
        <label>{t("editor.title")}<input type="text" name="title" defaultValue={r.title} required /></label>
        <label>{t("editor.summary")}<input type="text" name="summary" defaultValue={r.summary} /></label>
        <div className="row">
          <label>{t("editor.prep")}<input type="number" name="prep_minutes" min={0} defaultValue={r.prep_minutes || ""} /></label>
          <label>{t("editor.cook")}<input type="number" name="cook_minutes" min={0} defaultValue={r.cook_minutes || ""} /></label>
          <label>{t("editor.servings")}<input type="number" name="servings" min={0} defaultValue={r.servings || ""} /></label>
          <label>{t("editor.difficulty")}
            <select name="difficulty" defaultValue={r.difficulty}>
              <option value="">—</option>
              {(["easy", "intermediate", "advanced"] as const).map((d) => <option key={d} value={d}>{t(`difficulty.${d}`)}</option>)}
            </select>
          </label>
        </div>
        <label>{t("editor.ingredients")}<textarea name="ingredients" rows={10} defaultValue={fromLines(r.ingredient_lines)} /></label>
        <label>{t("editor.instructions")}<textarea name="instructions" rows={10} defaultValue={r.instructions} /></label>
        <label>{t("editor.story")}<textarea name="story" defaultValue={r.story} /></label>
        {taxs.filter(RECIPE_TAXONOMIES).map((tx) => (
          <fieldset key={tx.id}>
            <legend>{label(tx.name)}</legend>
            <div className="chips">
              {tx.terms.map((term) => (
                <label key={term.id} className="chip">
                  <input type={tx.multiple ? "checkbox" : "radio"} name="terms" value={term.id} defaultChecked={r.terms.includes(term.id)} /> {label(term.name)}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <label>{t("editor.tags")}<input type="text" name="tags" defaultValue={(r.tags ?? []).join(", ")} /></label>
        <label>{t("editor.source")}<input type="text" name="source" defaultValue={r.source} /></label>
        <label>{t("editor.cover")}
          {r.cover && <img src={fileUrl(r, r.cover, "600x400")} alt="" style={{ maxWidth: 240 }} />}
          <input type="file" name="cover" accept="image/jpeg,image/png,image/webp" />
        </label>
        <fieldset className="nutrition">
          <legend>{t("nutrition.title")} · {t("nutrition.perServing")}</legend>
          <p className="muted">{t("nutrition.editHelp")}</p>
          <div className="ing-grid">
            {NUTRIENTS.map((n) => (
              <label key={n}>{t(`nutrient.${n}`)} ({nutrientUnit(n)})
                <input type="number" step="any" min={0} name={`n_${n}`} defaultValue={r.nutrition?.per_serving?.[n] ?? ""} />
              </label>
            ))}
          </div>
          {r.nutrition && <NutritionStatus facts={r.nutrition} manual={r.nutrition_manual} />}
          {r.nutrition_manual && (
            <button type="button" className="secondary" onClick={(e) => save(new FormData(e.currentTarget.form!), undefined, true)}>
              {t("nutrition.recalc")}
            </button>
          )}
        </fieldset>
        <div className="row">
          <button>{t("editor.save")}</button>
          {r.status === "draft" && <button className="secondary" formAction={(f) => save(f, "in_review")}>{t("editor.submit")}</button>}
          {r.status === "in_review" && <button className="secondary" formAction={(f) => save(f, "draft")}>{t("editor.withdraw")}</button>}
        </div>
        {msg && <p role="status">{msg}</p>}
      </form>

      <h2>{t("recipe.notes")}</h2>
      {notes.map((n) => (
        <div key={n.id} className="list-item">
          <span><span className="badge">{t(`note.${n.kind}`)}</span> {n.title || n.body.slice(0, 60)}</span>
          <button className="secondary" onClick={() => deleteNote(n.id)}>{t("notes.delete")}</button>
        </div>
      ))}
      <form action={addNote}>
        <div className="row">
          <label>{t("notes.kind")}
            <select name="kind">{NOTE_KINDS.map((k) => <option key={k} value={k}>{t(`note.${k}`)}</option>)}</select>
          </label>
          <label>{t("notes.title")}<input type="text" name="title" /></label>
        </div>
        <label>{t("notes.body")}<textarea name="body" /></label>
        <label>{t("notes.media")}<input type="file" name="media" multiple accept="image/*,audio/*" /></label>
        <label>{t("notes.video")}<input type="url" name="video_url" /></label>
        <button>{t("notes.add")}</button>
      </form>
    </>
  );
}

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <RequireUser>{(user) => <Editor id={id} user={user} />}</RequireUser>;
}
