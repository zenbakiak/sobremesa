"use client";

import { useEffect, useState } from "react";
import type { Term } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { label, t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

type Tax = { id: string; key: string; name: { es: string; en?: string }; terms: Term[] };

/** Admin editor for classifications and their values (API rules: role = admin). */
function TaxonomyAdmin() {
  const [taxs, setTaxs] = useState<Tax[]>([]);
  const [selected, setSelected] = useState("");

  async function load() {
    const c = pb();
    const [tx, terms] = await Promise.all([
      c.collection("taxonomies").getFullList<Tax>({ sort: "sort" }),
      c.collection("terms").getFullList<Term>({ sort: "sort" }),
    ]);
    setTaxs(tx.map((x) => ({ ...x, terms: terms.filter((term) => term.taxonomy === x.id) })));
    setSelected((s) => s || tx[0]?.id || "");
  }
  useEffect(() => { load(); }, []);

  const tax = taxs.find((x) => x.id === selected);

  async function addTerm(form: FormData) {
    await pb().collection("terms").create({
      taxonomy: selected, key: form.get("key"), parent: form.get("parent"), active: true, sort: tax?.terms.length ?? 0,
      name: { es: form.get("es"), en: form.get("en") || undefined },
    });
    load();
  }

  async function addTaxonomy(form: FormData) {
    const created = await pb().collection("taxonomies").create({
      key: form.get("key"), multiple: true, sort: taxs.length, name: { es: form.get("es"), en: form.get("en") || undefined },
    });
    await load();
    setSelected(created.id);
  }

  async function patch(term: Term, data: Partial<Term>) {
    await pb().collection("terms").update(term.id, data);
    load();
  }

  return (
    <>
      <h1>{t("tax.title")}</h1>
      <div className="chips">
        {taxs.map((x) => (
          <button key={x.id} className={x.id === selected ? "" : "secondary"} onClick={() => setSelected(x.id)}>{label(x.name)}</button>
        ))}
      </div>

      {tax && (
        <>
          {tax.terms.map((term) => (
            <div key={term.id} className="list-item">
              <code>{term.key}</code>
              <input type="text" defaultValue={term.name.es} aria-label={t("tax.nameEs")}
                onBlur={(e) => e.target.value !== term.name.es && patch(term, { name: { ...term.name, es: e.target.value } })} />
              <label className="check">
                <input type="checkbox" defaultChecked={term.active} onChange={(e) => patch(term, { active: e.target.checked })} /> {t("tax.active")}
              </label>
            </div>
          ))}
          <h2>{t("tax.newTerm")}</h2>
          <form action={addTerm} className="row">
            <label>{t("tax.key")}<input type="text" name="key" required pattern="[a-z0-9_]+" /></label>
            <label>{t("tax.nameEs")}<input type="text" name="es" required /></label>
            <label>{t("tax.nameEn")}<input type="text" name="en" /></label>
            <label>{t("tax.parent")}
              <select name="parent">
                <option value="">—</option>
                {tax.terms.map((term) => <option key={term.id} value={term.id}>{label(term.name)}</option>)}
              </select>
            </label>
            <button>{t("tax.add")}</button>
          </form>
        </>
      )}

      <h2>{t("tax.newTaxonomy")}</h2>
      <form action={addTaxonomy} className="row">
        <label>{t("tax.key")}<input type="text" name="key" required pattern="[a-z0-9_]+" /></label>
        <label>{t("tax.nameEs")}<input type="text" name="es" required /></label>
        <label>{t("tax.nameEn")}<input type="text" name="en" /></label>
        <button>{t("tax.add")}</button>
      </form>
    </>
  );
}

export default function Page() {
  return <RequireUser role="admin">{() => <TaxonomyAdmin />}</RequireUser>;
}
