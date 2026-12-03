import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { PRIVACY_POLICY } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Privacy policy · Bionostix Germany" };

// Draft privacy policy of the portal (03.12.2026); the website has its own privacy policy for the website.
export default function PrivacyPage() {
  return <LegalDocPage doc={PRIVACY_POLICY} />;
}
