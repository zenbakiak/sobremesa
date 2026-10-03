"use client";

import { useEffect, useRef } from "react";
import type { RecordSubscription } from "pocketbase";
import { pb } from "./pb";

/** A PocketBase realtime subscription: a collection, a topic ("*" or a record id) and an optional filter. */
export type LiveSub = { collection: string; topic?: string; filter?: string };

/**
 * Calls `onChange` (debounced) whenever a record matching `subs` is created, updated or deleted.
 * PocketBase only delivers events the current user could also list/view (the collection's API rules),
 * so anonymous visitors only hear about published recipes.
 */
export function useLive(subs: LiveSub[], onChange: (e: RecordSubscription) => void, delay = 300) {
  const cb = useRef(onChange);
  cb.current = onChange;
  const key = JSON.stringify(subs); // re-subscribe only when the subscription set changes

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const fire = (e: RecordSubscription) => {
      clearTimeout(timer);
      timer = setTimeout(() => cb.current(e), delay); // one save can emit several events
    };
    const list: LiveSub[] = JSON.parse(key);
    const unsubs = Promise.all(
      list.map((s) =>
        pb().collection(s.collection)
          .subscribe(s.topic ?? "*", fire, s.filter ? { filter: s.filter } : undefined)
          .catch(() => async () => {}), // realtime is a nicety: the page still works without it
      ),
    );
    return () => {
      clearTimeout(timer);
      unsubs.then((fns) => fns.forEach((off) => off()));
    };
  }, [key, delay]);
}
