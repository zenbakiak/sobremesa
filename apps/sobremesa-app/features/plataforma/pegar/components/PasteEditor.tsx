"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ClientResponseError } from "pocketbase";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { canModerate } from "@/lib/roles";
import { useSession } from "@/lib/session";
import { MEMORIES } from "../../kinds";
import { mediaQuery, pasteNoteQuery } from "../queries";
import type { AlbumRecipe } from "../recipe";
import { PasteForm } from "./PasteForm";

const Message = ({ text, role = "alert" }: { text: string; role?: "alert" | "status" }) => (
  <p role={role} className="text-lg">
    {text}
  </p>
);

/** /plataforma/recetas/[slug]/memorias/new (no `noteId`) and …/[id]/edit: for editing, loads the note and its media
 *  and opens the form only for a draft of this album that the person may edit (its author, an editor or an admin;
 *  the API rules decide the rest), with the editor's observations above it. Rendered inside RequireSession. */
export function PasteEditor({ recipe, noteId }: { recipe: AlbumRecipe; noteId?: string }) {
  const session = useSession();
  const note = useQuery({ ...pasteNoteQuery(noteId ?? ""), enabled: !!noteId });
  const media = useQuery({ ...mediaQuery(noteId ?? ""), enabled: !!noteId });

  if (!session) return <Message role="status" text={t("pegarRecuerdo.loading")} />;
  if (!noteId) return <PasteForm recipe={recipe} authorId={session.id} />;
  if (note.isError || media.isError) {
    const missing = note.error instanceof ClientResponseError && note.error.status === 404;
    return <Message text={t(missing ? "pegarRecuerdo.notFound" : "pegarRecuerdo.loadError")} />;
  }
  // Not a cached copy: the form takes its values only once.
  if (!note.isFetchedAfterMount || !media.isFetchedAfterMount || !note.data || !media.data)
    return <Message role="status" text={t("pegarRecuerdo.loading")} />;

  const n = note.data;
  if (n.recipe !== recipe.id || (n.author !== session.id && !canModerate(session.role)))
    return <Message text={t("pegarRecuerdo.notFound")} />;
  if (n.status !== "draft") {
    return (
      <Alert role="status" className="border-secondary bg-muted px-5 py-4 text-foreground">
        <AlertTitle className="line-clamp-none text-lg font-semibold">
          {t("pegarRecuerdo.notDraft")}
        </AlertTitle>
        <AlertDescription className="gap-3 text-base text-foreground">
          <p>{t("pegarRecuerdo.notDraftBody")}</p>
          <Button asChild variant="secondary">
            <Link href={MEMORIES.base}>{t("pegarRecuerdo.myMemories")}</Link>
          </Button>
        </AlertDescription>
      </Alert>
    );
  }
  return (
    <div className="flex flex-col gap-8">
      {n.review_note && (
        <Alert role="note" className="border-secondary bg-muted px-5 py-4 text-foreground">
          <AlertTitle className="line-clamp-none text-lg font-semibold">
            {t("pegarRecuerdo.reviewNote")}
          </AlertTitle>
          <AlertDescription className="text-base whitespace-pre-line text-foreground">
            {n.review_note}
          </AlertDescription>
        </Alert>
      )}
      <PasteForm recipe={recipe} authorId={session.id} note={n} media={media.data} />
    </div>
  );
}
