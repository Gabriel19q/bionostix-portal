import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { displayDate } from "@/lib/format";
import { SubmitButton } from "@/components/submit-button";
import { savePayoutDetailsAction } from "./actions";
import { ShareButtons } from "./share-buttons";

// Same rule as the email links: a Netlify preview links to itself, otherwise the live portal
const SITE = process.env.PREVIEW_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://portal.bionostix-germany.de";

type Referrals = {
  code: string;
  payout_details: { account_holder: string | null; iban_last4: string; bic: string | null } | null;
  referrals: {
    company: string; registered_at: string; approved: boolean; first_transaction: boolean;
    reward_eur: number | null; credit_note_number: string | null; paid_out_at: string | null;
  }[];
} | null;

const eur = (v: number) => `EUR ${Number(v).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;

// Status the referrer sees (decision 17.12.2026): no order value, the amount only once the reward is ready
function status(r: NonNullable<Referrals>["referrals"][number]) {
  if (r.paid_out_at) return `Reward ${eur(r.reward_eur ?? 0)} paid out`;
  if (r.credit_note_number) return `Reward ${eur(r.reward_eur ?? 0)}: credit note issued`;
  if (r.reward_eur) return `Reward ${eur(r.reward_eur)} ready for payout`;
  if (r.first_transaction) return "First transaction completed";
  if (r.approved) return "Approved";
  return "Registered, in review";
}

// "Refer a partner" (17.12.2026): personal referral link, ways to share it, referred companies, bank account for payouts
export default async function ReferPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string }> }) {
  const { saved, error } = await searchParams;
  const { supabase, user, profile, account } = await getSession();
  if (!user) redirect("/login");
  if (profile?.role === "admin") redirect("/admin/referrals");
  if (!account?.company || account.company.status !== "approved") redirect("/portal");

  const { data } = await supabase.rpc("get_my_referrals");
  const ref = data as Referrals;
  if (!ref) redirect("/portal");
  const link = `${SITE}/signup?ref=${ref.code}`;
  const needsBank = ref.referrals.some((r) => r.reward_eur && !r.credit_note_number) && !ref.payout_details;
  const showBank = needsBank || ref.payout_details || ref.referrals.some((r) => r.reward_eur);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <section className="card space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Refer a business partner and earn up to €5,000*</h1>
          <p className="mt-2 text-sm text-slate-600">
            Do you know a wholesaler, importer or manufacturer that should be on the partner portal? Send them your personal
            link. When they register with it and complete their first transaction, you receive a reward.
          </p>
        </div>
        <ShareButtons link={link} company={account.company.name} />
        <p className="text-sm text-slate-600">
          Your referral code: <strong className="font-mono">{ref.code}</strong>. Your partner can also enter it when
          registering.
        </p>
        <p className="text-xs text-slate-500">
          * Reward depends on the value of the referred company’s first completed transaction.
          See <Link href="/referral-terms" target="_blank" className="text-brand-600 underline">Referral terms</Link>.
        </p>
      </section>

      <section className="card space-y-3">
        <h2 className="font-bold">Your referrals</h2>
        {ref.referrals.length === 0 ? (
          <p className="text-sm text-slate-600">No company has registered with your link yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {ref.referrals.map((r) => (
              <li key={`${r.company}-${r.registered_at}`} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="font-bold">{r.company}</p>
                  <p className="text-xs text-slate-500">Registered {displayDate(r.registered_at)}</p>
                </div>
                <div className="text-right">
                  <p>{status(r)}</p>
                  {r.credit_note_number && (
                    <a href={`/portal/refer/credit-note/${encodeURIComponent(r.credit_note_number)}`} target="_blank"
                      className="text-xs text-brand-600 underline">Credit note {r.credit_note_number} (PDF)</a>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {showBank && (
        <section id="payout" className="card scroll-mt-6 space-y-4">
          <div>
            <h2 className="font-bold">Bank account for payouts</h2>
            <p className="text-sm text-slate-600">
              We settle rewards by credit note and transfer them to this account.
            </p>
          </div>
          {needsBank && <p className="rounded-md bg-sand px-4 py-3 text-sm">Please enter your bank account so we can pay out your reward.</p>}
          {saved && <p className="text-sm text-success">Bank account saved.</p>}
          {error && <p className="text-sm text-danger">{error}</p>}
          {ref.payout_details && (
            <p className="text-sm">
              Current account: {ref.payout_details.account_holder}, IBAN ending in <strong>{ref.payout_details.iban_last4}</strong>
              {ref.payout_details.bic ? `, BIC ${ref.payout_details.bic}` : ""}
            </p>
          )}
          <form action={savePayoutDetailsAction} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <label className="label" htmlFor="holder">Account holder <span className="text-danger">*</span></label>
              <input id="holder" name="holder" className="input" required maxLength={140}
                defaultValue={ref.payout_details?.account_holder ?? account.company.name} />
            </div>
            <div>
              <label className="label" htmlFor="iban">IBAN <span className="text-danger">*</span></label>
              <input id="iban" name="iban" className="input font-mono" required maxLength={50} autoComplete="off" />
            </div>
            <div>
              <label className="label" htmlFor="bic">BIC</label>
              <input id="bic" name="bic" className="input font-mono" maxLength={20} autoComplete="off" />
            </div>
            <div className="md:col-span-2">
              <SubmitButton>{ref.payout_details ? "Replace bank account" : "Save bank account"}</SubmitButton>
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
