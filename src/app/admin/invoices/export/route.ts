import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { getSession } from "@/lib/session";

type Row = {
  number: string; kind: string; invoice_date: string; due_date: string | null; company: string; net_eur: number;
  vat_mode: string; vat_eur: number; total_eur: number; paid_at: string | null; cancelled_at: string | null;
  cancels_number: string | null; customer: { country: string; vat_id: string | null }; details: { order_number: string; commission_pct: number };
};

// Monthly export for the tax adviser: sheet "Invoices" (commission and cancellation invoices) and sheet
// "Credit notes" (referral rewards). PDFs: download each from the list.
export async function GET(req: Request) {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "admin") return new NextResponse("Admins only.", { status: 403 });
  const month = new URL(req.url).searchParams.get("month") ?? "";
  const valid = /^\d{4}-\d{2}$/.test(month);
  const { data, error } = await supabase.rpc("admin_list_invoices", { p_month: valid ? `${month}-01` : null });
  if (error) return new NextResponse(error.message, { status: 500 });
  const rows = ((data ?? []) as Row[]).slice().reverse().map((r) => ({
    "Invoice number": r.number,
    Type: r.kind === "cancellation" ? `Cancellation of ${r.cancels_number ?? ""}` : "Commission",
    "Invoice date": r.invoice_date,
    "Due date": r.due_date ?? "",
    Customer: r.company,
    Country: r.customer?.country ?? "",
    "VAT ID": r.customer?.vat_id ?? "",
    Order: r.details?.order_number ?? "",
    "Commission %": Number(r.details?.commission_pct ?? 0),
    "Net (EUR)": Number(r.net_eur),
    VAT: r.vat_mode === "de_vat" ? "19 %" : r.vat_mode === "reverse_charge" ? "Reverse charge" : "Not taxable",
    "VAT (EUR)": Number(r.vat_eur),
    "Total (EUR)": Number(r.total_eur),
    Paid: r.paid_at ? r.paid_at.slice(0, 10) : "",
    Cancelled: r.cancelled_at ? r.cancelled_at.slice(0, 10) : "",
  }));
  // Credit notes for referral rewards (incoming self-billed invoices) of the same month
  let cn = supabase.from("referral_rewards")
    .select("credit_note_number, credit_note_date, reward_eur, vat_mode, vat_eur, total_eur, payout_method, paid_out_at, supplier")
    .not("credit_note_number", "is", null).order("credit_note_date");
  if (valid) {
    const [y, mo] = month.split("-").map(Number);
    const next = mo === 12 ? `${y + 1}-01-01` : `${y}-${String(mo + 1).padStart(2, "0")}-01`;
    cn = cn.gte("credit_note_date", `${month}-01`).lt("credit_note_date", next);
  }
  const { data: notes } = await cn;
  const noteRows = ((notes ?? []) as { credit_note_number: string; credit_note_date: string; reward_eur: number; vat_mode: string;
    vat_eur: number; total_eur: number; payout_method: string; paid_out_at: string | null;
    supplier: { name: string; country: string; vat_id: string | null } | null }[]).map((n) => ({
    "Credit note number": n.credit_note_number,
    Date: n.credit_note_date,
    "Referrer (supplier)": n.supplier?.name ?? "",
    Country: n.supplier?.country ?? "",
    "VAT ID": n.supplier?.vat_id ?? "",
    "Net (EUR)": Number(n.reward_eur),
    VAT: n.vat_mode === "de_vat" ? "19 %" : "Reverse charge",
    "VAT (EUR)": Number(n.vat_eur),
    "Total (EUR)": Number(n.total_eur),
    Payout: n.payout_method === "offset" ? "Offset" : "Transfer",
    "Paid out": n.paid_out_at ? n.paid_out_at.slice(0, 10) : "",
  }));
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rows), "Invoices");
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(noteRows), "Credit notes");
  const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="Bionostix-invoices-${valid ? month : "all"}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
