import type { Metadata } from "next";
import { LegalDocPage } from "@/components/legal-doc";
import { TERMS_OF_USE } from "@/content/legal-drafts";

export const metadata: Metadata = { title: "Terms of use · Bionostix Germany" };

// Draft text (02.12.2026) until the lawyer delivers the final version (SPEC.md, Vom Anwalt zu klären)
export default function TermsPage() {
  return <LegalDocPage doc={TERMS_OF_USE} />;
}
