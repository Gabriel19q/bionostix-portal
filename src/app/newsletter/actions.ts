"use server";

import { createAdminClient } from "@/lib/supabase/admin";
import { emails, sendEmail } from "@/lib/email";

// Newsletter double opt-in right at sign-up (11.12.2026): sent together with Supabase's "confirm your email" mail.
// Only for a fresh, unconfirmed account whose application has the newsletter ticked, and only once.
// The email goes to the account's own address, so nobody can subscribe someone else.
export async function requestNewsletterConfirmation(userId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return;
  const admin = createAdminClient();
  if (!admin) return; // without the service role key the link is sent after the email confirmation instead
  const { data, error } = await admin.auth.admin.getUserById(userId);
  const u = data?.user;
  if (error || !u?.email || u.email_confirmed_at) return;
  if (Date.now() - new Date(u.created_at).getTime() > 30 * 60 * 1000) return;
  const meta = (u.user_metadata ?? {}) as { full_name?: string; application?: { version?: string; consents?: { newsletter?: boolean } } };
  if (!meta.application?.consents?.newsletter) return;
  const { count } = await admin.from("consents").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("kind", "newsletter");
  if (count) return;
  const { data: row, error: insertError } = await admin.from("consents")
    .insert({ user_id: userId, kind: "newsletter", version: meta.application.version ?? "unknown", confirmation_sent_at: new Date().toISOString() })
    .select("confirm_token").single();
  if (insertError || !row?.confirm_token) {
    console.error("[newsletter] consent not recorded", insertError);
    return;
  }
  await sendEmail({ to: [u.email], ...emails.newsletterConfirm(meta.full_name?.trim() || "Sir or Madam", row.confirm_token) });
}
