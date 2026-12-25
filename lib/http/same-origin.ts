const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Browsers send Origin with every cross-origin write; requests without it are not from another site's page. */
export function isCrossOriginWrite(method: string, origin: string | null, host: string | null) {
  if (SAFE_METHODS.has(method) || !origin) return false;
  try {
    return new URL(origin).host !== host;
  } catch {
    return true;
  }
}
