import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

// Privacy policy, section 13 (decision 03.12.2026): data of applicants who were not approved is deleted at the latest
// 6 months after the rejection. Runs in the background when an admin opens the admin page. Deletes, per company
// rejected more than 6 months ago without orders or requests: its uploaded files, the user accounts linked to it
// (never admin accounts) and the company with everything attached to it (sites, categories, consents, documents).
// Needs SUPABASE_SERVICE_ROLE_KEY; without it nothing happens.
export async function purgeRejectedApplicants(): Promise<number> {
  const admin = createAdminClient();
  if (!admin) return 0;
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - 6);
  const { data: companies } = await admin.from("companies").select("id, name")
    .eq("status", "rejected").lt("rejected_at", cutoff.toISOString()).limit(20);
  let deleted = 0;
  for (const c of companies ?? []) {
    const [{ count: orders }, { count: requests }, { data: people }, { data: docs }] = await Promise.all([
      admin.from("market_orders").select("id", { count: "exact", head: true }).or(`buyer_company_id.eq.${c.id},seller_company_id.eq.${c.id}`),
      admin.from("requests").select("id", { count: "exact", head: true }).eq("company_id", c.id),
      admin.from("profiles").select("id, role").eq("company_id", c.id),
      admin.from("documents").select("storage_path").eq("company_id", c.id),
    ]);
    if ((orders ?? 0) > 0 || (requests ?? 0) > 0 || (people ?? []).some((p) => p.role === "admin")) continue;
    const paths = (docs ?? []).map((d) => d.storage_path).filter(Boolean) as string[];
    if (paths.length) {
      const { error } = await admin.storage.from("documents").remove(paths);
      if (error) { console.error(`[purge] files of ${c.name}: ${error.message}`); continue; }
    }
    let usersOk = true;
    for (const p of people ?? []) {
      const { error } = await admin.auth.admin.deleteUser(p.id);
      if (error) { console.error(`[purge] user of ${c.name}: ${error.message}`); usersOk = false; }
    }
    if (!usersOk) continue;
    const { error } = await admin.from("companies").delete().eq("id", c.id);
    if (error) console.error(`[purge] company ${c.name}: ${error.message}`);
    else deleted++;
  }
  if (deleted) console.info(`[purge] deleted ${deleted} rejected applicant(s) older than 6 months`);
  return deleted;
}
