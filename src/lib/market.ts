// An offer as buyers see it (get_market_catalog / listing_for_buyer): no seller name, no country lists, no commission.
import type { Category } from "@/lib/categories";

export type MarketOffer = {
  id: string; category: Category; product_name: string; name_on_pack: string | null; brand: string;
  active_ingredients: string | null; dosage_form: string | null; test_parameter: string | null; method: string | null;
  ce_marking: boolean | null; ivdr_class: string | null; sample_type: string | null; product_type: string | null;
  size_variant: string | null; material: string | null; units_per_pack: number; unit: string; national_code: string | null;
  ean: string | null; packaging_language: string; quantity: number; moq: number | null; price: number;
  expiry_date: string | null; min_shelf_life_months: number | null; incoterm: string; incoterm_place: string;
  lead_time_days: number | null; valid_until: string; documents_available: string[] | null; accepts_price_proposals: boolean;
  payment_terms?: string | null; partial_deliveries?: boolean | null; warranty_months?: number | null; other_terms?: string | null;
  for_your_request?: string | null; // number of the buyer's search request this listing was made for
  direct_confirm?: boolean; // the buyer of that request confirms the order directly
  seller_code: string; seller_country: string; updated_at: string;
};

// Remaining shelf life in whole months (expiry date) or the guaranteed minimum
export function shelfLifeMonths(o: Pick<MarketOffer, "expiry_date" | "min_shelf_life_months">, today = new Date()) {
  if (o.expiry_date) {
    const e = new Date(o.expiry_date);
    return (e.getFullYear() - today.getFullYear()) * 12 + (e.getMonth() - today.getMonth());
  }
  return o.min_shelf_life_months ?? null;
}

// Sales terms of a listing or an order (decision 03.12.2026). Empty fields = standard terms of sale (terms of use, annex).
export type SalesTerms = Pick<MarketOffer, "payment_terms" | "partial_deliveries" | "warranty_months" | "other_terms">;
export function salesTerms(t: SalesTerms): { label: string; value: string; standard: boolean }[] {
  const rows = [
    { label: "Payment terms", value: t.payment_terms || "100 % prepayment within 7 days of invoice", standard: !t.payment_terms },
    { label: "Partial deliveries", value: t.partial_deliveries === true ? "Allowed" : t.partial_deliveries === false ? "Not allowed" : "Only with the buyer’s consent", standard: t.partial_deliveries == null },
    { label: "Claims for defects", value: `${t.warranty_months ?? 12} months from delivery`, standard: t.warranty_months == null },
  ];
  return t.other_terms ? [...rows, { label: "Other sales terms", value: t.other_terms, standard: false }] : rows;
}

export function offerHeading(o: MarketOffer) {
  return o.active_ingredients || o.test_parameter || o.product_type || o.product_name;
}

export function offerSpec(o: MarketOffer) {
  return [o.dosage_form, o.method, o.size_variant, o.material, `${o.units_per_pack} ${o.unit}`].filter(Boolean).join(" · ");
}
