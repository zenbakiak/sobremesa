"use client";

import { ArrowDownIcon, ArrowUpIcon, FileTextIcon, MusicIcon, Trash2Icon, VideoIcon } from "lucide-react";
import type { Media } from "@sobremesa/shared";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import { fileUrl } from "@/lib/pb";
import { mediaKind } from "../media";

const ICONS = { audio: MusicIcon, video: VideoIcon, pdf: FileTextIcon };

/** One file of a memory: a preview (thumb of a photo, icon otherwise), its title (saved when the field is left),
 *  buttons to move it up or down and to remove it (after a confirmation). */
export function MediaItem({
  item,
  position,
  last,
  onTitle,
  onMove,
  onRemove,
}: {
  item: Media;
  position: number;
  last: boolean;
  onTitle: (title: string) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}) {
  const kind = mediaKind(item.file);
  const name = item.title || t("memoryForm.mediaUntitled", { n: position });
  const id = `memory-media-${item.id}`;
  const Icon = kind === "image" ? null : ICONS[kind];

  return (
    <li className="flex flex-wrap items-center gap-4 rounded-lg border bg-background p-3">
      <a
        href={fileUrl(item, item.file)}
        target="_blank"
        rel="noreferrer"
        className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted"
      >
        {Icon ? (
          <Icon aria-hidden className="size-8 text-muted-foreground" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- PocketBase thumbs, not optimizable
          <img src={fileUrl(item, item.file, "600x400")} alt="" className="size-full object-cover" />
        )}
        <span className="sr-only">{t("memoryForm.mediaOpen", { title: name })}</span>
      </a>
      <div className="flex min-w-0 flex-1 basis-48 flex-col gap-1">
        <Label htmlFor={id} className="text-base font-normal">
          {t("memoryForm.mediaTitle", { n: position })}
        </Label>
        <Input
          id={id}
          defaultValue={item.title}
          maxLength={200}
          onBlur={(e) => {
            const title = e.target.value.trim();
            if (title !== item.title) onTitle(title);
          }}
          className="h-10 bg-background text-base md:text-base"
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={position === 1}
          aria-label={t("memoryForm.mediaUp", { title: name })}
          onClick={() => onMove(-1)}
        >
          <ArrowUpIcon aria-hidden />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={last}
          aria-label={t("memoryForm.mediaDown", { title: name })}
          onClick={() => onMove(1)}
        >
          <ArrowDownIcon aria-hidden />
        </Button>
        <AlertDialog>
          <AlertDialogTrigger asChild>
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label={t("memoryForm.mediaRemove", { title: name })}
            >
              <Trash2Icon aria-hidden />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("memoryForm.mediaRemoveTitle", { title: name })}</AlertDialogTitle>
              <AlertDialogDescription>{t("memoryForm.mediaRemoveBody")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("myRecipes.cancel")}</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={onRemove}>
                {t("memoryForm.mediaRemoveConfirm")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
