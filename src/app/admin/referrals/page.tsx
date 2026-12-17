import Link from "next/link";
import { getSession } from "@/lib/session";
import { displayDate } from "@/lib/format";
import { SubmitButton } from "@/components/submit-button";
import { commissionReceivedAction, createCreditNoteAction, paidOutAction, setReferrerAction } from "./actions";

type Row = {
  referred_id: string; referred: string; referred_country: string; referred_status: string; referred_at: string;
  referrer_id: string; referrer: string; referrer_country: string; referrer_vat_id: string | null;
  referrer_is_seller: boolean; payout_details: boolean;
  first_order: { id: string; number: string; value: number; accepted_at: string; reward: number } | null;
  reward: {
    reward_eur: number; order_number: string; order_value: number; commission_received_at: string;
    credit_note_number: string | null; credit_note_date: string | null; vat_mode: string | null; total_eur: number | null;
    payout_method: "transfer" | "offset" | null; paid_out_at: string | null;
  } | null;
};

const eur = (v: number | null | undefined) => `EUR ${Number(v ?? 0).toLocaleString("de-DE", { minimumFractionDigits: 2 })}`;

function stage(r: Row) {
  if (r.reward?.paid_out_at) return { label: "Paid out", tone: "text-success" };
  if (r.reward?.credit_note_number) return { label: "Credit note issued – pay out", tone: "text-brand-600" };
  if (r.reward) return { label: "Reward ready – issue credit note", tone: "text-brand-600" };
  if (r.first_order && r.first_order.reward > 0) return { label: "First transaction – waiting for the commission", tone: "text-slate-900" };
  if (r.first_order) return { label: "First transaction below EUR 1,000 – no reward", tone: "text-slate-500" };
  if (r.referred_status === "approved") return { label: "Approved, no transaction yet", tone: "text-slate-500" };
  return { label: `Registration ${r.referred_status}`, tone: "text-slate-500" };
}

// Referral programme (17.12.2026): who referred whom, first transaction, reward, credit note and payout
export default async function AdminReferralsPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const { supabase } = await getSession();
  const { data } = await supabase.rpc("admin_list_referrals");
  const rows = (data ?? []) as Row[];
  const open = rows.filter((r) => r.reward && !r.reward.paid_out_at).length;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Referrals</h1>
        <p className="text-sm text-slate-600">
          Companies that registered with a referral code. Steps: first transaction → commission received (the referrer is
          informed) → credit note (sent to the referrer as PDF) → transfer or offset → paid out.
          See the <Link href="/referral-terms" className="text-brand-600 underline">referral terms</Link>.
        </p>
        {open > 0 && <p className="mt-2 text-sm font-bold">{open} reward(s) not paid out yet.</p>}
      </div>
      {saved && <p className="text-sm text-success">{saved}</p>}
      {error && <p className="text-sm text-danger">{error}</p>}

      {rows.length === 0 ? (
        <p className="card text-sm text-slate-600">No company has registered with a referral code yet.</p>
      ) : (
        <ul className="space-y-4">
          {rows.map((r) => {
            const s = stage(r);
            return (
              <li key={r.referred_id} className="card space-y-3 text-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-bold">
                      <Link href={`/admin?open=${r.referred_id}#company-${r.referred_id}`} className="text-brand-600 underline">{r.referred}</Link>
                      <span className="font-normal text-slate-600"> ({r.referred_country})</span>
                    </p>
                    <p className="text-slate-600">
                      referred by <Link href={`/admin?open=${r.referrer_id}#company-${r.referrer_id}`} className="underline">{r.referrer}</Link>
                      {" "}({r.referrer_country}) · registered {displayDate(r.referred_at)}
                    </p>
                  </div>
                  <p className={`font-bold ${s.tone}`}>{s.label}</p>
                </div>

                {r.first_order && (
                  <p>
                    First transaction: <Link href={`/admin/requests/${r.first_order.id}`} className="text-brand-600 underline">{r.first_order.number}</Link>
                    {" "}on {displayDate(r.first_order.accepted_at)}, net {eur(r.first_order.value)} → reward <strong>{eur(r.first_order.reward)}</strong>
                  </p>
                )}
                {r.reward?.credit_note_number && (
                  <p>
                    Credit note <a href={`/portal/refer/credit-note/${encodeURIComponent(r.reward.credit_note_number)}`} target="_blank"
                      className="text-brand-600 underline">{r.reward.credit_note_number}</a> of {displayDate(r.reward.credit_note_date)}:
                    {" "}{eur(r.reward.total_eur)} ({r.reward.vat_mode === "de_vat" ? "incl. 19 % VAT" : "reverse charge"}),
                    {" "}{r.reward.payout_method === "offset" ? "offset against commission" : "bank transfer"}
                    {r.reward.paid_out_at ? `, paid out ${displayDate(r.reward.paid_out_at)}` : ""}
                  </p>
                )}

                <div className="flex flex-wrap items-end gap-3">
                  {!r.reward && r.first_order && r.first_order.reward > 0 && (
                    <form action={commissionReceivedAction}>
                      <input type="hidden" name="referred_id" value={r.referred_id} />
                      <SubmitButton className="btn-primary" pendingText="Saving…">Commission received</SubmitButton>
                    </form>
                  )}
                  {r.reward && !r.reward.credit_note_number && (
                    <form action={createCreditNoteAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="referred_id" value={r.referred_id} />
                      <select name="method" className="input w-auto" defaultValue="transfer" aria-label="Payout method">
                        <option value="transfer" disabled={!r.payout_details}>
                          Bank transfer{r.payout_details ? "" : " (bank account missing)"}
                        </option>
                        {r.referrer_is_seller && <option value="offset">Offset against commission</option>}
                      </select>
                      <SubmitButton className="btn-primary" pendingText="Issuing…">Issue credit note</SubmitButton>
                    </form>
                  )}
                  {r.reward?.credit_note_number && !r.reward.paid_out_at && (
                    <form action={paidOutAction}>
                      <input type="hidden" name="referred_id" value={r.referred_id} />
                      <SubmitButton className="btn-primary" pendingText="Saving…">Mark as paid out</SubmitButton>
                    </form>
                  )}
                  {!r.reward && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-slate-600">Change referrer</summary>
                      <form action={setReferrerAction} className="mt-2 flex flex-wrap items-end gap-2">
                        <input type="hidden" name="company_id" value={r.referred_id} />
                        <input name="code" className="input w-40 font-mono uppercase" placeholder="Referral code" aria-label="Referral code" />
                        <SubmitButton className="btn-secondary" pendingText="Saving…">Save (empty = remove)</SubmitButton>
                      </form>
                    </details>
                  )}
                </div>
                {!r.reward && (
                  <p className="text-xs text-slate-500">
                    Before releasing: same group as the referrer? First transaction within 12 months after approval?
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
