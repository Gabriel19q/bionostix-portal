import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Unsubscribe · Bionostix Germany" };

// Unsubscribe link (confirmation page and every newsletter). Works without signing in.
export default async function NewsletterUnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  const valid = /^[0-9a-f-]{36}$/i.test(token);
  const supabase = await createClient();
  const { data: done } = valid ? await supabase.rpc("unsubscribe_newsletter", { p_token: token }) : { data: false };

  return (
    <div className="card mx-auto max-w-xl space-y-3">
      <h1 className="text-xl font-bold">{done ? "You have been unsubscribed" : "Link not valid"}</h1>
      <p className="text-sm text-slate-600">
        {done
          ? "You will no longer receive our newsletter. Emails about your account and your orders are not affected."
          : "This link is not valid. To unsubscribe, simply write to info@bionostix-germany.de."}
      </p>
      <Link href="/" className="btn-secondary">Go to the partner portal</Link>
    </div>
  );
}
