"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { emails, sendEmail } from "@/lib/email";
import { CATEGORY_LABEL, type Category } from "@/lib/categories";

async function requireAdmin() {
  const session = await getSession();
  if (session.profile?.role !== "admin") throw new Error("Admins only");
  return session;
}

const APPROVAL = ["applied", "approved", "rejected"] as const;
type Approval = (typeof APPROVAL)[number];
function approval(v: FormDataEntryValue | null): Approval | null {
  const s = String(v ?? "");
  return (APPROVAL as readonly string[]).includes(s) ? (s as Approval) : null;
}

// Marketplace review: roles, categories and sites are approved separately (SPEC.md, Registrierung und Freigabe).
export async function saveCompanyReview(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const id = String(formData.get("company_id"));
  const { data: before } = await supabase.from("companies")
    .select("name, status, wants_buy, wants_sell, sell_status, commission_pct, verified_on").eq("id", id).single();
  if (!before) throw new Error("Company not found");

  const pctRaw = String(formData.get("commission_pct") ?? "").replace(",", ".").trim();
  const pct = pctRaw === "" ? null : Number(pctRaw);
  if (pct !== null && (!Number.isFinite(pct) || pct < 0 || pct > 100)) throw new Error("Commission must be between 0 and 100 %.");

  // Sites
  const { data: sites } = await supabase.from("company_sites").select("id").eq("company_id", id);
  const validDates: string[] = [];
  for (const s of sites ?? []) {
    const status = approval(formData.get(`site_status:${s.id}`)) ?? "applied";
    const valid = String(formData.get(`site_valid:${s.id}`) ?? "") || null;
    if (status === "approved" && valid) validDates.push(valid);
    const { error } = await supabase.from("company_sites").update({ status, licence_valid_until: valid }).eq("id", s.id);
    if (error) throw new Error(error.message);
  }

  // Categories
  const { data: cats } = await supabase.from("company_categories").select("role, category, status").eq("company_id", id);
  const catStatus: { role: string; status: Approval }[] = [];
  const newlyApproved: string[] = [];
  for (const c of cats ?? []) {
    const status = approval(formData.get(`cat:${c.role}:${c.category}`)) ?? "applied";
    catStatus.push({ role: c.role, status });
    if (status === "approved" && c.status !== "approved") newlyApproved.push(`${c.role === "buy" ? "Buy" : "Sell"}: ${CATEGORY_LABEL[c.category as Category]}`);
    const { error } = await supabase.from("company_categories").update({ status })
      .eq("company_id", id).eq("role", c.role).eq("category", c.category);
    if (error) throw new Error(error.message);
  }

  // Buyer and seller access follow the categories (02.12.2026): one approved category = access approved,
  // all categories rejected = rejected, otherwise in review
  const roleStatus = (role: "buy" | "sell"): Approval => {
    const list = catStatus.filter((c) => c.role === role).map((c) => c.status);
    if (list.includes("approved")) return "approved";
    return list.length > 0 && list.every((st) => st === "rejected") ? "rejected" : "applied";
  };
  const buy = before.wants_buy ? roleStatus("buy") : null;
  const sell = before.wants_sell ? roleStatus("sell") : null;
  // Commission agreed individually (02.12.2026): no seller access without the rate agreed with the seller
  if (sell === "approved" && pct === null) {
    throw new Error("Please enter the commission agreed with the seller before approving a selling category.");
  }
  const active = buy === "approved" || sell === "approved";
  const rejected = !active && (buy ?? "rejected") === "rejected" && (sell ?? "rejected") === "rejected";
  const update: Record<string, unknown> = {
    buy_status: buy,
    sell_status: sell,
    commission_pct: before.wants_sell ? pct : null,
    internal_note: String(formData.get("internal_note") ?? "") || null,
    contact_rep: contactRep(formData, "rep_"),
    // Earliest approved licence date: the old checks (my_company_active) use it
    license_expires_on: validDates.sort()[0] ?? null,
  };
  if (before.status !== "suspended") {
    update.status = active ? "approved" : rejected ? "rejected" : "applied";
    if (active && before.status !== "approved") {
      update.verified_on = new Date().toISOString().slice(0, 10);
      update.verified_by = user!.id;
    }
  }
  const { error } = await supabase.from("companies").update(update).eq("id", id);
  if (error) throw new Error(error.message);

  // Tell the company: first approval, rejection, or further categories approved later
  // Approved, set back to review and approved again on the same day: only one approval mail
  const approvedToday = before.verified_on === new Date().toISOString().slice(0, 10);
  const firstApproval = active && before.status === "applied" && !approvedToday;
  const rejectedNow = update.status === "rejected" && before.status === "applied";
  // Selling approved later for an already active company (e.g. approved as buyer first): ask for the seller terms
  const sellerApprovedNow = !firstApproval && before.status === "approved" && sell === "approved"
    && before.sell_status !== "approved" && pct !== null;
  // Several saves while reviewing (e.g. one category after the other) must not send several mails (11.12.2026):
  // no "categories approved" mail on the day of the first approval, the approval mail already says access is active
  const moreCategories = !firstApproval && !sellerApprovedNow && before.status === "approved" && newlyApproved.length > 0 && !approvedToday;
  if (firstApproval || rejectedNow || moreCategories || sellerApprovedNow) {
    const { data: people } = await supabase.from("profiles").select("email").eq("company_id", id);
    const to = (people ?? []).map((p) => p.email);
    if (firstApproval) await sendEmail({ to, ...emails.accessApproved(before.name, { buyer: buy === "approved", seller: sell === "approved" }) });
    if (rejectedNow) await sendEmail({ to, ...emails.accessRejected(before.name) });
    if (moreCategories) await sendEmail({ to, ...emails.categoriesApproved(before.name, newlyApproved.join(", ")) });
    if (sellerApprovedNow) await sendEmail({ to, ...emails.sellerApproved(before.name) });
  }
  // Rate changed for an active seller: the seller has to confirm it again before publishing new listings
  const rateChanged = !firstApproval && sell === "approved" && before.sell_status === "approved"
    && pct !== null && Number(before.commission_pct) !== pct;
  if (rateChanged) {
    const { data: people } = await supabase.from("profiles").select("email").eq("company_id", id);
    await sendEmail({ to: (people ?? []).map((p) => p.email), ...emails.commissionChanged(before.name, pct) });
  }
  revalidatePath("/admin");
  // Show "Saved" at this company and keep it in view
  redirect(`/admin?saved=${id}#company-${id}`);
}

