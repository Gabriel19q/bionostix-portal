import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emails, sendEmail } from "@/lib/email";

// E-mails buyers about new offers matching their open product requests (02.12.2026).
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
    .select("id, kind, sourcing_requests(number, product, company_id), listings(product_name)")
    .in("id", noticeIds).is("emailed_at", null);
  type Row = { id: string; kind: "exact" | "similar"; sourcing_requests: { number: string; product: string; company_id: string } | null; listings: { product_name: string } | null };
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
      ...emails.requestMatches(rows.map((r) => ({ number: r.sourcing_requests!.number, product: r.sourcing_requests!.product, offer: r.listings!.product_name, kind: r.kind }))),
    });
    await admin.from("request_match_notices").update({ emailed_at: new Date().toISOString() }).in("id", rows.map((r) => r.id));
  }
}
