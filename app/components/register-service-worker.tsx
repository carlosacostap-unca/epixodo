"use client";

import { useEffect } from "react";

export function registerEpixodoWorker() {
  return navigator.serviceWorker.register("/sw.js", { updateViaCache: "none" });
}

export default function RegisterServiceWorker() {
  useEffect(() => {
    if (window.isSecureContext && "serviceWorker" in navigator) {
      void registerEpixodoWorker().catch(() => {
        // The notifications settings report when the worker is unavailable.
      });
    }
  }, []);

  return null;
}
