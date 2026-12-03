import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { BUYER_TERMS } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Buyer terms · Bionostix Germany" };

// Draft text (03.12.2026): buyer obligations and the subscription, accepted by buyers at registration.
export default function BuyerTermsPage() {
  return <LegalDocPage doc={BUYER_TERMS} />;
}
