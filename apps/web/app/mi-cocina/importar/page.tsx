"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Import, User } from "@sobremesa/shared";
import { pb } from "@/lib/pb";
import { useLive } from "@/lib/live";
import { t } from "@/lib/i18n";
import RequireUser from "@/components/RequireUser";

function Importer({ user }: { user: User }) {
  const [imports, setImports] = useState<Import[]>([]);
  const [error, setError] = useState("");

  const load = () => pb().collection("imports").getList<Import>(1, 20, { sort: "-created" }).then((r) => setImports(r.items));
  useEffect(() => { load(); }, []);
  useLive([{ collection: "imports" }], load, 0); // the worker moves each import pending → processing → done

  async function upload(form: FormData) {
    setError("");
    try {
      const imp = await pb().collection("imports").create<Import>({ user: user.id, file: form.get("file") });
      setImports([imp, ...imports]);
    } catch (e) {
      setError(t("common.error", { message: (e as Error).message }));
    }
  }

  return (
    <>
      <h1>{t("import.title")}</h1>
      <p className="muted">{t("import.help")}</p>
      <form action={upload} className="row">
        <input type="file" name="file" required accept=".pdf,.docx,.md,.txt" />
        <button>{t("import.upload")}</button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {imports.map((i) => (
        <div key={i.id} className="list-item">
          <span>{i.file} {i.used_llm && <span className="badge">{t("import.llm")}</span>}</span>
          <span>
            <span className="badge">{t(`import.status.${i.status}`)}</span>{" "}
            {i.recipe && <Link href={`/mi-cocina/editar/${i.recipe}`}>{t("import.open")}</Link>}
            {i.error && <span className="error"> {i.error}</span>}
          </span>
        </div>
      ))}
    </>
  );
}

export default function Page() {
  return <RequireUser>{(user) => <Importer user={user} />}</RequireUser>;
}
