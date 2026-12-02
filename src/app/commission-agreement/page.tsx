import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { SELLER_TERMS } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Seller terms · Bionostix Germany" };

// Draft text (02.12.2026). The commission rate is never shown here: it is agreed with each seller individually.
export default function CommissionAgreementPage() {
  return <LegalDocPage doc={SELLER_TERMS} />;
}
