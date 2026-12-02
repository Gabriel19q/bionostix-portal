import type { Metadata } from "next";
import { COMPANY, IMPRINT_URL } from "@/content/company";

export const metadata: Metadata = { title: "Terms & conditions · Bionostix Germany" };

// Placeholder until the lawyer delivers the B2B terms (SPEC.md, Compliance).
// The ordering process below describes how the portal works today.
export default function TermsPage() {
  return (
    <div className="card mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Terms &amp; conditions</h1>
        <p className="text-sm text-slate-600">{COMPANY.name} · B2B partner portal</p>
      </div>

      <div className="notice-attention">
        Our full terms &amp; conditions are being finalised and will be published here. Until then, please contact us at{" "}
        <a href={`mailto:${COMPANY.email}`} className="text-brand-600 underline">{COMPANY.email}</a> for a copy.
      </div>

      <section className="space-y-2">
        <h2 className="text-lg font-bold">How buying and selling works</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm">
          <li>
            The portal is a marketplace for verified companies. Listings are published by sellers; Bionostix Germany checks the
            companies and their licences but is not the seller.
          </li>
          <li>
            Listings shown in the portal are a non-binding invitation to order. Sellers are shown by number until the order is
            concluded; buyers are not named to the seller before acceptance.
          </li>
          <li>
            Exception: a listing a seller creates for a buyer&apos;s search request is a binding offer to that buyer until its
            “valid until” date, at the listed price and up to the listed quantity. When the buyer confirms it, the contract is
            concluded at once.
          </li>
          <li>
            Your request is a binding offer to buy on the terms shown (or at the price you propose). You can withdraw it
            until the seller answers.
          </li>
          <li>
            The seller accepts, declines or makes a counter-offer. The contract is concluded directly between buyer and
            seller when the seller accepts, or when you accept a counter-offer.
          </li>
          <li>
            After acceptance, both sides see each other&apos;s company details. The seller issues the invoice; payment and
            delivery are handled between buyer and seller.
          </li>
        </ol>
      </section>

      <section id="confidentiality" className="space-y-2">
        <h2 className="text-lg font-bold">Confidentiality and non-circumvention – in short</h2>
        <p className="text-sm">
          Part of these terms of use. Both buyers and sellers keep information about other members, their listings and
          their identities confidential, and do not use the platform to contact each other in order to do business
          around it.
        </p>
      </section>

      <p className="text-sm">
        <a href={IMPRINT_URL} className="text-brand-600 underline">Legal notice</a>
      </p>
    </div>
  );
}
