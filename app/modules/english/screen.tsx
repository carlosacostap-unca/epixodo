"use client";

import dynamic from "next/dynamic";
import { useLocalDay } from "../../hooks/use-local-day";

const Practice = dynamic(() => import("./practice"), {
  ssr: false,
  loading: () => <p role="status" className="p-6">Preparando la práctica de inglés…</p>,
});

export default function EnglishScreen({ owner, review }: { owner: string; review: boolean }) {
  const date = useLocalDay();
  return date ? <Practice key={date} owner={owner} date={date} review={review} /> : null;
}
