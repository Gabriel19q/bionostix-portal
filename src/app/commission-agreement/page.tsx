import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { SELLER_TERMS } from "@/content/legal-drafts";

// Not linked publicly and not indexed (03.12.2026): only sellers and seller applicants are sent here.
export const metadata: Metadata = { title: "Seller terms · Bionostix Germany", robots: { index: false, follow: false } };

// Draft text (02.12.2026). The commission rate is never shown here: it is agreed with each seller individually.
export default function CommissionAgreementPage() {
  return <LegalDocPage doc={SELLER_TERMS} />;
}
