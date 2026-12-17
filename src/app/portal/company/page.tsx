import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { CATEGORY_LABEL, DOC_KIND_LABEL, type Category, type DocKind } from "@/lib/categories";
import { displayDate } from "@/lib/format";
import { docLink } from "@/lib/doc-link";
import { EmptyState } from "@/components/empty-state";
import { SubmitButton } from "@/components/submit-button";
import { updateAddressAction } from "./actions";
import { LicenceUpload } from "./licence-upload";

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "address", label: "Address" },
  { id: "licences", label: "Licences" },
  { id: "users", label: "Users" },
  { id: "invoices", label: "Invoices" },
] as const;
type Tab = (typeof TABS)[number]["id"];
const LICENCE_KINDS = ["wholesale_licence", "manufacturing_licence", "import_licence", "md_import_licence", "gdp_certificate", "iso13485", "food_registration"];
type InvoiceItem = {
  type: "commission" | "cancellation" | "credit_note"; number: string; date: string; due_date: string | null;
  order_number: string | null; total_eur: number; status: "open" | "paid" | "cancelled" | "cancellation";
};
const INVOICE_TYPE: Record<InvoiceItem["type"], string> = {
  commission: "Commission invoice", cancellation: "Cancellation invoice", credit_note: "Credit note (referral reward)",
};
const INVOICE_STATUS: Record<InvoiceItem["status"], { label: string; cls: string }> = {
  open: { label: "Open", cls: "bg-amber-100 text-amber-900" },
  paid: { label: "Paid", cls: "bg-green-100 text-green-900" },
  cancelled: { label: "Cancelled", cls: "bg-slate-100 text-slate-700" },
  cancellation: { label: "Cancellation", cls: "bg-slate-100 text-slate-700" },
};
const STATUS: Record<string, string> = { approved: "Approved", applied: "In review", rejected: "Rejected" };

// Split the stored one-line address ("Street 1, line 2, 12345 City") back into the form fields
function splitAddress(address: string | null | undefined) {
  const parts = (address ?? "").split(", ").map((p) => p.trim()).filter(Boolean);
  const first = parts[0] ?? "";
  const last = parts.length > 1 ? parts[parts.length - 1] : "";
  const street = first.match(/^(.*?)\s+(\S*\d\S*)$/);
  const city = last.match(/^(\S*\d\S*)\s+(.*)$/);
  return {
    street: street ? street[1] : first, houseNo: street ? street[2] : "",
    line2: parts.slice(1, -1).join(", "), postal: city ? city[1] : "", city: city ? city[2] : last,
  };
}

