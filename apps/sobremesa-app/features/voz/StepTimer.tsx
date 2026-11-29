"use client";

import { useEffect, useId } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { cancelTimer, formatLeft, startTimer, useStepTimer } from "./useStepTimers";

/** "Avísame cuando termines este paso (20 min)": while ticked, the time left (mm:ss); at the end the notice's MP3
 *  (`src`, which says `message`) plays and the box unticks itself. Nothing without the MP3; leaving the page
 *  cancels it. */
export function StepTimer({
  label,
  minutes,
  src,
  message,
}: {
  label: string;
  minutes: number;
  src?: string;
  message: string;
}) {
  const key = useId();
  const { left, done } = useStepTimer(key);
  useEffect(() => () => cancelTimer(key), [key]);
  if (!src) return null;
  const on = left !== undefined;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <Label htmlFor={key} className="cursor-pointer text-lg leading-snug font-normal">
        <Checkbox
          id={key}
          checked={on}
          onCheckedChange={(checked) =>
            checked === true ? startTimer(key, minutes, src, message) : cancelTimer(key)
          }
          className="size-5 border-cafe"
        />
        {label}
      </Label>
      {on && (
        <span role="timer" className="font-semibold tabular-nums">
          {formatLeft(left)}
        </span>
      )}
      <p aria-live="polite" className="sr-only">
        {done}
      </p>
    </div>
  );
}
