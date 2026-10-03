"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { pb } from "@/lib/pb";
import { t } from "@/lib/i18n";

export default function LoginPage() {
  const router = useRouter();
  const [register, setRegister] = useState(false);
  const [error, setError] = useState("");

  async function submit(form: FormData) {
    setError("");
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    try {
      if (register) {
        await pb().collection("users").create({ email, password, passwordConfirm: password, name: form.get("name") });
      }
      await pb().collection("users").authWithPassword(email, password);
      router.push("/mi-cocina");
    } catch (e) {
      setError(t("common.error", { message: (e as Error).message }));
    }
  }

  async function google() {
    try {
      await pb().collection("users").authWithOAuth2({ provider: "google" });
      router.push("/mi-cocina");
    } catch (e) {
      setError(t("common.error", { message: (e as Error).message }));
    }
  }

  return (
    <div className="narrow">
      <h1>{register ? t("auth.register") : t("auth.login")}</h1>
      <form action={submit}>
        {register && <label>{t("auth.name")}<input type="text" name="name" required autoComplete="name" /></label>}
        <label>{t("auth.email")}<input type="email" name="email" required autoComplete="email" /></label>
        <label>{t("auth.password")}<input type="password" name="password" required minLength={8} autoComplete={register ? "new-password" : "current-password"} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button>{register ? t("auth.register") : t("auth.login")}</button>
      </form>
      <p><button className="secondary" onClick={google}>{t("auth.google")}</button></p>
      <p><a href="#" onClick={(e) => { e.preventDefault(); setRegister(!register); }}>
        {register ? t("auth.switchToLogin") : t("auth.switchToRegister")}
      </a></p>
    </div>
  );
}
