import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * False in the server HTML and until React takes over the page, then true.
 * Fields are visible before that moment, but what is typed into them is lost,
 * so forms stay disabled until this returns true.
 */
export const useHydrated = () => useSyncExternalStore(subscribe, () => true, () => false);
