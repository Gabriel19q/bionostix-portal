import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { adminEmails, emails, sendEmail } from "@/lib/email";

// E-mails buyers about new offers matching their open search requests (02.12.2026).
// The seller's session records the new matches (claim_new_request_matches returns only notice ids);
// the buyer's addresses are looked up here with the service role key, so the seller never learns who the buyer is.
// One e-mail per buyer company. Without the key nothing is sent and the notices stay open.
export async function notifyRequestMatches(noticeIds: string[]) {
  if (noticeIds.length === 0) return;
  const admin = createAdminClient();
  if (!admin) {
    console.info("[email skipped: no SUPABASE_SERVICE_ROLE_KEY] request matches", noticeIds.length);
    return;
  }
  const { data } = await admin.from("request_match_notices")
    .select("id, kind, request_id, sourcing_requests(number, product, company_id), listings(product_name, for_request_id)")
    .in("id", noticeIds).is("emailed_at", null);
  type Row = { id: string; kind: "exact" | "similar"; request_id: string; sourcing_requests: { number: string; product: string; company_id: string } | null; listings: { product_name: string; for_request_id: string | null } | null };
  const byCompany = new Map<string, Row[]>();
  for (const r of (data ?? []) as unknown as Row[]) {
    if (!r.sourcing_requests || !r.listings) continue;
    const list = byCompany.get(r.sourcing_requests.company_id) ?? [];
    list.push(r);
    byCompany.set(r.sourcing_requests.company_id, list);
  }
  for (const [companyId, rows] of byCompany) {
    const [{ data: people }, { data: company }] = await Promise.all([
      admin.from("profiles").select("email").eq("company_id", companyId),
      admin.from("companies").select("contact_email").eq("id", companyId).single(),
    ]);
    await sendEmail({
      to: [...(people ?? []).map((p) => p.email as string), company?.contact_email ?? ""],
      ...emails.requestMatches(rows.map((r) => ({ number: r.sourcing_requests!.number, product: r.sourcing_requests!.product, offer: r.listings!.product_name, kind: r.listings!.for_request_id === r.request_id ? "direct" as const : r.kind }))),
    });
    await admin.from("request_match_notices").update({ emailed_at: new Date().toISOString() }).in("id", rows.map((r) => r.id));
  }
}

// New search requests of a buyer (02.12.2026): Bionostix gets the company name, sellers approved for the category
// get an anonymous note with a link to "Requests from buyers". One e-mail per seller company.
export async function notifyNewProductRequests(buyerCompanyId: string, buyerName: string, items: { category: string; product: string }[]) {
  if (items.length === 0) return;
  await sendEmail({ to: adminEmails(), ...emails.newProductRequestsAdmin(buyerName, items.map((i) => i.product)) });
  const admin = createAdminClient();
  if (!admin) {
    console.info("[email skipped: no SUPABASE_SERVICE_ROLE_KEY] new search requests to sellers", items.length);
    return;
  }
  const { data: cats } = await admin.from("company_categories")
    .select("company_id, category, companies!inner(status, sell_status, contact_email)")
    .eq("role", "sell").eq("status", "approved").in("category", [...new Set(items.map((i) => i.category))])
    .eq("companies.status", "approved").eq("companies.sell_status", "approved").neq("company_id", buyerCompanyId);
  type Cat = { company_id: string; category: string; companies: { contact_email: string | null } | null };
  const bySeller = new Map<string, { contact: string; categories: Set<string> }>();
  for (const c of (cats ?? []) as unknown as Cat[]) {
    const s = bySeller.get(c.company_id) ?? { contact: c.companies?.contact_email ?? "", categories: new Set<string>() };
    s.categories.add(c.category);
    bySeller.set(c.company_id, s);
  }
  for (const [sellerId, s] of bySeller) {
    const products = items.filter((i) => s.categories.has(i.category)).map((i) => i.product);
    const { data: people } = await admin.from("profiles").select("email").eq("company_id", sellerId);
    await sendEmail({ to: [...(people ?? []).map((p) => p.email as string), s.contact], ...emails.newProductRequestsSeller(products) });
  }
}

// Buyer deleted search requests (11.12.2026): sellers who made a listing for them are told, by request number only
// (the buyer stays anonymous). Private listings were ended by close_product_requests, public ones stay active.
export async function notifyRequestsDeleted(buyerCompanyId: string, requestIds: string[]) {
  if (requestIds.length === 0) return;
  const admin = createAdminClient();
  if (!admin) {
    console.info("[email skipped: no SUPABASE_SERVICE_ROLE_KEY] deleted search requests", requestIds.length);
    return;
  }
  const { data } = await admin.from("listings")
    .select("seller_company_id, product_name, public, status, sourcing_requests!inner(number, product, company_id, status)")
    .in("for_request_id", requestIds)
    .eq("sourcing_requests.company_id", buyerCompanyId).eq("sourcing_requests.status", "closed");
  type Row = { seller_company_id: string; product_name: string; public: boolean; status: string; sourcing_requests: { number: string; product: string } | null };
  const bySeller = new Map<string, Row[]>();
  for (const r of (data ?? []) as unknown as Row[]) {
    if (!r.sourcing_requests || (r.public && r.status !== "active")) continue;
    bySeller.set(r.seller_company_id, [...(bySeller.get(r.seller_company_id) ?? []), r]);
  }
  for (const [sellerId, rows] of bySeller) {
    const [{ data: people }, { data: company }] = await Promise.all([
      admin.from("profiles").select("email").eq("company_id", sellerId),
      admin.from("companies").select("contact_email").eq("id", sellerId).single(),
    ]);
    await sendEmail({
      to: [...(people ?? []).map((p) => p.email as string), company?.contact_email ?? ""],
      ...emails.requestDeletedSeller(rows.map((r) => ({ number: r.sourcing_requests!.number, product: r.sourcing_requests!.product, listing: r.product_name, ended: !r.public }))),
    });
  }
}
