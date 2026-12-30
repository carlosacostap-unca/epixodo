"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Match the installed app's viewport, never the device name or physical pixels.
const cover = "(display-mode: standalone) and (pointer: coarse) and (max-width: 540px) and (max-height: 480px) and (min-aspect-ratio: 1/1) and (max-aspect-ratio: 8/5)";

export function useCoverNavigation(from: "home" | "automatic" | "manual") {
  const router = useRouter();
  useEffect(() => {
    if (from === "manual") return;
    const query = window.matchMedia(cover);
    function adapt() {
      if (from === "home" && query.matches) router.replace("/pocket?auto=1");
      if (from === "automatic" && !query.matches) router.replace("/");
    }
    // Allow an explicit exit on the cover until the next fold.
    if (from !== "home" || !new URLSearchParams(location.search).has("inicio")) adapt();
    query.addEventListener("change", adapt);
    return () => query.removeEventListener("change", adapt);
  }, [from, router]);
}

export default function PocketEntry() {
  useCoverNavigation("home");
  return <Link href="/pocket" prefetch={false}
    className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#45617e] px-4 text-sm font-semibold text-[#92f0d5]">
    Epi Pocket <span aria-hidden="true">↗</span>
  </Link>;
}