// Adds a category a company did not apply for (e.g. a customer later also wants IVD). The new category is
// approved right away; all other changes in the form are saved at the same time.
export async function addCompanyCategory(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("company_id"));
  // One dropdown with values like "sell:ivd" (only categories the company does not have yet)
  const [role, category] = String(formData.get("add_category") ?? "").split(":");
  if (!["buy", "sell"].includes(role) || !["pharma", "ivd", "supplements", "health"].includes(category)) {
    redirect(`/admin?error=${encodeURIComponent("Please choose a category to add.")}`);
  }
  const { data: company } = await supabase.from("companies").select("wants_buy, wants_sell").eq("id", id).single();
  if (!company || (role === "buy" && !company.wants_buy) || (role === "sell" && !company.wants_sell)) {
    throw new Error("The company does not have this role.");
  }
  const { error } = await supabase.from("company_categories")
    .upsert({ company_id: id, role, category, status: "approved" }, { onConflict: "company_id,role,category" });
  if (error) throw new Error(error.message);
  formData.set(`cat:${role}:${category}`, "approved");
  return saveCompanyReview(formData);
}

// Contact person at Bionostix shown to customers: {name, email, phone} or null when no name is given
function contactRep(formData: FormData, prefix = "") {
  const v = (k: string) => String(formData.get(prefix + k) ?? "").trim().slice(0, 200);
  return v("name") ? { name: v("name"), email: v("email") || undefined, phone: v("phone") || undefined } : null;
}

export async function setDefaultContact(formData: FormData) {
  const { supabase } = await requireAdmin();
  const rep = contactRep(formData);
  const { error } = rep
    ? await supabase.from("app_settings").upsert({ key: "default_contact_rep", value: rep, updated_at: new Date().toISOString() })
    : await supabase.from("app_settings").delete().eq("key", "default_contact_rep");
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  redirect("/admin?settings=contact");
}

