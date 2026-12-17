import Link from "next/link";
import { getSession } from "@/lib/session";
import { displayDate } from "@/lib/format";
import { SubmitButton } from "@/components/submit-button";
import { cancelInvoiceAction, issueInvoiceAction, markPaidAction, resendInvoiceAction } from "./actions";

type Inv = {
  id: string; number: string; kind: "commission" | "cancellation"; invoice_date: string; due_date: string | null;
  company: string; net_eur: number; vat_mode: string; vat_eur: number; total_eur: number; paid_at: string | null;
  cancelled_at: string | null; emailed_at: string | null; cancels_number: string | null; details: { order_number: string };
};
type Missing = { id: string; number: string; seller: string; accepted_at: string; commission_eur: number };

const eur = (v: number) => `EUR ${Number(v).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const VAT: Record<string, string> = { de_vat: "19 %", reverse_charge: "Reverse charge", not_taxable: "Not taxable" };

// Invoices (17.12.2026): commission invoices issued at acceptance, paid / cancel, monthly export for the tax adviser
export default async function AdminInvoicesPage({ searchParams }: { searchParams: Promise<{ month?: string; saved?: string; error?: string }> }) {
  const { month: m, saved, error } = await searchParams;
  const month = m === "all" || /^\d{4}-\d{2}$/.test(m ?? "") ? m! : new Date().toISOString().slice(0, 7);
  const { supabase } = await getSession();
  const [{ data }, { data: missingData }] = await Promise.all([
    supabase.rpc("admin_list_invoices", { p_month: month === "all" ? null : `${month}-01` }),
    supabase.rpc("admin_orders_without_invoice"),
  ]);
  const rows = (data ?? []) as Inv[];
  const missing = (missingData ?? []) as Missing[];
  const open = rows.filter((r) => r.kind === "commission" && !r.paid_at && !r.cancelled_at);
  const today = new Date().toISOString().slice(0, 10);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(); d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - i);
    return d.toISOString().slice(0, 7);
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Invoices</h1>
        <p className="text-sm text-slate-600">
          Commission invoices are issued automatically when an order is accepted and sent to the seller as PDF (due in 14 days).
          An invoice cannot be changed: cancel it with a cancellation invoice. Credit notes for referral rewards are under{" "}
          <Link href="/admin/referrals" className="text-brand-600 underline">Referrals</Link>.
        </p>
      </div>
      {saved && <p className="text-sm text-success">{saved}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}

      <form className="flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="month">Month</label>
          <select id="month" name="month" className="input" defaultValue={month}>
            {months.map((x) => <option key={x} value={x}>{x}</option>)}
            <option value="all">All months</option>
          </select>
        </div>
        <button className="btn-secondary">Show</button>
        <a className="btn-secondary" href={`/admin/invoices/export?month=${month}`}>Export Excel for the tax adviser</a>
      </form>

      {missing.length > 0 && (
        <div className="card space-y-2 text-sm">
          <h2 className="font-bold">Accepted orders without invoice</h2>
          <p className="text-slate-600">For example orders accepted before invoices were issued automatically.</p>
          <ul className="divide-y divide-slate-100">
            {missing.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-2">
                <span>{o.number} · {o.seller} · accepted {displayDate(o.accepted_at)} · commission {eur(o.commission_eur)}</span>
                <form action={issueInvoiceAction}>
                  <input type="hidden" name="order_id" value={o.id} />
                  <input type="hidden" name="month" value={month} />
                  <SubmitButton className="btn-secondary" pendingText="Issuing…">Issue invoice and send</SubmitButton>
                </form>
              </li>
            ))}
          </ul>
        </div>
      )}

      {open.length > 0 && (
        <p className="text-sm font-bold">
          {open.length} open invoice(s), {eur(open.reduce((s, r) => s + Number(r.total_eur), 0))}
          {open.some((r) => r.due_date && r.due_date < today) && <span className="text-danger"> · some are overdue</span>}
        </p>
      )}

      {rows.length === 0 ? (
        <p className="card text-sm text-slate-600">No invoices in this month.</p>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-slate-600">
              <tr className="border-b border-slate-200">
                <th className="py-2 pr-3">Date</th><th className="py-2 pr-3">Number</th><th className="py-2 pr-3">Seller</th>
                <th className="py-2 pr-3">Order</th><th className="py-2 pr-3 text-right">Net</th><th className="py-2 pr-3">VAT</th>
                <th className="py-2 pr-3 text-right">Total</th><th className="py-2 pr-3">Status</th><th className="py-2">Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const overdue = r.kind === "commission" && !r.paid_at && !r.cancelled_at && r.due_date && r.due_date < today;
                return (
                  <tr key={r.id} className="border-b border-slate-100 align-top last:border-b-0">
                    <td className="py-2 pr-3 whitespace-nowrap">{displayDate(r.invoice_date)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      <a href={`/portal/invoices/${encodeURIComponent(r.number)}`} target="_blank" rel="noreferrer" className="font-medium text-brand-600 underline">{r.number}</a>
                      {r.kind === "cancellation" && <span className="block text-xs text-slate-500">cancels {r.cancels_number}</span>}
                    </td>
                    <td className="py-2 pr-3">{r.company}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{r.details?.order_number}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">{eur(r.net_eur)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">{VAT[r.vat_mode]}</td>
                    <td className="py-2 pr-3 text-right whitespace-nowrap">{eur(r.total_eur)}</td>
                    <td className="py-2 pr-3 whitespace-nowrap">
                      {r.kind === "cancellation" ? "Cancellation"
                        : r.cancelled_at ? "Cancelled"
                        : r.paid_at ? <span className="text-success">Paid {displayDate(r.paid_at)}</span>
                        : <span className={overdue ? "font-bold text-danger" : ""}>{overdue ? "Overdue" : "Open"} · due {r.due_date ? displayDate(r.due_date) : "–"}</span>}
                      <span className="block text-xs text-slate-500">{r.emailed_at ? `emailed ${displayDate(r.emailed_at)}` : "not emailed"}</span>
                    </td>
                    <td className="py-2">
                      <div className="flex flex-wrap gap-2">
                        {r.kind === "commission" && !r.cancelled_at && (
                          <form action={markPaidAction}>
                            <input type="hidden" name="id" value={r.id} />
                            <input type="hidden" name="month" value={month} />
                            <input type="hidden" name="paid" value={r.paid_at ? "no" : "yes"} />
                            <SubmitButton className="btn-secondary" pendingText="Saving…">{r.paid_at ? "Mark open" : "Mark paid"}</SubmitButton>
                          </form>
                        )}
                        <form action={resendInvoiceAction}>
                          <input type="hidden" name="id" value={r.id} />
                          <input type="hidden" name="month" value={month} />
                          <SubmitButton className="btn-secondary" pendingText="Sending…">Send again</SubmitButton>
                        </form>
                        {r.kind === "commission" && !r.cancelled_at && (
                          <details>
                            <summary className="cursor-pointer py-2 text-danger underline">Cancel…</summary>
                            <form action={cancelInvoiceAction} className="mt-2 space-y-2">
                              <input type="hidden" name="id" value={r.id} />
                              <input type="hidden" name="month" value={month} />
                              <p className="max-w-xs text-xs text-slate-600">Issues a cancellation invoice with its own number and sends it to the seller. This cannot be undone.</p>
                              <SubmitButton className="btn-secondary" pendingText="Cancelling…">Yes, cancel invoice {r.number}</SubmitButton>
                            </form>
                          </details>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