// "My company" (02.12.2026): company data, address, licences, documents and users of the own company
export default async function MyCompanyPage({ searchParams }: { searchParams: Promise<{ tab?: string; saved?: string; error?: string }> }) {
  const { tab: tabParam, saved, error } = await searchParams;
  const tab: Tab = TABS.some((t) => t.id === tabParam) ? (tabParam as Tab) : "overview";
  const { supabase, user, profile, account } = await getSession();
  if (!user) redirect("/login");
  if (profile?.role === "admin") redirect("/admin");
  if (!account?.company) redirect("/portal");
  const c = account.company;
  const site = account.sites[0] ?? null;
  const [{ data: usersData }, { data: invoiceData }] = await Promise.all([
    tab === "users" ? supabase.rpc("get_my_company_users") : Promise.resolve({ data: [] }),
    tab === "invoices" ? supabase.rpc("get_my_invoices") : Promise.resolve({ data: [] }),
  ]);
  const invoices = (invoiceData ?? []) as InvoiceItem[];
  const users = (usersData ?? []) as { full_name: string | null; email: string; me: boolean }[];
  const rep = c.contact_rep;
  const initials = c.name.split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  const roles = [c.wants_buy && "Buyer", c.wants_sell && "Seller"].filter(Boolean).join(" · ");
  const addr = splitAddress(c.address ?? site?.address);
  const docs = account.documents;
  const licenceDocs = docs.filter((d) => d.kind && LICENCE_KINDS.includes(d.kind));

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-b border-slate-100 py-3 last:border-b-0">
      <dt className="text-slate-600">{label}</dt><dd className="text-right font-medium">{value || "–"}</dd>
    </div>
  );
  const docRow = (d: (typeof docs)[number]) => (
    <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <span className="min-w-0">
        <span className="block font-bold">{d.kind ? DOC_KIND_LABEL[d.kind as DocKind] ?? d.kind : "Document"}</span>
        {d.storage_path
          ? <a href={docLink(d.storage_path)} target="_blank" rel="noreferrer" className="break-all text-brand-600 underline">{d.file_name}</a>
          : <span className="break-all">{d.file_name}</span>}
      </span>
      {d.created_at && <span className="text-xs text-slate-500">{displayDate(d.created_at)}</span>}
    </li>
  );

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-bold tracking-wide text-brand-600 uppercase">Account</p>
        <h1 className="text-2xl font-bold">My company</h1>
        <p className="text-sm text-slate-600">Your company profile, address, licences, users and invoices.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[18rem_1fr]">
        <aside className="space-y-4">
          <div className="card flex flex-col items-center gap-2 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-md bg-brand-600 text-xl font-bold text-white">{initials}</span>
            <p className="font-bold">{c.name}</p>
            <p className="text-sm text-slate-600">{c.company_no ? `${c.company_no} · ` : ""}{roles}</p>
          </div>
          {rep?.name && (
            <div className="card space-y-1 text-sm">
              <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Your contact at Bionostix</p>
              <p className="font-bold">{rep.name}</p>
              {rep.email && <p className="break-all select-all">{rep.email}</p>}
              {rep.phone && <p className="select-all">{rep.phone}</p>}
            </div>
          )}
        </aside>

        <div className="min-w-0 space-y-4">
          <nav aria-label="My company" className="flex flex-wrap gap-1 border-b border-slate-200">
            {TABS.map((t) => (
              <Link key={t.id} href={`/portal/company?tab=${t.id}`} aria-current={tab === t.id ? "page" : undefined}
                className={`-mb-px inline-flex min-h-11 items-center border-b-[3px] px-4 text-sm font-bold ${tab === t.id ? "border-brand-600 text-brand-600" : "border-transparent text-slate-700 hover:text-brand-600"}`}>
                {t.label}
              </Link>
            ))}
          </nav>

          {tab === "overview" && (
            <div className="card">
              <h2 className="font-bold">Company information</h2>
              <dl className="mt-2 text-sm">
                {row("Company name", c.name)}
                {row("Company number", c.company_no)}
                {row("Country", c.country ?? site?.country)}
                {row("VAT ID", c.vat_id)}
                {row("Contact person", c.contact_name)}
                {row("Email", c.contact_email)}
                {row("Phone", c.contact_phone)}
                {row("Member since", c.member_since ? displayDate(c.member_since) : null)}
                {row("Approved categories", account.categories.filter((k) => k.status === "approved")
                  .map((k) => `${k.role === "buy" ? "Buy" : "Sell"}: ${CATEGORY_LABEL[k.category as Category]}`).join(", "))}
              </dl>
              <p className="mt-3 text-xs text-slate-500">To change the company name, country or VAT ID, please contact us.</p>
            </div>
          )}

          {tab === "address" && (
            <form action={updateAddressAction} className="card space-y-4">
              <h2 className="font-bold">Company address</h2>
              {saved && <p className="notice-success">Address saved.</p>}
              {error && <p className="notice-error">{error}</p>}
              <p className="text-sm text-slate-600">This address is used for your orders and invoices.</p>
              <div className="grid gap-4 md:grid-cols-[1fr_8rem]">
                <div><label className="label" htmlFor="street">Street <span className="text-danger">*</span></label>
                  <input id="street" name="street" className="input" required autoComplete="address-line1" defaultValue={addr.street} /></div>
                <div><label className="label" htmlFor="house_no">No.</label>
                  <input id="house_no" name="house_no" className="input" defaultValue={addr.houseNo} /></div>
              </div>
              <div><label className="label" htmlFor="line2">Address line 2</label>
                <input id="line2" name="line2" className="input" autoComplete="address-line2" placeholder="e.g. building, floor, PO box" defaultValue={addr.line2} /></div>
              <div className="grid gap-4 md:grid-cols-[10rem_1fr]">
                <div><label className="label" htmlFor="postal_code">Postal code <span className="text-danger">*</span></label>
                  <input id="postal_code" name="postal_code" className="input" required autoComplete="postal-code" defaultValue={addr.postal} /></div>
                <div><label className="label" htmlFor="city">City <span className="text-danger">*</span></label>
                  <input id="city" name="city" className="input" required autoComplete="address-level2" defaultValue={addr.city} /></div>
              </div>
              <div>
                <span className="label">Country</span>
                <p className="text-sm">{c.country ?? site?.country} <span className="text-xs text-slate-500">· to change the country, please contact us</span></p>
              </div>
              <SubmitButton>Save address</SubmitButton>
            </form>
          )}

          {tab === "licences" && (
            <div className="space-y-4">
              <div className="card space-y-3">
                <h2 className="font-bold">Licence status</h2>
                {site ? (
                  <dl className="text-sm">
                    {row("Location", `${site.country}${site.address ? ` · ${site.address}` : ""}`)}
                    {row("Status", STATUS[site.status] ?? site.status)}
                    {row("Licence valid until", site.licence_valid_until ? displayDate(site.licence_valid_until) : "Not set yet")}
                  </dl>
                ) : <p className="text-sm text-slate-600">No location on file.</p>}
                <h3 className="pt-2 text-sm font-bold">Uploaded licences</h3>
                {docs.length > 0 ? <ul className="divide-y divide-slate-100 text-sm">{[...licenceDocs, ...docs.filter((d) => !licenceDocs.includes(d))].map(docRow)}</ul>
                  : <EmptyState icon="doc" title="No licences uploaded" text="Upload your licences to keep your access active." />}
              </div>
              <div className="card space-y-3">
                <h2 className="font-bold">Upload a renewed licence or certificate</h2>
                <p className="text-sm text-slate-600">We check the document and update the validity date.</p>
                <LicenceUpload companyId={c.id} siteId={site?.id ?? null} />
              </div>
            </div>
          )}

          {tab === "invoices" && (
            <div className="card space-y-3">
              <h2 className="font-bold">Invoices</h2>
              <p className="text-sm text-slate-600">Invoices and credit notes from Bionostix Germany. Commission invoices are due within 14 days by bank transfer.</p>
              {invoices.length === 0 ? (
                <EmptyState icon="doc" title="No invoices yet" text="Your invoices and credit notes will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="text-left text-slate-600">
                      <tr className="border-b border-slate-200">
                        <th className="py-2 pr-4">Date</th><th className="py-2 pr-4">Number</th><th className="py-2 pr-4">Type</th>
                        <th className="py-2 pr-4">Order</th><th className="py-2 pr-4 text-right">Amount</th><th className="py-2 pr-4">Status</th><th className="py-2">PDF</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((i) => (
                        <tr key={i.number} className="border-b border-slate-100 last:border-b-0">
                          <td className="py-2 pr-4 whitespace-nowrap">{displayDate(i.date)}</td>
                          <td className="py-2 pr-4 whitespace-nowrap font-medium">{i.number}</td>
                          <td className="py-2 pr-4">{INVOICE_TYPE[i.type]}</td>
                          <td className="py-2 pr-4 whitespace-nowrap">{i.order_number ?? "–"}</td>
                          <td className="py-2 pr-4 text-right whitespace-nowrap">EUR {Number(i.total_eur).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                          <td className="py-2 pr-4 whitespace-nowrap">
                            <span className={`rounded px-2 py-0.5 text-xs font-bold ${INVOICE_STATUS[i.status].cls}`}>{INVOICE_STATUS[i.status].label}</span>
                            {i.status === "open" && i.due_date && <span className="ml-2 text-xs text-slate-500">due {displayDate(i.due_date)}</span>}
                          </td>
                          <td className="py-2">
                            <a className="text-brand-600 underline" target="_blank" rel="noreferrer"
                              href={i.type === "credit_note" ? `/portal/refer/credit-note/${encodeURIComponent(i.number)}` : `/portal/invoices/${encodeURIComponent(i.number)}`}>
                              Download
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {tab === "users" && (
            <div className="card space-y-3">
              <h2 className="font-bold">Users</h2>
              <ul className="divide-y divide-slate-100 text-sm">
                {users.map((u) => (
                  <li key={u.email} className="flex items-center gap-3 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-brand-600">
                      {(u.full_name || u.email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("")}
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium">{u.full_name || u.email}{u.me ? " (you)" : ""}</span>
                      <span className="block break-all text-xs text-slate-500">{u.email}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-slate-500">Inviting colleagues will be possible soon. Until then, please contact us to add a user.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
