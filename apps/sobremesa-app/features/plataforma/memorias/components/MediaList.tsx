"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { t } from "@/lib/i18n";
import { compressPhoto, PHOTO_TYPES } from "../../editor/compress";
import { nextSort, reorder } from "../media";
import { createMedia, deleteMedia, mediaQuery, updateMedia } from "../queries";
import { MediaItem } from "./MediaItem";
import { MediaUpload } from "./MediaUpload";

const MEDIA_TOAST = "media";

/** The photos, audios and videos of a memory (`media` records, each with its title and order). They are saved as
 *  they change, each with a toast; a memory gets them once it exists (`noteId`). Disabled with the form's fieldset. */
export function MediaList({ noteId }: { noteId: string | undefined }) {
  const queryClient = useQueryClient();
  const media = useQuery({ ...mediaQuery(noteId ?? ""), enabled: !!noteId });
  const items = media.data ?? [];

  const change = useMutation({
    mutationFn: async (run: () => Promise<unknown>) => run(),
    onSuccess: () => toast.success(t("memoryForm.mediaSaved"), { id: MEDIA_TOAST }),
    onError: (err) => toast.error(t("memoryForm.mediaError"), { id: MEDIA_TOAST, description: err.message }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["media", noteId] }),
  });

  const upload = async (file: File) => {
    await change.mutateAsync(async () => {
      const small = PHOTO_TYPES.includes(file.type) ? await compressPhoto(file) : file;
      await createMedia(noteId!, small, nextSort(items));
    });
  };
  const move = (from: number, to: number) =>
    change.mutate(() =>
      Promise.all(reorder(items, from, to).map(({ id, sort }) => updateMedia(id, { sort }))),
    );

  return (
    <fieldset className="flex flex-col gap-4">
      <legend className="mb-2 text-lg font-medium">{t("memoryForm.media")}</legend>
      {!noteId ? (
        <p className="text-base text-muted-foreground">{t("memoryForm.mediaAfterTitle")}</p>
      ) : (
        <>
          <p className="text-base text-muted-foreground">{t("memoryForm.mediaHint")}</p>
          {media.isSuccess && !items.length && (
            <p className="text-base text-muted-foreground italic">{t("memoryForm.mediaEmpty")}</p>
          )}
          {items.length > 0 && (
            <ol className="flex flex-col gap-3">
              {items.map((item, i) => (
                <MediaItem
                  key={item.id}
                  item={item}
                  position={i + 1}
                  last={i === items.length - 1}
                  onTitle={(title) => change.mutate(() => updateMedia(item.id, { title }))}
                  onMove={(by) => move(i, i + by)}
                  onRemove={() => change.mutate(() => deleteMedia(item.id))}
                />
              ))}
            </ol>
          )}
          <MediaUpload busy={change.isPending} onPick={upload} />
        </>
      )}
    </fieldset>
  );
}
