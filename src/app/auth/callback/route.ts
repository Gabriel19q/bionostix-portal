import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { afterEmailLink, safeNext } from "@/lib/after-email-link";

// Target of email links with a one-time code (works only in the browser that started the sign-up or reset).
export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${await afterEmailLink(supabase, "/auth/callback", next)}`);
  }
  return NextResponse.redirect(`${origin}/login?error=confirmation`);
}
