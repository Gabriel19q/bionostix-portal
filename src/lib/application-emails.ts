import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminEmails, emails, sendEmail } from "@/lib/email";
import { LEGAL_VERSION } from "@/lib/legal";
import { BUYER_TERMS, TERMS_OF_USE } from "@/content/legal-drafts";
import { legalPdf } from "@/lib/legal-pdf";

type Account = {
  company?: { id: string; name: string; wants_buy: boolean; wants_sell: boolean; contact_name: string | null; status: string };
  sites?: { country: string }[];
} | null;

// After an application: notify admins, send the applicant a copy of the accepted agreements and,
// if ticked, the newsletter confirmation link (double opt-in).
export async function sendApplicationEmails(supabase: SupabaseClient, email: string, referralCode?: string | null) {
  // Referral programme (17.12.2026): link the new company to its referrer before the admins are notified.
  // Without a code the function looks for one saved with a registration that waited for the email confirmation.
  const { data: referrer } = await supabase.rpc("claim_my_referral", { p_code: referralCode?.trim() || null });
  const { data } = await supabase.rpc("get_my_account");
  const account = data as Account;
  const c = account?.company;
  if (!c || c.status !== "applied") return;
  const roles = [c.wants_buy && "buyer", c.wants_sell && "seller"].filter(Boolean).join(" and ") || "buyer";
  const name = c.contact_name ?? "Sir or Madam";
  const acceptedAt = new Date().toLocaleString("en-GB", { timeZone: "Europe/Berlin", dateStyle: "long", timeStyle: "short" });

  await sendEmail({ to: adminEmails(), ...emails.newApplication(c.name, account?.sites?.[0]?.country ?? "", roles, c.id, typeof referrer === "string" ? referrer : null) });
  // The accepted texts as PDF attachments (proof of the exact wording of this version)
  const when = `${acceptedAt} (Berlin time)`;
  const acceptance = `Accepted by ${name} for ${c.name} (${email}) on ${when}.`;
  const attachments = [];
  try {
    attachments.push({ filename: `Bionostix-Terms-of-use-${LEGAL_VERSION}.pdf`, content: await legalPdf(TERMS_OF_USE, LEGAL_VERSION, acceptance), contentType: "application/pdf" });
    if (c.wants_buy) attachments.push({ filename: `Bionostix-Buyer-terms-${LEGAL_VERSION}.pdf`, content: await legalPdf(BUYER_TERMS, LEGAL_VERSION, acceptance), contentType: "application/pdf" });
  } catch (err) {
    console.error("[email] legal PDFs failed", err);
  }
  await sendEmail({ to: [email], ...emails.agreementsAccepted(name, LEGAL_VERSION, when, c.wants_buy, c.wants_sell), attachments });
  const { data: token } = await supabase.rpc("get_newsletter_token");
  if (typeof token === "string" && token) {
    await sendEmail({ to: [email], ...emails.newsletterConfirm(name, token) });
  }
}
