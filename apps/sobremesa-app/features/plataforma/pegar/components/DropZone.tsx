"use client";

import { useState } from "react";
import { UploadIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** A dashed drop zone with a "Elegir archivo" button (a label for a hidden file input, so the browser's own picker
 *  opens): hands over the files dropped or picked. `disabled` greys it out and explains why in `help`. */
export function DropZone({
  id,
  text,
  pick,
  help,
  accept,
  multiple = false,
  disabled = false,
  invalid = false,
  describedBy,
  onFiles,
}: {
  id: string;
  text: string;
  pick: string;
  help: string;
  accept: string[];
  multiple?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  describedBy?: string;
  onFiles: (files: File[]) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setOver(false);
        if (!disabled) onFiles([...e.dataTransfer.files]);
      }}
      className={cn(
        "flex flex-col items-center gap-3 rounded-xl border-2 border-dashed border-input bg-background px-5 py-9 text-center",
        "focus-within:border-ring",
        over && "border-ring bg-muted",
        invalid && "border-destructive",
        disabled && "opacity-60",
      )}
    >
      <UploadIcon aria-hidden className="size-8 text-muted-foreground" />
      <p className="text-lg text-muted-foreground">{text}</p>
      <input
        id={id}
        type="file"
        accept={accept.join(",")}
        multiple={multiple}
        disabled={disabled || undefined}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(e) => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
        className="peer sr-only"
      />
      <Button
        asChild
        variant="outline"
        className="h-11 cursor-pointer px-5 text-base peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ring peer-disabled:pointer-events-none peer-disabled:opacity-50"
      >
        <label htmlFor={id}>{pick}</label>
      </Button>
      <p id={`${id}-help`} className="text-sm text-muted-foreground italic">
        {help}
      </p>
    </div>
  );
}
