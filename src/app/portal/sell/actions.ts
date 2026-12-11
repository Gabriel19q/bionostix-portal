"use server";

import { LEGAL_VERSION } from "@/lib/legal";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getSession, isApprovedSeller } from "@/lib/session";
import { emails, sendEmail } from "@/lib/email";
import { legalPdf } from "@/lib/legal-pdf";
import { SELLER_TERMS } from "@/content/legal-drafts";
import { draftToPayload, validateDraft, type Draft } from "@/lib/listing";
import { WANTED_FIELDS, wantedToPayload } from "@/lib/wanted";
import type { Category } from "@/lib/categories";
import { notifyNewProductRequests, notifyRequestMatches, notifyRequestsDeleted } from "@/lib/request-matches";

// Saves offers from the upload mask. Rules are checked again here and in the database.
export async function saveListingsAction(drafts: Draft[]) {
  const { supabase, account } = await getSession();
  if (!isApprovedSeller(account)) return { ok: false as const, error: "Your seller access is not active." };
  const approved = (account?.categories ?? [])
    .filter((c) => c.role === "sell" && c.status === "approved").map((c) => c.category as Category);
  if (!Array.isArray(drafts) || drafts.length === 0) return { ok: false as const, error: "No listings to save." };
  const bad = drafts.findIndex((d) => Object.keys(validateDraft(d, approved)).length > 0);
  if (bad >= 0) return { ok: false as const, error: `Row ${bad + 1} still has missing or invalid values.` };

  const { data, error } = await supabase.rpc("save_listings", { p: drafts.map(draftToPayload) });
  if (error) {
    if (error.message.includes("commission not confirmed")) {
      return { ok: false as const, error: "Please confirm your commission under “My listings” first, then save again." };
    }
    return { ok: false as const, error: error.message };
  }
  // Tell buyers about new offers matching their search requests (a failure never blocks the save)
  const { data: notices } = await supabase.rpc("claim_new_request_matches");
  await notifyRequestMatches((notices ?? []) as string[]);
  revalidatePath("/portal/sell");
  return { ok: true as const, saved: data as number };
}

// Seller confirms the commission Bionostix entered at approval (decision 02.12.2026)
export async function confirmCommissionAction(formData: FormData) {
  const { supabase, account, user, profile } = await getSession();
  if (!isApprovedSeller(account)) throw new Error("Your seller access is not active.");
  const pct = Number(String(formData.get("pct") ?? ""));
  if (formData.get("accept") !== "on") redirect("/portal/sell?commission=terms");
  const { error } = await supabase.rpc("accept_seller_terms", { p_pct: pct, p_version: LEGAL_VERSION });
  if (error) redirect("/portal/sell?commission=changed");
  // Copy of the accepted seller terms as PDF (proof of the wording, 11.12.2026). A failure never blocks the acceptance.
  if (user?.email) {
    try {
      const when = `${new Date().toLocaleString("en-GB", { timeZone: "Europe/Berlin", dateStyle: "long", timeStyle: "short" })} (Berlin time)`;
      const company = account?.company?.name ?? "";
      const who = profile?.full_name?.trim() || user.email;
      const content = await legalPdf(SELLER_TERMS, LEGAL_VERSION,
        `Accepted by ${who} for ${company} (${user.email}) on ${when}, with a commission of ${pct} % of the net order value.`);
      await sendEmail({ to: [user.email], ...emails.sellerTermsAccepted(company, pct, LEGAL_VERSION, when),
        attachments: [{ filename: `Bionostix-Seller-terms-${LEGAL_VERSION}.pdf`, content, contentType: "application/pdf" }] });
    } catch (err) {
      console.error("[email] seller terms copy failed", err);
    }
  }
  revalidatePath("/portal", "layout");
  redirect("/portal/sell?commission=confirmed");
}

export async function endListingsAction(formData: FormData) {
  const { supabase, account } = await getSession();
  if (!isApprovedSeller(account)) throw new Error("Your seller access is not active.");
  const ids = formData.getAll("id").map(String).filter((s) => /^[0-9a-f-]{36}$/i.test(s));
  if (ids.length === 0) return;
  const { error } = await supabase.rpc("end_listings", { p_ids: ids });
  if (error) throw new Error(error.message);
  revalidatePath("/portal/sell");
}

// Admin help: prepares offers for a seller as drafts; the seller confirms them under "My listings".
export async function adminPrepareListingsAction(sellerCompanyId: string, drafts: Draft[]) {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "admin") return { ok: false as const, error: "Admins only." };
  const { data: cats } = await supabase.from("company_categories").select("category")
    .eq("company_id", sellerCompanyId).eq("role", "sell").eq("status", "approved");
  const approved = (cats ?? []).map((c) => c.category as Category);
  if (!Array.isArray(drafts) || drafts.length === 0) return { ok: false as const, error: "No listings to save." };
  const bad = drafts.findIndex((d) => Object.keys(validateDraft(d, approved)).length > 0);
  if (bad >= 0) return { ok: false as const, error: `Row ${bad + 1} still has missing or invalid values.` };
  const { data, error } = await supabase.rpc("admin_prepare_listings", { p_company: sellerCompanyId, p: drafts.map(draftToPayload) });
  if (error) return { ok: false as const, error: error.message };
  const { data: people } = await supabase.from("profiles").select("email").eq("company_id", sellerCompanyId);
  await sendEmail({ to: (people ?? []).map((p) => p.email), ...emails.offersPrepared(data as number) });
  revalidatePath("/admin/catalog");
  return { ok: true as const, saved: data as number };
}

