import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { SUBSCRIPTION_TERMS } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Subscription terms · Bionostix Germany" };

// Draft text (02.12.2026). The subscription itself starts with stage 3 (SPEC.md, Abo für Käufer).
export default function SubscriptionTermsPage() {
  return <LegalDocPage doc={SUBSCRIPTION_TERMS} />;
}
