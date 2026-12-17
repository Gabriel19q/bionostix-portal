"use server";

import { createClient } from "@/lib/supabase/server";
import { logActivity } from "@/lib/activity";

// Returns true when the referral pop-up should be shown after this sign-in (approved buyers, second sign-in, once)
export async function logLoginAction(): Promise<boolean> {
  const supabase = await createClient();
  await logActivity(supabase, "login", "/login");
  const { data } = await supabase.rpc("referral_popup_on_login");
  return data === true;
}

export async function logExportAction(rows: number, mode: string, withPrices: boolean) {
  await logActivity(await createClient(), "export", "/portal/catalog", {
    rows: Math.max(0, Math.min(100000, Math.round(rows))),
    mode: ["all", "view", "selected"].includes(mode) ? mode : "other",
    prices: !!withPrices,
  });
}

// The user opened "Refer a partner" from the referral pop-up: it is not shown again
export async function referralPopupDoneAction() {
  await (await createClient()).rpc("referral_popup_done");
}
