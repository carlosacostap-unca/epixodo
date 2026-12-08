"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

// Use the browser's origin or local date only after hydration.
export function useBrowserValue(read: () => string, fallback = "") {
  return useSyncExternalStore(subscribe, read, () => fallback);
}
