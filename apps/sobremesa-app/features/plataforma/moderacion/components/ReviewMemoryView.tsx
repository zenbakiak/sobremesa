"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useLive } from "@/lib/live";
import { reviewMemoryQuery } from "../queries";
import { MemoryPreview } from "./MemoryPreview";
import { ReviewBar } from "./ReviewBar";
import { ReviewRecord } from "./ReviewRecord";

/** /plataforma/moderacion/memorias/[id]: the decision and the memory as the site will show it, kept fresh while
 *  open (the note, its files and its voice). */
export function ReviewMemoryView({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const query = useQuery(reviewMemoryQuery(id));
  useLive(
    [
      { collection: "notes", topic: id },
      { collection: "media", filter: `note = ${JSON.stringify(id)}` },
      { collection: "speech_audio", filter: `note = ${JSON.stringify(id)}` },
    ],
    () => queryClient.invalidateQueries({ queryKey: reviewMemoryQuery(id).queryKey }),
  );
  return (
    <ReviewRecord query={query}>
      {(memory) => (
        <article>
          <ReviewBar kind="notes" record={memory.note} />
          <MemoryPreview memory={memory} />
        </article>
      )}
    </ReviewRecord>
  );
}
