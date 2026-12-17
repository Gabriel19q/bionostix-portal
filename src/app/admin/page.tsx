import Link from "next/link";
import { after } from "next/server";
import { purgeRejectedApplicants } from "@/lib/purge-rejected";
import { docLink } from "@/lib/doc-link";
import { getSession } from "@/lib/session";
import { SubmitButton } from "@/components/submit-button";
import { setReferrerAction } from "./referrals/actions";
import { CATEGORIES, CATEGORY_LABEL, DOC_KIND_LABEL, type Category, type DocKind } from "@/lib/categories";
import { COUNTRIES } from "@/lib/countries";
import {
  assignUser, createCompanyAccount, deleteCompany, saveCompanyReview, setCompanyStatus, setStandardCommission,
  addCompanyCategory, setDefaultContact,
} from "./actions";

type Approval = "applied" | "approved" | "rejected";
type Company = {
  id: string;
  name: string;
  country: string;
  address: string | null;
  vat_id: string | null;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  status: "applied" | "approved" | "suspended" | "rejected";
  wants_buy: boolean;
  wants_sell: boolean;
  buy_status: Approval | null;
  sell_status: Approval | null;
  seller_code: string | null;
  seller_description: string | null;
  commission_pct: number | null;
  eudamed_srn: string | null;
  ivdr_duties_confirmed_at: string | null;
  verified_on: string | null;
  internal_note: string | null;
  contact_rep: { name?: string; email?: string; phone?: string } | null;
  referral_code: string | null;
  referred_by: string | null;
  created_at: string;
  updated_at: string;
};
type Site = { id: string; company_id: string; country: string; address: string | null; status: Approval; licence_valid_until: string | null };
type Cat = { company_id: string; role: "buy" | "sell"; category: Category; status: Approval };
type Consent = { company_id: string | null; kind: string; version: string; accepted_at: string; confirmed_at: string | null; withdrawn_at: string | null };
type User = { id: string; email: string; full_name: string | null; company_id: string | null; created_at: string };
type Doc = { id: string; company_id: string; file_name: string; doc_type: string; kind: DocKind | null; site_id: string | null; storage_path: string };

const STATUS_ORDER = ["applied", "approved", "suspended", "rejected"] as const;
const STATUS_STYLE: Record<Company["status"], string> = {
  applied: "tag-attention",
  approved: "tag-success",
  suspended: "tag-danger",
  rejected: "tag-danger",
};
const CONSENT_LABEL: Record<string, string> = {
  terms: "Terms of use (incl. confidentiality / non-circumvention)",
  confidentiality: "Confidentiality / non-circumvention (part of terms of use)",
  buyer_terms: "Buyer terms",
  commission: "Seller terms (accepted after approval)",
  commission_rate: "Commission rate confirmed",
  newsletter: "Newsletter",
};

function daysUntil(date: string) {
  return Math.ceil((new Date(date).getTime() - Date.now()) / 86_400_000);
}
function fmt(ts: string) {
  return new Date(ts).toLocaleString("en-GB", { timeZone: "Europe/Berlin", dateStyle: "medium", timeStyle: "short" });
}

function ApprovalSelect({ name, value, id }: { name: string; value: Approval | null; id?: string }) {
  return (
    <select id={id} name={name} className="input py-1" defaultValue={value ?? "applied"}>
      <option value="applied">In review</option>
      <option value="approved">Approved</option>
      <option value="rejected">Rejected</option>
    </select>
  );
}

