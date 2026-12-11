import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Newsletter · Bionostix Germany" };

// Double opt-in: the link from the confirmation email lands here. Works without signing in (token from the email).
export default async function NewsletterConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const valid = /^[0-9a-f-]{36}$/i.test(token);
  const supabase = await createClient();
  const { data: confirmed } = valid ? await supabase.rpc("confirm_newsletter_token", { p_token: token }) : { data: false };

  return (
    <div className="card mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold">{confirmed ? "Thank you – your subscription is confirmed" : "Link not valid"}</h1>
      {confirmed ? (
        <>
          <p className="text-sm text-slate-600">
            You will now receive news and offers from Bionostix Germany by email. You can unsubscribe at any time with
            the link at the end of every newsletter or by email to info@bionostix-germany.de.
          </p>
          <p className="text-sm text-slate-600">
            <Link href={`/newsletter/unsubscribe?token=${token}`} className="text-brand-600 underline">Unsubscribe now</Link>
          </p>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          This confirmation link is not valid or the subscription has been cancelled. If you need help, please write to
          info@bionostix-germany.de.
        </p>
      )}
      <Link href="/" className="btn-secondary">Go to the partner portal</Link>
    </div>
  );
}
