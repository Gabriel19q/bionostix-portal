"use client";
import { useEffect, useRef, useState } from "react";
import { DOCUMENTS } from "@/lib/listing";

// "Required documents (optional)" as a dropdown with checkboxes (02.12.2026).
// Documents listed by the seller are marked "available", the seller confirms the others.
export function RequiredDocs({ offered }: { offered: string[] }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false; };
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);
  const toggle = (d: string) => setChosen((c) => (c.includes(d) ? c.filter((x) => x !== d) : [...c, d]));
  return (
    <div>
      <span className="label" id="docs-label">Required documents (optional)</span>
      <details ref={ref} className="relative">
        <summary aria-labelledby="docs-label"
          className="input flex cursor-pointer list-none items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
          <span className={chosen.length ? "" : "text-slate-500"}>{chosen.length ? chosen.join(", ") : "None selected"}</span>
          <span aria-hidden className="text-slate-500">▾</span>
        </summary>
        <div className="absolute z-10 mt-1 w-full space-y-1 rounded-md border border-slate-300 bg-white p-3 shadow-lg">
          {DOCUMENTS.map((d) => {
            const isOffered = offered.includes(d);
            return (
              <label key={d} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="required_documents" value={d} checked={chosen.includes(d)} onChange={() => toggle(d)} />
                <span>{d}</span>
                <span className={`text-xs ${isOffered ? "font-bold text-success" : "text-slate-500"}`}>{isOffered ? "available" : "seller to confirm"}</span>
              </label>
            );
          })}
        </div>
      </details>
      <p className="mt-1 text-xs text-slate-500">Select only documents you strictly need. “Available” = listed by the seller; the seller confirms the others.</p>
    </div>
  );
}
