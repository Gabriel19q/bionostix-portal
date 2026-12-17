"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/session";

const text = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max);

// Bank account for the payout of referral rewards (own company, checked in the database)
export async function savePayoutDetailsAction(formData: FormData) {
  const { supabase } = await getSession();
  const { error } = await supabase.rpc("save_payout_details", {
    p_holder: text(formData.get("holder"), 140),
    p_iban: text(formData.get("iban"), 50),
    p_bic: text(formData.get("bic"), 20),
  });
  if (error) {
    const msg = error.message.includes("IBAN") ? "Please check the IBAN."
      : error.message.includes("BIC") ? "Please check the BIC."
      : error.message.includes("holder") ? "Please enter the account holder." : "The bank details could not be saved.";
    redirect(`/portal/refer?error=${encodeURIComponent(msg)}#payout`);
  }
  revalidatePath("/portal/refer");
  redirect("/portal/refer?saved=1#payout");
}
