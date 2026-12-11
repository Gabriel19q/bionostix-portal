import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { logActivity } from "@/lib/activity";
import { sendApplicationEmails } from "@/lib/application-emails";

// Shared by /auth/callback (code) and /auth/confirm (token hash): what happens right after a link from our emails
// signed the user in. Returns the path to continue with. After confirming the email address the user is signed out
// again and signs in himself (decision 11.12.2026); only a password reset link keeps the session for the new password.
export async function afterEmailLink(supabase: SupabaseClient, path: string, next: string) {
  await logActivity(supabase, "login", path);
  // Registration on one page: the application waits in the account until the email is confirmed
  const { data: claimed } = await supabase.rpc("claim_pending_application");
  if (claimed) {
    const { data: { user } } = await supabase.auth.getUser();
    if (user?.email) await sendApplicationEmails(supabase, user.email);
  }
  // Password reset link that lost its "next" (e.g. Supabase sent it to the start page): go to the reset form
  const { data: auth } = await supabase.auth.getClaims();
  const amr = (auth?.claims?.amr ?? []) as { method?: string }[];
  if (amr.some((a) => a.method === "recovery") || next === "/reset-password") return "/reset-password";
  await supabase.auth.signOut();
  return "/login?confirmed=1";
}

export function safeNext(value: string | null, fallback = "/portal") {
  return value && value.startsWith("/") && !value.startsWith("//") ? value : fallback;
}
