import Link from "next/link";
import { salesTerms, type SalesTerms } from "@/lib/market";

// Sales terms of a listing or order; points marked "standard" come from the standard terms of sale (terms of use, annex)
export function SalesTermsList({ terms }: { terms: SalesTerms }) {
  return (
    <div className="text-sm">
      <dl className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
        {salesTerms(terms).map((r) => (
          <div key={r.label} className={r.label === "Other sales terms" ? "sm:col-span-2" : ""}>
            <dt className="text-xs font-bold text-slate-600">{r.label}</dt>
            <dd className="whitespace-pre-line">{r.value}{r.standard && <span className="text-xs text-slate-500"> (standard)</span>}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-slate-500">
        Everything not stated here follows the{" "}
        <Link href="/terms#standard-terms-of-sale" target="_blank" className="text-brand-600 underline">standard terms of sale</Link>{" "}
        (incl. retention of title until full payment).
      </p>
    </div>
  );
}
