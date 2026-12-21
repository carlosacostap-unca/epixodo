"use client";

import dynamic from "next/dynamic";
import { useLocalDay } from "./today";

const Studio = dynamic(() => import("./studio"), {
  ssr: false, loading: () => <p role="status" className="p-6">Preparando el bajo…</p>,
});

export default function BassScreen({ owner }: { owner: string }) {
  const date = useLocalDay();
  return date ? <Studio key={owner} date={date} owner={owner} /> : null;
}
