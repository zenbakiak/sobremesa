"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { FieldSeparator } from "@/components/ui/field";
import { t } from "@/lib/i18n";
import { authMethodsQuery } from "../queries";
import { signInWithOAuth, type OAuthOutcome } from "../oauth";
import { FormMessage } from "./FormMessage";
import { GoogleLogo } from "./GoogleLogo";

const errors: Record<Exclude<OAuthOutcome, "ok" | "aborted">, string> = {
  closed: "auth.oauthClosed",
  blocked: "auth.oauthBlocked",
  failed: "auth.oauthFailed",
};

/** "Continuar con …" for each OAuth2 provider enabled in PocketBase, above the email form and split from it by an
 *  "o"; nothing when there are none. On success the session change sends the person on (`useReturnAfterSignIn`). */
export function OAuthButtons() {
  const { data: providers = [] } = useQuery(authMethodsQuery);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string>();
  const attempt = useRef<AbortController>(undefined);
  // Leaving the page mid-attempt closes the popup and its realtime connection.
  useEffect(() => () => attempt.current?.abort(), []);
  if (!providers.length) return null;

  // No await before signInWithOAuth: it opens the popup, and only a direct click may open one.
  const signIn = (provider: string) => {
    setError(undefined);
    setPending(true);
    attempt.current = new AbortController();
    signInWithOAuth(provider, attempt.current.signal).then((outcome) => {
      if (outcome === "aborted") return;
      setPending(false);
      if (outcome !== "ok") setError(t(errors[outcome]));
    });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        {providers.map((p) => (
          <Button
            key={p.name}
            type="button"
            variant="outline"
            size="lg"
            disabled={pending}
            onClick={() => signIn(p.name)}
            className={p.name === "google" ? "border-input bg-papel text-base text-foreground" : "text-base"}
          >
            {p.name === "google" && <GoogleLogo className="size-5" />}
            {t("auth.oauth", { provider: p.displayName })}
          </Button>
        ))}
        <FormMessage error={error} />
      </div>
      <FieldSeparator>{t("auth.or")}</FieldSeparator>
    </div>
  );
}
