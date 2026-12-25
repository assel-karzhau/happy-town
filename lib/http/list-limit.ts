export const LIST_PAGE = 50;
const LIST_MAX = 5000;

/** Number of rows to show in a long list, taken from the address bar (?limit=150). */
export function listLimit(value: string | string[] | undefined) {
  const limit = Number(value);
  return Number.isInteger(limit) && limit > LIST_PAGE ? Math.min(limit, LIST_MAX) : LIST_PAGE;
}
