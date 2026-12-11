import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, isApprovedSeller } from "@/lib/session";
import { listingToDraft, type Draft } from "@/lib/listing";
import type { Category } from "@/lib/categories";
import { UploadWizard } from "./upload-wizard";
import { displayDate, eur } from "@/lib/format";

export default async function UploadOffersPage({ searchParams }: { searchParams: Promise<{ edit?: string; manual?: string; drafts?: string; request?: string; resume?: string }> }) {
  const { edit, manual, drafts, request, resume } = await searchParams;
  const { supabase, user, account } = await getSession();
  if (!user) redirect("/login");
  if (!isApprovedSeller(account)) redirect("/portal/sell");
  const approved = (account?.categories ?? [])
    .filter((c) => c.role === "sell" && c.status === "approved").map((c) => c.category as Category);

  let initial: Draft[] | null = null;
  let fromRequest: Record<string, string | number | null> | null = null;
  if (request) {
    // "Create a listing for this" on a buyer's search request (02.12.2026): prefill the offer with the requested product
    const { data } = await supabase.rpc("get_market_product_requests");
    fromRequest = ((data ?? []) as Record<string, string | number | null>[]).find((r) => r.id === request) ?? null;
  }
  if (resume) {
    const { data } = await supabase.rpc("get_upload_draft", { p_kind: "listings" });
    const kept = ((data as { data?: Draft[] } | null)?.data) ?? [];
    if (kept.length === 0) redirect("/portal/sell");
    initial = kept;
  } else if (fromRequest && approved.includes(fromRequest.category as Category)) {
    const r = fromRequest;
    const v: Record<string, string> = { accepts_price_proposals: "Yes" };
    for (const k of ["product_name", "active_ingredients", "dosage_form", "test_parameter", "method", "product_type", "size_variant", "units_per_pack", "unit", "quantity"]) {
      if (r[k] != null && r[k] !== "") v[k] = String(r[k]);
    }
    v.for_request_id = String(r.id);
    v.public = "Yes";
    initial = [{ category: r.category as Category, values: v, country_prices: [] }];
  } else if (edit) {
    const { data } = await supabase.rpc("get_my_listings");
    const found = ((data ?? []) as Record<string, unknown>[]).find((l) => l.id === edit);
    if (!found) redirect("/portal/sell");
    initial = [listingToDraft(found)];
  } else if (drafts) {
    // Offers Bionostix prepared for this seller: check and publish
    const { data } = await supabase.rpc("get_my_listings");
    const prepared = ((data ?? []) as Record<string, unknown>[]).filter((l) => l.status === "draft");
    if (prepared.length === 0) redirect("/portal/sell");
    initial = prepared.map(listingToDraft);
  } else if (manual) {
    initial = [{ category: approved.length === 1 ? approved[0] : "", values: { accepts_price_proposals: "Yes" }, country_prices: [] }];
  }

  return (
    <div className="space-y-6">
      <div>
        {fromRequest
          ? <Link href="/portal/sourcing?tab=market" className="text-sm text-brand-600 underline">← Product search</Link>
          : <Link href="/portal/sell" className="text-sm text-brand-600 underline">← My listings</Link>}
        <h1 className="mt-2 text-2xl font-bold">{fromRequest ? "Create a listing for this" : resume ? "Continue your listings" : edit ? "Edit listing" : drafts ? "Listings prepared by Bionostix" : manual ? "Add a listing" : "Upload your list"}</h1>
      </div>
      {fromRequest && (
        <div className="notice-info text-sm">
          Listing for search request <strong>{fromRequest.number}</strong>: {fromRequest.product_name}
          {fromRequest.quantity ? ` · ${fromRequest.quantity} packs` : fromRequest.quantity_text ? ` · ${fromRequest.quantity_text}` : ""}
          {fromRequest.target_price ? ` · target ${eur(Number(fromRequest.target_price))} / pack` : ""}
          {` · to ${fromRequest.delivery_country}`}
          {fromRequest.needed_by ? ` · needed by ${displayDate(String(fromRequest.needed_by))}` : ""}.
          {" "}We filled in the product. Please add your price, stock and delivery terms. The buyer is informed by e-mail and can
          confirm the order directly at your price. Until then the buyer stays anonymous.
        </div>
      )}
      <UploadWizard approved={approved} initial={initial} resumed={!!resume} />
    </div>
  );
}
