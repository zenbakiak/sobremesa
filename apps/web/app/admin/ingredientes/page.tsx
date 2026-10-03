"use client";

import { useEffect, useState } from "react";
import { fold, NUTRIENTS, type Ingredient, type Term } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { label, t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";
import { nutrientUnit } from "@/components/NutritionTable";

/** "taza=125, cda=8" <-> { taza: 125, cda: 8 } */
const unitsToText = (u: Ingredient["units"]) => Object.entries(u ?? {}).map(([k, v]) => `${k}=${v}`).join(", ");
function textToUnits(s: string) {
  const out: Record<string, number> = {};
  for (const part of s.split(",")) {
    const [k, v] = part.split("=").map((x) => x.trim());
    if (k && v && !Number.isNaN(Number(v))) out[fold(k)] = Number(v);
  }
  return out;
}

function Row({ ing, categories }: { ing: Ingredient; categories: Term[] }) {
  const [msg, setMsg] = useState("");
  const complete = ing.nutrients && Object.keys(ing.nutrients).length > 0;

  async function save(form: FormData) {
    setMsg("");
    try {
      await pb().collection("ingredients").update(ing.id, {
        name: { ...ing.name, es: form.get("es") },
        aliases: String(form.get("aliases")).split(",").map((a) => a.trim()).filter(Boolean),
        category: form.get("category"),
        nutrients: Object.fromEntries(NUTRIENTS.map((n) => {
          const v = String(form.get(n) ?? "").trim();
          return [n, v === "" ? null : Number(v)];
        })),
        units: textToUnits(String(form.get("units"))),
        nutrition_source: form.get("source"),
      });
      setMsg(t("ing.saved"));
    } catch (e) {
      setMsg(t("common.error", { message: (e as Error).message }));
    }
  }

  return (
    <details className="ing">
      <summary>
        <span>{label(ing.name)} <code className="muted">{ing.key}</code></span>
        <span className="muted">{complete ? `${ing.nutrients?.kcal ?? "—"} kcal / 100 g` : t("ing.noData")}</span>
      </summary>
      <form action={save}>
        <div className="row">
          <label>{t("tax.nameEs")}<input type="text" name="es" defaultValue={ing.name.es} required /></label>
          <label>{t("ing.category")}
            <select name="category" defaultValue={ing.category}>
              <option value="">—</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{label(c.name)}</option>)}
            </select>
          </label>
        </div>
        <label>{t("ing.aliases")}<input type="text" name="aliases" defaultValue={(ing.aliases ?? []).join(", ")} /></label>
        <fieldset>
          <legend>{t("ing.per100")}</legend>
          <div className="ing-grid">
            {NUTRIENTS.map((n) => (
              <label key={n}>{t(`nutrient.${n}`)} ({nutrientUnit(n)})
                <input type="number" step="any" min={0} name={n} defaultValue={ing.nutrients?.[n] ?? ""} />
              </label>
            ))}
          </div>
        </fieldset>
        <label>{t("ing.units")}<input type="text" name="units" defaultValue={unitsToText(ing.units)} /></label>
        <label>{t("ing.source")}<input type="text" name="source" defaultValue={ing.nutrition_source} /></label>
        <button>{t("editor.save")}</button> {msg && <span role="status">{msg}</span>}
      </form>
    </details>
  );
}

function Catalog() {
  const [items, setItems] = useState<Ingredient[]>([]);
  const [categories, setCategories] = useState<Term[]>([]);
  const [q, setQ] = useState("");

  const load = () => pb().collection("ingredients").getFullList<Ingredient>({ sort: "key" }).then(setItems);
  useEffect(() => {
    load();
    pb().collection("terms").getFullList<Term>({ filter: 'taxonomy.key = "ingredient_category"', sort: "sort" }).then(setCategories);
  }, []);
  useLive([{ collection: "ingredients" }], load);

  async function create(form: FormData) {
    await pb().collection("ingredients").create({ key: form.get("key"), name: { es: form.get("es") } });
    load();
  }

  const shown = items.filter((i) => !q || fold([i.key, i.name.es, ...(i.aliases ?? [])].join(" ")).includes(fold(q)));
  return (
    <>
      <h1>{t("ing.title")}</h1>
      <p className="muted">{t("ing.help")}</p>
      <input type="search" placeholder={t("ing.search")} aria-label={t("ing.search")} value={q} onChange={(e) => setQ(e.target.value)} />
      {/* key by id only: a live reload after saving must not close the row or drop its message */}
      {shown.map((i) => <Row key={i.id} ing={i} categories={categories} />)}
      <h2>{t("ing.new")}</h2>
      <form action={create} className="row">
        <label>{t("tax.key")}<input type="text" name="key" required pattern="[a-z0-9_]+" /></label>
        <label>{t("tax.nameEs")}<input type="text" name="es" required /></label>
        <button>{t("tax.add")}</button>
      </form>
    </>
  );
}

export default function Page() {
  return <RequireUser role="editor">{() => <Catalog />}</RequireUser>;
}
