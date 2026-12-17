import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { creditNotePdf, type CreditNote } from "@/lib/credit-note-pdf";

// Credit note of a referral reward as PDF: the own company's (get_my_credit_note checks it) or any for admins
export async function GET(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { supabase, user, profile } = await getSession();
  if (!user) return new NextResponse("Please sign in.", { status: 401 });
  let note: CreditNote | null = null;
  if (profile?.role === "admin") {
    const { data } = await supabase.from("referral_rewards")
      .select("*, referred:companies!referral_rewards_referred_company_id_fkey(name)")
      .eq("credit_note_number", number).maybeSingle();
    if (data) note = { ...data, referred_company: (data.referred as { name: string } | null)?.name ?? "" } as CreditNote;
  } else {
    const { data } = await supabase.rpc("get_my_credit_note", { p_number: number });
    note = (data as CreditNote | null) ?? null;
  }
  if (!note) return new NextResponse("Not found.", { status: 404 });
  const pdf = await creditNotePdf(note);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Bionostix-credit-note-${number.replace(/[^0-9A-Za-z-]/g, "")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
