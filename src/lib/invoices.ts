import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { emails, sendEmail } from "@/lib/email";
import { money, date } from "@/lib/credit-note-pdf";
import { createAdminClient } from "@/lib/supabase/admin";
import { bankDetails, invoicePdf, type Invoice } from "@/lib/invoice-pdf";

type InvoiceRow = Invoice & { id: string; company_id: string; cancels_invoice_id: string | null; emailed_at: string | null };

const VAT_TEXT: Record<Invoice["vat_mode"], string> = {
  de_vat: "19 %",
  reverse_charge: "reverse charge (0 %)",
  not_taxable: "not taxable in Germany (0 %)",
};

// Loads an invoice with a client that may read the invoices table (admin session or service role)
export async function loadInvoice(db: SupabaseClient, where: { id?: string; orderId?: string; number?: string }) {
  let q = db.from("invoices").select("*");
  if (where.id) q = q.eq("id", where.id);
  else if (where.orderId) q = q.eq("order_id", where.orderId).eq("kind", "commission");
  else if (where.number) q = q.eq("number", where.number);
  else return null;
  const { data } = await q.maybeSingle();
  if (!data) return null;
  const row = data as InvoiceRow;
  if (row.cancels_invoice_id) {
    const { data: c } = await db.from("invoices").select("number").eq("id", row.cancels_invoice_id).maybeSingle();
    row.cancels_number = (c as { number: string } | null)?.number ?? null;
  }
  return row;
}

// Sends the invoice (commission or cancellation) as PDF to all users of the seller's company
export async function emailInvoice(db: SupabaseClient, inv: InvoiceRow) {
  const { data: users } = await db.from("profiles").select("email").eq("company_id", inv.company_id);
  const to = ((users ?? []) as { email: string | null }[]).map((u) => u.email).filter((e): e is string => !!e);
  if (to.length === 0) return;
  const pdf = await invoicePdf(inv);
  const d = inv.details;
  const bank = bankDetails();
  const mail = inv.kind === "cancellation"
    ? emails.cancellationInvoice(inv.number, inv.cancels_number ?? "", d.order_number)
    : emails.commissionInvoice({
        number: inv.number, orderNumber: d.order_number, product: d.product ?? "product", date: date(inv.invoice_date),
        orderValue: `EUR ${money(d.order_value)}`, pct: String(Number(d.commission_pct)), commission: `EUR ${money(inv.net_eur)}`,
        vat: VAT_TEXT[inv.vat_mode], total: `EUR ${money(inv.total_eur)}`, due: inv.due_date ? date(inv.due_date) : "–",
        holder: bank.holder, iban: bank.iban, bic: bank.bic,
      });
  await sendEmail({
    to,
    ...mail,
    attachments: [{ filename: `Bionostix-invoice-${inv.number}.pdf`, content: pdf, contentType: "application/pdf" }],
  });
  // Only the service role may write the invoices table
  await createAdminClient()?.from("invoices").update({ emailed_at: new Date().toISOString() }).eq("id", inv.id);
}
