const BASE = "http://internal.invalid";

/** Returns `value` only if the browser would resolve it to a path on this origin. */
export function safeRedirectPath(value: string | null | undefined, fallback: string): string {
  if (!value?.startsWith("/")) return fallback;
  try {
    // URL parsing applies the same normalisation as the browser ("\" → "/", tabs removed).
    const url = new URL(value, BASE);
    if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
