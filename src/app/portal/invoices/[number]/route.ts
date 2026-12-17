import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { invoicePdf, type Invoice } from "@/lib/invoice-pdf";
import { loadInvoice } from "@/lib/invoices";

// Invoice as PDF: the own company's (get_my_invoice checks it) or any for admins
export async function GET(_req: Request, { params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const { supabase, user, profile } = await getSession();
  if (!user) return new NextResponse("Please sign in.", { status: 401 });
  let inv: Invoice | null = null;
  if (profile?.role === "admin") inv = await loadInvoice(supabase, { number });
  else {
    const { data } = await supabase.rpc("get_my_invoice", { p_number: number });
    inv = (data as Invoice | null) ?? null;
  }
  if (!inv) return new NextResponse("Not found.", { status: 404 });
  const pdf = await invoicePdf(inv);
  return new NextResponse(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Bionostix-invoice-${number.replace(/[^0-9A-Za-z-]/g, "")}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
}