export async function setStandardCommission(formData: FormData) {
  const { supabase } = await requireAdmin();
  const pct = Number(String(formData.get("pct") ?? "").replace(",", "."));
  if (!Number.isFinite(pct) || pct < 0 || pct > 100) throw new Error("Commission must be between 0 and 100 %.");
  const { error } = await supabase.from("app_settings")
    .upsert({ key: "standard_commission_pct", value: pct, updated_at: new Date().toISOString() });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
  redirect("/admin?settings=commission");
}

// Creates a company account directly, e.g. the seller accounts of Bionostix and Sanicura.
// Users are then added with "Move" (they register first, then get assigned).
export async function createCompanyAccount(formData: FormData) {
  const { supabase, user } = await requireAdmin();
  const name = String(formData.get("name") ?? "").trim();
  const country = String(formData.get("country") ?? "").trim();
  const wantsBuy = formData.get("wants_buy") === "on";
  const wantsSell = formData.get("wants_sell") === "on";
  const categories = formData.getAll("categories").map(String)
    .filter((c) => ["pharma", "ivd", "supplements", "health"].includes(c));
  if (!name || !country) throw new Error("Name and country are required.");
  if (!wantsBuy && !wantsSell) throw new Error("Choose buyer and/or seller.");

    const { data: company, error } = await supabase.from("companies").insert({
    name, country, wants_buy: wantsBuy, wants_sell: wantsSell,
    buy_status: wantsBuy ? "approved" : null, sell_status: wantsSell ? "approved" : null,
    status: "approved", verified_on: new Date().toISOString().slice(0, 10), verified_by: user!.id,
  }).select("id").single();
  if (error) throw new Error(error.message);
  await supabase.from("company_sites").insert({ company_id: company.id, country, status: "approved" });
  const rows = [
    ...(wantsBuy ? categories.map((c) => ({ company_id: company.id, role: "buy", category: c, status: "approved" })) : []),
    ...(wantsSell ? categories.map((c) => ({ company_id: company.id, role: "sell", category: c, status: "approved" })) : []),
  ];
  if (rows.length) await supabase.from("company_categories").insert(rows);
  revalidatePath("/admin");
}

export async function setCompanyStatus(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("company_id"));
  const status = String(formData.get("status"));
  if (!["applied", "suspended", "rejected"].includes(status)) throw new Error("Invalid status");

  const { error } = await supabase.from("companies").update({ status }).eq("id", id);
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

export async function assignUser(formData: FormData) {
  const { supabase } = await requireAdmin();
  const userId = String(formData.get("user_id"));
  const companyId = String(formData.get("company_id") || "") || null;
  const { error } = await supabase.rpc("admin_assign_user_company", { p_user_id: userId, p_company_id: companyId });
  if (error) throw new Error(error.message);
  revalidatePath("/admin");
}

// Removes a company that has neither users nor requests, e.g. a duplicate created by a second employee
export async function deleteCompany(formData: FormData) {
  const { supabase } = await requireAdmin();
  const id = String(formData.get("company_id"));
  const [{ count: users }, { count: requests }, { count: orders }] = await Promise.all([
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("company_id", id),
    supabase.from("requests").select("id", { count: "exact", head: true }).eq("company_id", id),
    supabase.from("market_orders").select("id", { count: "exact", head: true }).or(`buyer_company_id.eq.${id},seller_company_id.eq.${id}`),
  ]);
  const fail = (msg: string) => redirect(`/admin?error=${encodeURIComponent(msg)}`);
  if ((users ?? 0) > 0) fail("This company cannot be deleted: a user account (also an admin account) is still linked to it. Move the user to another company first.");
  if ((requests ?? 0) > 0 || (orders ?? 0) > 0) fail("This company cannot be deleted: it has requests or orders.");
  const { error } = await supabase.from("companies").delete().eq("id", id);
  if (error) fail(`Could not delete the company: ${error.message}`);
  revalidatePath("/admin");
}
