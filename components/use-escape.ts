"use client";

import { useEffect, useRef } from "react";

/** Closes the current dialog on Escape. */
export function useEscape(onClose: () => void) {
  const callback = useRef(onClose);
  useEffect(() => { callback.current = onClose; });
  useEffect(() => {
    const listener = (event: KeyboardEvent) => { if (event.key === "Escape") callback.current(); };
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);
}