// Buyers: search requests (wanted list). Rules are checked again here and in the database.
export async function saveProductRequestsAction(drafts: Draft[]) {
  const { supabase, account } = await getSession();
  const c = account?.company;
  if (!c || c.status !== "approved" || !c.wants_buy || c.buy_status !== "approved") {
    return { ok: false as const, error: "Your buyer access is not active." };
  }
  const approved = (account?.categories ?? []).filter((k) => k.role === "buy" && k.status === "approved").map((k) => k.category as Category);
  if (!Array.isArray(drafts) || drafts.length === 0) return { ok: false as const, error: "No search requests to save." };
  const bad = drafts.findIndex((d) => Object.keys(validateDraft(d, approved, undefined, WANTED_FIELDS)).length > 0);
  if (bad >= 0) return { ok: false as const, error: `Row ${bad + 1} still has missing or invalid values.` };
  // New = without id, or a draft Bionostix prepared that the buyer now confirms (edits of open requests send nothing)
  const { data: before } = drafts.some((d) => d.id) ? await supabase.rpc("get_my_product_requests") : { data: [] };
  const wasDraft = new Set(((before ?? []) as { id: string; status: string }[]).filter((r) => r.status === "draft").map((r) => r.id));
  const fresh = drafts.filter((d) => !d.id || wasDraft.has(d.id));
  const { data, error } = await supabase.rpc("save_product_requests", { p: drafts.map(wantedToPayload) });
  if (error) return { ok: false as const, error: error.message };
  await notifyNewProductRequests(c.id, c.name, fresh.map((d) => ({ category: d.category, product: d.values.product_name ?? "" })));
  revalidatePath("/portal/sourcing");
  return { ok: true as const, saved: data as number };
}

// Admin help: prepares search requests for a buyer as drafts; the buyer confirms them.
export async function adminPrepareProductRequestsAction(buyerCompanyId: string, drafts: Draft[]) {
  const { supabase, profile } = await getSession();
  if (profile?.role !== "admin") return { ok: false as const, error: "Admins only." };
  const { data: cats } = await supabase.from("company_categories").select("category")
    .eq("company_id", buyerCompanyId).eq("role", "buy").eq("status", "approved");
  const approved = (cats ?? []).map((c) => c.category as Category);
  if (!Array.isArray(drafts) || drafts.length === 0) return { ok: false as const, error: "No search requests to save." };
  const bad = drafts.findIndex((d) => Object.keys(validateDraft(d, approved, undefined, WANTED_FIELDS)).length > 0);
  if (bad >= 0) return { ok: false as const, error: `Row ${bad + 1} still has missing or invalid values.` };
  const { data, error } = await supabase.rpc("admin_prepare_product_requests", { p_company: buyerCompanyId, p: drafts.map(wantedToPayload) });
  if (error) return { ok: false as const, error: error.message };
  const { data: people } = await supabase.from("profiles").select("email").eq("company_id", buyerCompanyId);
  await sendEmail({ to: (people ?? []).map((p) => p.email), ...emails.requestsPrepared(data as number) });
  revalidatePath("/admin/sourcing");
  return { ok: true as const, saved: data as number };
}

export async function closeProductRequestsAction(formData: FormData) {
  const { supabase, company } = await getSession();
  const ids = formData.getAll("id").map(String).filter((s) => /^[0-9a-f-]{36}$/i.test(s));
  if (ids.length === 0) return;
  const { data: closed, error } = await supabase.rpc("close_product_requests", { p_ids: ids });
  if (error) throw new Error(error.message);
  if (company?.id && (closed as number) > 0) await notifyRequestsDeleted(company.id, ids);
  revalidatePath("/portal/sourcing");
  redirect("/portal/sourcing?closed=1");
}

// Unfinished rows of an upload (11.12.2026): kept per company to finish later. "append" adds them to rows kept earlier
// (a new upload never overwrites them), "replace" stores exactly these rows (continuing the kept list; empty = done).
export async function saveUploadDraftAction(kind: "listings" | "requests", drafts: Draft[], how: "append" | "replace") {
  const { supabase } = await getSession();
  if (!Array.isArray(drafts)) return { ok: false as const, error: "Nothing to keep." };
  let rows = drafts.map((d) => ({ id: d.id, category: d.category, values: d.values, country_prices: d.country_prices ?? [], suggested: d.suggested }));
  if (how === "append") {
    if (rows.length === 0) return { ok: true as const, kept: 0 };
    const { data: before } = await supabase.rpc("get_upload_draft", { p_kind: kind });
    rows = [...(((before as { data?: typeof rows } | null)?.data) ?? []), ...rows];
  }
  const { data, error } = await supabase.rpc("save_upload_draft", { p_kind: kind, p_data: rows.slice(0, 2000) });
  if (error) return { ok: false as const, error: error.message };
  revalidatePath(kind === "requests" ? "/portal/sourcing" : "/portal/sell");
  return { ok: true as const, kept: data as number };
}
