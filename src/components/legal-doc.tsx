import Link from "next/link";
import { COMPANY, IMPRINT_URL, PRIVACY_URL } from "@/content/company";
import { LEGAL_VERSION } from "@/lib/legal";
import type { LegalDoc } from "@/content/legal-drafts";

// Renders one of the legal texts (terms of use, seller terms, subscription terms) with the "draft" notice
export function LegalDocPage({ doc }: { doc: LegalDoc }) {
  return (
    <div className="card mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{doc.title}</h1>
        <p className="text-sm text-slate-600">{COMPANY.name} · B2B partner portal · Version {LEGAL_VERSION}</p>
      </div>
      <div className="notice-attention text-sm">
        Draft under legal review. The final text will be published here; you will be asked to accept it at your next
        sign-in. Questions: <a href={`mailto:${COMPANY.email}`} className="text-brand-600 underline">{COMPANY.email}</a>
      </div>
      <p className="text-sm">{doc.intro}</p>
      {doc.sections.map((s) => (
        <section key={s.title} id={s.id} className="scroll-mt-6 space-y-2">
          <h2 className="font-bold">{s.title}</h2>
          {s.paras.map((p, i) => <p key={i} className="text-sm">{p}</p>)}
        </section>
      ))}
      <p className="flex flex-wrap gap-x-4 gap-y-1 border-t border-slate-200 pt-4 text-sm">
        <Link href="/terms" className="text-brand-600 underline">Terms of use</Link>
        <Link href="/commission-agreement" className="text-brand-600 underline">Seller terms</Link>
        <Link href="/subscription-terms" className="text-brand-600 underline">Subscription terms</Link>
        <a href={PRIVACY_URL} className="text-brand-600 underline">Privacy</a>
        <a href={IMPRINT_URL} className="text-brand-600 underline">Legal notice</a>
      </p>
    </div>
  );
}