export default async function AdminPage({ searchParams }: { searchParams: Promise<{ saved?: string; open?: string; settings?: string; error?: string; q?: string; status?: string; role?: string }> }) {
  const { saved, open, settings, error, q, status: statusFilter, role: roleFilter } = await searchParams;
  const { supabase } = await getSession();
  // Delete rejected applicants older than 6 months (privacy policy), in the background after the page is sent
  after(() => purgeRejectedApplicants().catch((e) => console.error("[purge]", e)));

  const [{ data: companies }, { data: sites }, { data: cats }, { data: consents }, { data: docs }, { data: users },
    { data: requestCompanies }, { data: setting }, { data: repSetting }, { data: admins }] = await Promise.all([
    supabase.from("companies").select("*").order("created_at", { ascending: false }).returns<Company[]>(),
    supabase.from("company_sites").select("id, company_id, country, address, status, licence_valid_until").order("created_at").returns<Site[]>(),
    supabase.from("company_categories").select("company_id, role, category, status").returns<Cat[]>(),
    supabase.from("consents").select("company_id, kind, version, accepted_at, confirmed_at, withdrawn_at").order("accepted_at").returns<Consent[]>(),
    supabase.from("documents").select("id, company_id, file_name, doc_type, kind, site_id, storage_path")
      .not("company_id", "is", null).order("created_at").returns<Doc[]>(),
    supabase.from("profiles").select("id, email, full_name, company_id, created_at").eq("role", "customer")
      .order("created_at").returns<User[]>(),
    supabase.from("requests").select("company_id"),
    supabase.from("app_settings").select("value").eq("key", "standard_commission_pct").maybeSingle(),
    supabase.from("app_settings").select("value").eq("key", "default_contact_rep").maybeSingle(),
    supabase.from("profiles").select("id, email, full_name, company_id").eq("role", "admin").not("company_id", "is", null),
  ]);
  const defaultRep = (repSetting?.value ?? null) as { name?: string; email?: string; phone?: string } | null;
  const standardPct = setting?.value as number | undefined;
  const allUsers = users ?? [];
  // Admin accounts linked to a company are not customers, but they still block deleting it
  const adminsOf = (id: string) => (admins ?? []).filter((a) => a.company_id === id);
  const companiesWithRequests = new Set((requestCompanies ?? []).map((r) => r.company_id as string));
  const companyOptions = [...(companies ?? [])].sort((a, b) => a.name.localeCompare(b.name));
  const usersWithoutCompany = allUsers.filter((u) => !u.company_id);

  const paths = (docs ?? []).map((d) => d.storage_path);
  // Fresh link on click (see /documents/open), so it never expires while the page is open
  const urlByPath = new Map(paths.map((p) => [p, docLink(p)]));

  const sorted = [...(companies ?? [])].sort(
    (a, b) => STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status),
  );
  const openCount = sorted.filter((c) => c.status === "applied").length;
  // Filters above the list (02.12.2026): name search, status, role
  const search = (q ?? "").trim().toLowerCase();
  const shown = sorted.filter((c) =>
    (!search || c.name.toLowerCase().includes(search) || (c.seller_code ?? "").toLowerCase().includes(search)
      || (c.contact_email ?? "").toLowerCase().includes(search))
    && (!statusFilter || c.status === statusFilter)
    && (roleFilter !== "buyer" || c.wants_buy) && (roleFilter !== "seller" || c.wants_sell));
  const filtered = Boolean(search || statusFilter || roleFilter);

  return (
    <div className="space-y-6">
      {error && <p className="notice-error">{error}</p>}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Companies</h1>
          <p className="text-sm text-slate-600">
            {openCount === 0 ? "No applications waiting." : `${openCount} application(s) waiting for review.`}
          </p>
        </div>
        <form action={setStandardCommission} className="flex items-end gap-2">
          <div>
            <label className="label" htmlFor="std-pct">Guide value for seller commission (%)</label>
            <input id="std-pct" name="pct" className="input w-32" inputMode="decimal" required
              defaultValue={standardPct ?? ""} placeholder="e.g. 3" />
          </div>
          <button className="btn-secondary">Save</button>
          {settings === "commission" && <span className="text-sm font-bold text-success">✓ Saved</span>}
        </form>
      </div>

      <details className="card" open={settings === "contact"}>
        <summary className="cursor-pointer font-bold">Default contact person for customers{defaultRep?.name ? `: ${defaultRep.name}` : " (not set)"}</summary>
        <p className="mt-2 text-sm text-slate-600">Shown to customers as “Your contact at Bionostix”, unless a company has its own contact person below.</p>
        <form action={setDefaultContact} className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_1fr_auto] md:items-end">
          <div><label className="label" htmlFor="rep-name">Name</label><input id="rep-name" name="name" className="input" defaultValue={defaultRep?.name ?? ""} /></div>
          <div><label className="label" htmlFor="rep-email">Email</label><input id="rep-email" name="email" type="email" className="input" defaultValue={defaultRep?.email ?? ""} /></div>
          <div><label className="label" htmlFor="rep-phone">Phone</label><input id="rep-phone" name="phone" className="input" defaultValue={defaultRep?.phone ?? ""} /></div>
          <button className="btn-secondary">Save</button>
        </form>
        {settings === "contact" && <p className="mt-2 text-sm font-bold text-success">✓ Saved. Customers now see this contact person.</p>}
      </details>

      <details className="card">
        <summary className="cursor-pointer font-bold">Create a company account (e.g. Bionostix or Sanicura as seller)</summary>
        <form action={createCompanyAccount} className="mt-4 grid gap-3 md:grid-cols-2">
          <div>
            <label className="label" htmlFor="new-name">Company name</label>
            <input id="new-name" name="name" className="input" required />
          </div>
          <div>
            <label className="label" htmlFor="new-country">Country</label>
            <select id="new-country" name="country" className="input" required defaultValue="Germany">
              {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div className="flex gap-4 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" name="wants_buy" /> Buyer</label>
            <label className="flex items-center gap-2"><input type="checkbox" name="wants_sell" defaultChecked /> Seller</label>
          </div>
          <div className="flex flex-wrap gap-4 text-sm">
            {CATEGORIES.map((c) => (
              <label key={c.value} className="flex items-center gap-2">
                <input type="checkbox" name="categories" value={c.value} defaultChecked={c.value === "pharma"} /> {c.label}
              </label>
            ))}
          </div>
          <p className="text-xs text-slate-500 md:col-span-2">
            The account is created as approved. Users register themselves and are then added with “Move”.
          </p>
          <div><button className="btn-primary">Create</button></div>
        </form>
      </details>

      {usersWithoutCompany.length > 0 && (
        <div className="card space-y-2">
          <h2 className="font-bold">Registered, no company yet</h2>
          <p className="text-sm text-slate-600">
            These users confirmed their email but have not entered company details. If one belongs to an existing
            company, assign them here.
          </p>
          {usersWithoutCompany.map((u) => (
            <UserRow key={u.id} user={u} companies={companyOptions} />
          ))}
        </div>
      )}

      <form method="get" action="/admin" className="card flex flex-wrap items-end gap-3 py-3">
        <div className="min-w-48 flex-1">
          <label className="label" htmlFor="f-q">Search</label>
          <input id="f-q" name="q" className="input min-h-9 py-1 text-sm" defaultValue={q ?? ""} placeholder="Company, number (#12345) or email" />
        </div>
        <div>
          <label className="label" htmlFor="f-status">Status</label>
          <select id="f-status" name="status" className="input min-h-9 w-48 py-1 text-sm" defaultValue={statusFilter ?? ""}>
            <option value="">All ({sorted.length})</option>
            {STATUS_ORDER.map((st) => (
              <option key={st} value={st}>{st[0].toUpperCase() + st.slice(1)} ({sorted.filter((c) => c.status === st).length})</option>
            ))}
          </select>
        </div>
        <div>
          <label className="label" htmlFor="f-role">Role</label>
          <select id="f-role" name="role" className="input min-h-9 w-36 py-1 text-sm" defaultValue={roleFilter ?? ""}>
            <option value="">All</option>
            <option value="buyer">Buyer</option>
            <option value="seller">Seller</option>
          </select>
        </div>
        <button className="btn-primary min-h-9 py-1">Filter</button>
        {filtered && <Link href="/admin" className="self-center text-sm text-brand-600 underline">Reset</Link>}
        {filtered && <p className="w-full text-xs text-slate-500">{shown.length} of {sorted.length} companies shown.</p>}
      </form>

      {sorted.length === 0 && <div className="card text-sm text-slate-600">No companies yet.</div>}
      {sorted.length > 0 && shown.length === 0 && <div className="card text-sm text-slate-600">No company matches the filter.</div>}

      {shown.map((c) => {
        const companySites = (sites ?? []).filter((s) => s.company_id === c.id);
        const companyCats = (cats ?? []).filter((k) => k.company_id === c.id);
        const companyDocs = (docs ?? []).filter((d) => d.company_id === c.id);
        const companyConsents = (consents ?? []).filter((k) => k.company_id === c.id);
        const siteName = (id: string | null) => companySites.find((s) => s.id === id)?.country;
        const soonest = companySites.filter((s) => s.status === "approved" && s.licence_valid_until)
          .map((s) => s.licence_valid_until!).sort()[0];
        const expiresIn = soonest ? daysUntil(soonest) : null;
        return (
          <details key={c.id} id={`company-${c.id}`} open={c.status === "applied" || saved === c.id || open === c.id}
            className="card group scroll-mt-6 py-3">
            <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-2 [&::-webkit-details-marker]:hidden">
              <span className="flex min-w-0 items-center gap-2">
                <span aria-hidden className="text-slate-500 transition-transform group-open:rotate-90">▶</span>
                <span className="font-bold">{c.name}</span>
                <span className="text-sm text-slate-600">
                  {[c.seller_code, c.wants_buy && "Buyer", c.wants_sell && "Seller", c.country].filter(Boolean).join(" · ")}
                </span>
              </span>
              <span className="flex items-center gap-2">
                {expiresIn !== null && expiresIn <= 30 && (
                  <span className={`text-xs font-bold ${expiresIn < 0 ? "text-danger" : "mark-attention"}`}>
                    {expiresIn < 0 ? "Licence expired" : `Licence expires in ${expiresIn} days`}
                  </span>
                )}
                <span className={`capitalize ${STATUS_STYLE[c.status]}`}>{c.status}</span>
              </span>
            </summary>
            <div className="mt-3 space-y-4 border-t border-slate-100 pt-3 text-sm [&_.input]:h-9 [&_.input]:min-h-9 [&_.input]:py-1 [&_.input]:text-sm [&_.label]:text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm text-slate-600">
                  {[c.address, c.vat_id && `VAT ${c.vat_id}`].filter(Boolean).join(" · ") || "No address yet"}
                </p>
                <p className="text-sm text-slate-600">
                  {c.contact_name} · {c.contact_email}
                  {c.contact_phone ? ` · ${c.contact_phone}` : ""}
                </p>
                {/* Referral programme (17.12.2026) */}
                <p className="text-sm text-slate-600">
                  {c.referred_by
                    ? <>Referred by <strong>{(companies ?? []).find((x) => x.id === c.referred_by)?.name ?? "unknown"}</strong> (<Link href="/admin/referrals" className="underline">Referrals</Link>)</>
                    : "Not referred"}
                  {c.referral_code ? ` · Own referral code ${c.referral_code}` : ""}
                </p>
                {!c.referred_by && (
                  <details className="text-xs">
                    <summary className="cursor-pointer text-slate-600">Add referrer (code forgotten at registration)</summary>
                    <form action={setReferrerAction} className="mt-2 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="company_id" value={c.id} />
                      <input name="code" required className="input w-40 font-mono uppercase" placeholder="Referral code" aria-label="Referral code of the referrer" />
                      <SubmitButton className="btn-secondary" pendingText="Saving…">Save</SubmitButton>
                    </form>
                  </details>
                )}
              </div>
            </div>

            {/* key: after saving, the form is rebuilt with the saved values (otherwise the browser resets it to the old ones) */}
            <form key={`${c.id}-${c.updated_at}`} action={saveCompanyReview} className="space-y-4">
              <input type="hidden" name="company_id" value={c.id} />

              <div>
                <h3 className="mb-1 text-sm font-medium">Categories</h3>
                <p className="mb-2 text-xs text-slate-500">The company sees and trades only in the categories approved here. Buyer or seller access starts with the first approved category.</p>
                {/* Buy on the left, sell on the right (02.12.2026) */}
                <div className="grid gap-4 md:grid-cols-2">
                  {(["buy", "sell"] as const).map((r) => (
                    <div key={r} className="space-y-2">
                      <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">{r === "buy" ? "Buy" : "Sell"}</p>
                      {companyCats.filter((k) => k.role === r).map((k) => (
                        <div key={k.category} className="flex items-center justify-between gap-3 text-sm">
                          <span>{CATEGORY_LABEL[k.category]}</span>
                          <div className="w-40 shrink-0"><ApprovalSelect name={`cat:${k.role}:${k.category}`} value={k.status} /></div>
                        </div>
                      ))}
                      {companyCats.every((k) => k.role !== r) && (
                        <p className="text-sm text-slate-500">{(r === "buy" ? c.wants_buy : c.wants_sell) ? "No categories yet." : r === "buy" ? "Not a buyer." : "Not a seller."}</p>
                      )}
                    </div>
                  ))}
                </div>
                {(() => {
                  const roles = [c.wants_buy && "buy", c.wants_sell && "sell"].filter(Boolean) as ("buy" | "sell")[];
                  const missing = roles.map((r) => ({ r, cats: CATEGORIES.filter((cat) => !companyCats.some((k) => k.role === r && k.category === cat.value)) }))
                    .filter((g) => g.cats.length > 0);
                  if (missing.length === 0) return null;
                  return (
                    <div className="mt-3 flex flex-wrap items-end gap-2 text-sm">
                      <select name="add_category" className="input w-72 py-1" aria-label="Category to add" defaultValue="">
                        <option value="" disabled>Add category…</option>
                        {missing.map((g) => (
                          <optgroup key={g.r} label={g.r === "buy" ? "Buy" : "Sell"}>
                            {g.cats.map((cat) => <option key={cat.value} value={`${g.r}:${cat.value}`}>{g.r === "buy" ? "Buy" : "Sell"}: {cat.label}</option>)}
                          </optgroup>
                        ))}
                      </select>
                      <button formAction={addCompanyCategory} className="btn-secondary h-9 min-h-9 px-3 py-0 text-sm">+ Add and approve</button>
                      <span className="text-xs text-slate-500">Also saves the other changes in this form.</span>
                    </div>
                  );
                })()}
              </div>

              <div>
                <h3 className="mb-1 text-sm font-medium">Location and licence</h3>
                <div className="space-y-2">
                  {companySites.map((s) => (
                    <div key={s.id} className="grid items-end gap-2 text-sm md:grid-cols-[1fr_10rem_10rem]">
                      <span className="self-center md:pt-5">{s.country}{s.address ? ` · ${s.address}` : ""}</span>
                      <div>
                        <label className="label text-xs" htmlFor={`site-status-${s.id}`}>Licence status</label>
                        <ApprovalSelect id={`site-status-${s.id}`} name={`site_status:${s.id}`} value={s.status} />
                      </div>
                      <div>
                        <label className="label text-xs" htmlFor={`site-valid-${s.id}`}>Licence valid until</label>
                        <input id={`site-valid-${s.id}`} type="date" name={`site_valid:${s.id}`} className="input py-1"
                          defaultValue={s.licence_valid_until ?? ""} />
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-1 text-xs text-slate-500">Enter the expiry date shown on the licence. EU licences: EudraGMDP (eudragmdp.ema.europa.eu).</p>
              </div>

              <div>
                <h3 className="mb-1 text-sm font-medium">Uploaded licences</h3>
                {companyDocs.length === 0 ? (
                  <p className="notice-attention">No documents uploaded.</p>
                ) : (
                  <ul className="text-sm">
                    {companyDocs.map((d) => (
                      <li key={d.id}>
                        <a href={urlByPath.get(d.storage_path) ?? "#"} target="_blank" rel="noreferrer" className="text-brand-600 underline">
                          {d.file_name}
                        </a>{" "}
                        <span className="text-slate-500">
                          ({d.kind ? DOC_KIND_LABEL[d.kind] : d.doc_type}{siteName(d.site_id) ? ` · ${siteName(d.site_id)}` : ""})
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {c.wants_sell && (
                <div className="grid gap-4 md:grid-cols-[1fr_12rem]">
                  <p className="self-end text-xs text-slate-500">
                    {c.eudamed_srn ? `EUDAMED SRN ${c.eudamed_srn}. ` : ""}
                    {c.ivdr_duties_confirmed_at ? `IVDR distributor obligations confirmed on ${fmt(c.ivdr_duties_confirmed_at)}.` : ""}
                  </p>
                  <div>
                    <label className="label" htmlFor={`pct-${c.id}`}>Commission (%)</label>
                    <input id={`pct-${c.id}`} name="commission_pct" className="input" inputMode="decimal"
                      defaultValue={c.commission_pct ?? ""} placeholder={standardPct !== undefined ? `e.g. ${standardPct}` : "e.g. 3"} />
                    <p className="mt-1 text-xs text-slate-500">As agreed with the seller. Required to approve selling; the seller confirms it at sign-in.</p>
                  </div>
                </div>
              )}

              <div>
                <h3 className="mb-1 text-sm font-medium">Contact person at Bionostix (optional, otherwise the default)</h3>
                <div className="grid gap-2 md:grid-cols-3">
                  <input name="rep_name" className="input py-1" aria-label="Contact name" placeholder={defaultRep?.name ? `Default: ${defaultRep.name}` : "Name"} defaultValue={c.contact_rep?.name ?? ""} />
                  <input name="rep_email" type="email" className="input py-1" aria-label="Contact email" placeholder="Email" defaultValue={c.contact_rep?.email ?? ""} />
                  <input name="rep_phone" className="input py-1" aria-label="Contact phone" placeholder="Phone" defaultValue={c.contact_rep?.phone ?? ""} />
                </div>
              </div>

              <div>
                <label className="label" htmlFor={`note-${c.id}`}>Internal note</label>
                <input id={`note-${c.id}`} name="internal_note" className="input" defaultValue={c.internal_note ?? ""} />
              </div>

              <div className="flex flex-wrap gap-2">
                <button className="btn-primary">Save review</button>
                {saved === c.id && <span className="self-center text-sm font-bold text-success">✓ Saved</span>}
                {c.status === "approved" && <button form={`status-${c.id}`} className="btn-secondary">Suspend</button>}
                {c.status === "suspended" && <button form={`status-${c.id}`} className="btn-secondary">Reactivate (back to review)</button>}
              </div>
            </form>

            <form id={`status-${c.id}`} action={setCompanyStatus} hidden>
              <input type="hidden" name="company_id" value={c.id} />
              <input type="hidden" name="status" value={c.status === "approved" ? "suspended" : "applied"} />
            </form>

            {companyConsents.length > 0 && (
              <div className="border-t border-slate-100 pt-3">
                <h3 className="mb-1 text-sm font-medium">Agreements accepted</h3>
                <ul className="text-xs text-slate-600">
                  {/* Confidentiality is part of the terms of use: still stored as its own consent, not listed twice */}
                  {companyConsents.filter((k) => k.kind !== "confidentiality").map((k, i) => (
                    <li key={i}>
                      {CONSENT_LABEL[k.kind] ?? k.kind} · version {k.version} · {fmt(k.accepted_at)}
                      {k.kind === "newsletter" && (k.withdrawn_at ? " · withdrawn" : k.confirmed_at ? ` · confirmed ${fmt(k.confirmed_at)}` : " · not yet confirmed")}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1 border-t border-slate-100 pt-3">
              <h3 className="text-sm font-medium">Users</h3>
              {adminsOf(c.id).map((a) => (
                <p key={a.id} className="text-sm">{a.full_name || a.email} <span className="text-xs text-slate-500">· Bionostix admin account</span></p>
              ))}
              {allUsers.filter((u) => u.company_id === c.id).length === 0 && adminsOf(c.id).length === 0 && (
                <p className="text-sm text-slate-500">No users.</p>
              )}
              {allUsers.filter((u) => u.company_id === c.id).map((u) => (
                <UserRow key={u.id} user={u} companies={companyOptions} />
              ))}
            </div>
            {allUsers.every((u) => u.company_id !== c.id) && adminsOf(c.id).length === 0 && !companiesWithRequests.has(c.id) && (
              <form action={deleteCompany}>
                <input type="hidden" name="company_id" value={c.id} />
                <button className="text-xs text-danger underline">Delete this company (no users, no requests)</button>
              </form>
            )}
            {c.verified_on && <p className="text-xs text-slate-500">Verified on {c.verified_on}</p>}
            </div>
          </details>
        );
      })}
    </div>
  );
}

// One user line with a "move to company" control
function UserRow({ user, companies }: { user: User; companies: { id: string; name: string }[] }) {
  return (
    <form action={assignUser} className="flex flex-wrap items-center gap-2 text-sm">
      <input type="hidden" name="user_id" value={user.id} />
      <span className="min-w-56">
        {user.full_name ?? "–"} <span className="text-slate-500">· {user.email}</span>
      </span>
      <select name="company_id" className="input w-64 py-1" defaultValue={user.company_id ?? ""}>
        <option value="">No company</option>
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className="btn-secondary px-3 py-1">Move</button>
    </form>
  );
}
