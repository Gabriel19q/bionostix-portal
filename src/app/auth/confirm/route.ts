import { NextResponse } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { afterEmailLink, safeNext } from "@/lib/after-email-link";

// Target of the links in our Supabase email templates (docs/email-templates, 11.12.2026): confirms the email or the
// password reset with the token hash. Unlike /auth/callback this works in any browser, so the user is signed in
// directly, even if the mail app opens a different browser than the one used to sign up.
const TYPES: EmailOtpType[] = ["signup", "email", "recovery", "email_change", "invite", "magiclink"];

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeNext(searchParams.get("next"), type === "recovery" ? "/reset-password" : "/portal");

  if (tokenHash && type && TYPES.includes(type)) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(`${origin}${await afterEmailLink(supabase, "/auth/confirm", next)}`);
  }
  // Expired or already used
  return NextResponse.redirect(`${origin}/login?error=link`);
}
