"use client";

import { useEffect, useState } from "react";

/** `value` once it has stopped changing for `delay` ms (so typing does not query on every key). */
export function useDebounced<T>(value: T, delay: number) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
