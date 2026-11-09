"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { MEDIA_TYPES, mediaProblem } from "../media";

/** The file picker of a memory's media: checks the file (type, size) and hands it over; a failed upload is reported
 *  by the list's toast. */
export function MediaUpload({ busy, onPick }: { busy: boolean; onPick: (file: File) => Promise<void> }) {
  const [problem, setProblem] = useState<string>();
  const [uploading, setUploading] = useState(false);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    const why = mediaProblem(file);
    setProblem(why);
    if (why) return;
    setUploading(true);
    try {
      await onPick(file);
    } catch {
      // Reported by MediaList's toast; the person can pick the file again.
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <input
        id="memory-media"
        type="file"
        accept={MEDIA_TYPES.join(",")}
        disabled={busy || uploading || undefined}
        aria-invalid={!!problem}
        aria-describedby={problem ? "memory-media-error" : undefined}
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          e.target.value = "";
        }}
        className="peer sr-only"
      />
      <Button
        asChild
        variant="secondary"
        className="cursor-pointer text-base peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-50"
      >
        <label htmlFor="memory-media">
          <PlusIcon aria-hidden />
          {uploading ? t("memoryForm.mediaUploading") : t("memoryForm.mediaAdd")}
        </label>
      </Button>
      {problem && (
        <p id="memory-media-error" role="alert" className="text-base text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}
