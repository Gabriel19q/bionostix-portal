"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { emails, sendEmail } from "@/lib/email";
import { creditNotePdf, money, type CreditNote } from "@/lib/credit-note-pdf";

async function requireAdmin() {
  const session = await getSession();
  if (session.profile?.role !== "admin") throw new Error("Admins only");
  return session;
}

const back = (msg?: string, err = false) =>
  redirect(`/admin/referrals${msg ? `?${err ? "error" : "saved"}=${encodeURIComponent(msg)}` : ""}`);

// Email addresses of a company's users (same lookup as for order emails)
async function companyEmails(supabase: Awaited<ReturnType<typeof getSession>>["supabase"], companyId: string) {
  const { data } = await supabase.from("profiles").select("email").eq("company_id", companyId);
  return ((data ?? []) as { email: string | null }[]).map((p) => p.email).filter((e): e is string => !!e);
}

// The commission for the referred company's first transaction was received: reward ready, the referrer gets an email
export async function commissionReceivedAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const referred = String(formData.get("referred_id"));
  const { data, error } = await supabase.rpc("admin_referral_commission_received", { p_referred: referred });
  if (error) return back(error.message, true);
  const res = data as { referrer_id: string; reward_eur: number };
  const [{ data: referrer }, { data: referredCo }] = await Promise.all([
    supabase.from("companies").select("payout_iban").eq("id", res.referrer_id).single(),
    supabase.from("companies").select("name").eq("id", referred).single(),
  ]);
  await sendEmail({
    to: await companyEmails(supabase, res.referrer_id),
    ...emails.referralRewardReady(referredCo?.name ?? "your partner", `EUR ${money(res.reward_eur)}`, !!referrer?.payout_iban),
  });
  revalidatePath("/admin/referrals");
  back("Reward released. The referrer was informed by email.");
}

// Credit note (Gutschrift): number, VAT and bank data are fixed in the database; the PDF goes to the referrer
export async function createCreditNoteAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const referred = String(formData.get("referred_id"));
  const method = String(formData.get("method")) === "offset" ? "offset" : "transfer";
  const { data: number, error } = await supabase.rpc("admin_create_referral_credit_note", { p_referred: referred, p_method: method });
  if (error) return back(error.message, true);
  const { data: row } = await supabase.from("referral_rewards")
    .select("*, referred:companies!referral_rewards_referred_company_id_fkey(name)")
    .eq("referred_company_id", referred).single();
  if (row) {
    const note = { ...row, referred_company: (row.referred as { name: string } | null)?.name ?? "" } as CreditNote;
    try {
      const pdf = await creditNotePdf(note);
      await sendEmail({
        to: await companyEmails(supabase, row.referrer_company_id as string),
        ...emails.referralCreditNote(String(number), `EUR ${money(note.total_eur)}`, method),
        attachments: [{ filename: `Bionostix-credit-note-${number}.pdf`, content: pdf, contentType: "application/pdf" }],
      });
    } catch (err) {
      console.error("[referral] credit note email failed", err);
    }
  }
  revalidatePath("/admin/referrals");
  back(`Credit note ${number} issued and sent to the referrer.`);
}

export async function paidOutAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("admin_referral_paid_out", { p_referred: String(formData.get("referred_id")) });
  if (error) return back(error.message, true);
  revalidatePath("/admin/referrals");
  back("Marked as paid out.");
}

// Correct the referrer of a company (empty code removes it)
export async function setReferrerAction(formData: FormData) {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.rpc("admin_set_referrer", {
    p_company: String(formData.get("company_id")),
    p_code: String(formData.get("code") ?? "").trim(),
  });
  if (error) return back(error.message, true);
  revalidatePath("/admin/referrals");
  revalidatePath("/admin");
  back(data ? `Referrer set: ${data}.` : "Referrer removed.");
}
