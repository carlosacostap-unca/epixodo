"use client";

import { useState, useTransition } from "react";
import type { AccountView } from "../lib/auth-core";
import { changeAccountView } from "../lib/change-account-view";

const choices = [
  { value: "admin", label: "Administrador" },
  { value: "user", label: "Usuario" },
] as const;

export default function AccountViewSwitcher({ owner, view }: { owner: string; view: AccountView }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function select(next: AccountView) {
    if (next === view) return;
    setError(null);
    startTransition(async () => {
      try {
        setError(await changeAccountView(owner, next));
      } catch {
        setError("No se pudo cambiar la vista. Volvé a intentarlo.");
      }
    });
  }

  return (
    <div className="col-span-2 pb-2 md:order-1 md:ml-auto md:pb-0">
      <div role="group" aria-label="Vista de la cuenta" aria-busy={pending} className="flex items-center gap-2 text-sm">
        <span className="text-[#b6ccc5]">Vista</span>
        <div className="inline-flex gap-0.5 rounded-md border border-[#3c565b] p-0.5">
          {choices.map(({ value, label }) => (
            <button type="button" key={value} aria-pressed={view === value} disabled={pending}
              onClick={() => select(value)}
              className="min-h-10 rounded px-3 font-semibold hover:bg-[#22353b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white aria-pressed:bg-[#bcefd9] aria-pressed:text-[#102721] disabled:cursor-wait">
              {label}
            </button>
          ))}
        </div>
      </div>
      {error && <p role="alert" className="mt-1 text-sm text-[#ffccc4]">{error}</p>}
    </div>
  );
}
