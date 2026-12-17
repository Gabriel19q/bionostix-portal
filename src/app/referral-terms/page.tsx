import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { REFERRAL_TERMS } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Referral terms · Bionostix Germany" };

// Referral programme "Refer a partner" (17.12.2026): conditions and reward tiers, public like the other legal texts.
export default function ReferralTermsPage() {
  return <LegalDocPage doc={REFERRAL_TERMS} />;
}
