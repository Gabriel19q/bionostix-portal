// Checks for the seller upload: column matching, mask rows and validation. npx tsx scripts/test-listing.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as XLSX from "xlsx";
import { toSheet, workbookToSheet } from "../src/lib/sheet.ts";
import {
  guessListingMapping, rowsToDrafts, validateDraft, draftToPayload, parseCountryRule, parseExpiry, listingToDraft,
  autoComplete, parseIngredients, serializeIngredients, matchOption, DOSAGE_FORMS,
} from "../src/lib/listing.ts";
import { WANTED_FIELDS, wantedToPayload, requestToDraft } from "../src/lib/wanted.ts";
import { parseProductName } from "../src/lib/product-name.ts";

const ALL = ["pharma", "ivd", "supplements", "health"];
const future = "2099-12-31";

// Our own template: every example row maps without errors
const wb = XLSX.read(readFileSync("public/templates/Bionostix-Offer-Upload-Template.xlsx"), { type: "buffer" });
const grid = XLSX.utils.sheet_to_json(wb.Sheets["Upload template"], { header: 1, raw: true, defval: null });
const t = toSheet(grid);
t.rows = t.rows.filter((r) => String(r[0] ?? "") !== "Choose from list");
const tm = guessListingMapping(t.headers);
assert.equal(tm.category, "Category *");
assert.equal(tm.product_name, "Product name *");
assert.equal(tm.active_ingredients, "Active ingredients with strength (*)");
const td = rowsToDrafts(t.headers, t.rows, tm, "");
assert.deepEqual(td.map((d) => d.category), ["pharma", "ivd", "supplements", "health"]);
for (const d of td) {
  d.values.valid_until = future; // template dates may lie in the past by now
  assert.deepEqual(validateDraft(d, ALL), {}, `template row ${d.values.product_name}`);
}
assert.equal(td[2].values.active_ingredients, "Vitamin C 1000 mg; Zinc 10 mg");

// A messy German list: matched columns, missing fields flagged
const messy = toSheet([
  ["Artikelbezeichnung", "Marke", "Wirkstoff", "Darreichungsform", "Packungsgröße", "Einheit", "Menge", "Preis", "MHD", "Lager"],
  ["Ibuprofen 400", "IbuEx", "Ibuprofen 400 mg", "Filmtabletten", 20, "Stk", 5000, "1,35", "12/2027", "Hamburg"],
  ["Vitamin C", "VitaX", "Vitamin C", "Brausetabletten", 20, "tablets", 100, "abc", "min 24 Monate", "Hamburg"],
]);
const mm = guessListingMapping(messy.headers);
assert.equal(mm.product_name, "Artikelbezeichnung");
assert.equal(mm.quantity, "Menge");
assert.equal(mm.expiry, "MHD");
assert.equal(mm.incoterm_place, "Lager");
const md = rowsToDrafts(messy.headers, messy.rows, mm, "pharma");
assert.equal(md[0].values.dosage_form, "Tablet");
assert.equal(md[0].values.unit, "pieces");
assert.equal(md[1].values.dosage_form, "Effervescent tablet");
const e0 = validateDraft(md[0], ["pharma"]);
assert.deepEqual(Object.keys(e0).sort(), ["incoterm", "moq", "packaging_language", "valid_until"], "MOQ is required");
const e1 = validateDraft(md[1], ["pharma"]);
assert.ok(e1.price && e1.active_ingredients, "invalid price and ingredient without amount are flagged");
assert.equal(validateDraft(md[0], ["ivd"]).category, "Category not approved for you");

// Repeated header rows are no products; every tab of a workbook is read (11.12.2026)
const rep = toSheet([
  ["Product", "Strength", "Quantity", "Price"],
  ["Ibuprofen", "400 mg", 100, 1.2],
  [null, null, null, null],
  ["Product", "Strength", "Quantity", "Price"],
  ["Product"],
  ["Paracetamol", "500 mg", 200, 0.8],
]);
assert.deepEqual(rep.rows.map((r) => r[0]), ["Ibuprofen", "Paracetamol"], "repeated header rows skipped");
const multi = XLSX.utils.book_new();
XLSX.utils.book_append_sheet(multi, XLSX.utils.aoa_to_sheet([["Cover page"], ["Stock list December"]]), "Cover");
XLSX.utils.book_append_sheet(multi, XLSX.utils.aoa_to_sheet([["Product", "Strength", "Qty"], ["Ibuprofen", "400 mg", 100], ["Aspirin", "100 mg", 50]]), "Pharma");
XLSX.utils.book_append_sheet(multi, XLSX.utils.aoa_to_sheet([["Product", "Qty", "Brand", "Strength"], ["Vitamin C", 300, "VitaX", "1000 mg"]]), "Supplements");
const ms = workbookToSheet(XLSX.read(XLSX.write(multi, { type: "buffer", bookType: "xlsx" }), { type: "buffer" }));
assert.deepEqual(ms.headers, ["Product", "Strength", "Qty", "Brand"]);
assert.deepEqual(ms.rows, [["Ibuprofen", "400 mg", 100, null], ["Aspirin", "100 mg", 50, null], ["Vitamin C", "1000 mg", 300, "VitaX"]]);
assert.deepEqual(ms.tabs, [{ name: "Pharma", rows: 2 }, { name: "Supplements", rows: 1 }], "cover tab skipped, both lists read");
const tw = workbookToSheet(wb);
assert.equal(tw.tabs.length, 1, "our template: only the upload tab");

// Country rules and expiry
assert.deepEqual(parseCountryRule("DE, AT").rule, { mode: "only", countries: ["Germany", "Austria"] });
assert.deepEqual(parseCountryRule("all except RU, BY").rule, { mode: "except", countries: ["Russia", "Belarus"] });
assert.deepEqual(parseCountryRule("").rule, { mode: "all", countries: [] });
assert.deepEqual(parseCountryRule("DE, Atlantis").unknown, ["Atlantis"]);
assert.deepEqual(parseExpiry("min 24 months"), { date: null, months: 24, ok: true });
assert.equal(parseExpiry("05/2030").date, "2030-05-31");

// Payload and round trip
Object.assign(md[0].values, { incoterm: "EXW", packaging_language: "German", valid_until: future, ship: "all except RU", moq: "1" });
assert.deepEqual(validateDraft(md[0], ["pharma"]), {});
const p = draftToPayload(md[0]);
assert.equal(p.price, 1.35);
assert.equal(p.expiry_date, "2027-12-31");
assert.deepEqual([p.ship_mode, p.ship_countries], ["except", ["Russia"]]);
assert.deepEqual(p.country_prices, [], "one price per offer");
assert.equal(p.accepts_price_proposals, true, "price proposals accepted by default");
assert.equal(draftToPayload({ ...md[0], values: { ...md[0].values, accepts_price_proposals: "No" } }).accepts_price_proposals, false);
assert.equal(p.test_parameter, null, "fields of other categories are not sent");
const back = listingToDraft({ ...p, id: "x", accepts_price_proposals: false });
assert.equal(back.values.accepts_price_proposals, "No");
assert.equal(back.values.ship, "all except Russia");
assert.deepEqual(validateDraft(back, ["pharma"]), {});

// Recognising category and filling in from the product name (marked as suggested)
const raw = { category: "", values: { product_name: "Ibuprofen 400 mg Filmtabletten, 50 Stück", unit: "pieces" }, country_prices: [] };
const ac = autoComplete(raw, ["pharma", "supplements"], parseProductName);
assert.equal(ac.category, "pharma");
assert.equal(ac.values.active_ingredients, "Ibuprofen 400 mg");
assert.equal(ac.values.dosage_form, "Tablet");
assert.equal(ac.values.units_per_pack, "50");
assert.equal(ac.values.unit, "tablets");
assert.deepEqual([...ac.suggested].sort(), ["active_ingredients", "category", "dosage_form", "product_name", "unit", "units_per_pack"]);
// German names become English; the original is kept as name on pack
assert.equal(ac.values.product_name, "Ibuprofen 400 mg film-coated tablets, 50 pieces");
assert.equal(ac.values.name_on_pack, "Ibuprofen 400 mg Filmtabletten, 50 Stück");
const de = autoComplete({ category: "supplements", values: { product_name: "Vitamin C + Zink Brausetabletten", active_ingredients: "Ascorbinsäure 1000 mg; Zink 10 mg" }, country_prices: [] }, ["supplements"], parseProductName);
assert.equal(de.values.product_name, "Vitamin C + Zinc effervescent tablets");
assert.equal(de.values.active_ingredients, "Ascorbic acid 1000 mg; Zinc 10 mg");
assert.equal(autoComplete({ category: "pharma", values: { product_name: "Paracetamol 500 mg tablets" }, country_prices: [] }, ["pharma"], parseProductName).values.name_on_pack, undefined, "English names stay");
assert.equal(autoComplete({ category: "", values: { product_name: "Vitamin C 1000 mg Brausetabletten" }, country_prices: [] }, ["pharma", "supplements"], parseProductName).category, "supplements");
assert.equal(autoComplete({ category: "", values: { product_name: "TSH ELISA kit" }, country_prices: [] }, ["pharma"], parseProductName).category, "", "IVD not approved: no guess");
assert.equal(autoComplete({ category: "", values: { product_name: "Nitrile examination gloves" }, country_prices: [] }, ["health", "pharma"], parseProductName).category, "health");

// Ingredients: name, amount and unit separately
assert.deepEqual(parseIngredients("Vitamin C 1000 mg; Zinc 10 mg"), [{ name: "Vitamin C", amount: "1000", unit: "mg" }, { name: "Zinc", amount: "10", unit: "mg" }]);
assert.equal(serializeIngredients([{ name: "Zinc", amount: "", unit: "mg" }]), "Zinc ? mg");
assert.deepEqual(parseIngredients("Zinc ? mg"), [{ name: "Zinc", amount: "", unit: "mg" }]);
const half = { category: "supplements", values: { ...td[2].values, active_ingredients: "Zinc ? mg", valid_until: future }, country_prices: [] };
assert.equal(validateDraft(half, ALL).active_ingredients, "Add amount and unit for Zinc");

console.log("listing upload tests passed");

// Wanted lists (product requests): free-text forms and typical tender columns
assert.equal(matchOption("Film-coated tablets", DOSAGE_FORMS), "Tablet");
assert.equal(matchOption("Hartkapseln", DOSAGE_FORMS), "Capsule");
{
  const m = guessListingMapping(["No.", "Item description", "Active substance", "Form", "Pack", "Qty", "Max. price EUR", "Delivery"], WANTED_FIELDS);
  assert.equal(m.product_name, "Item description");
  assert.equal(m.units_per_pack, "Pack");
  assert.equal(m.quantity, "Qty");
  assert.equal(m.delivery_country, "Delivery");
  console.log("wanted list tests passed");
}

// Order terms of product requests: schedule only for annual quantities, codes in the payload
{
  const base = { category: "pharma", country_prices: [], values: { product_name: "Amoxicillin 500 mg capsules", active_ingredients: "Amoxicillin 500 mg",
    quantity: "8000", needed_by: "2099-01-31", delivery_country: "Iraq", order_type: "One-time order", registration_planned: "No" } };
  assert.deepEqual(validateDraft(base, ["pharma"], "2026-11-25", WANTED_FIELDS), {});
  const annual = { ...base, values: { ...base.values, order_type: "Annual quantity with partial deliveries" } };
  assert.equal(validateDraft(annual, ["pharma"], "2026-11-25", WANTED_FIELDS).delivery_schedule, "Required");
  annual.values.delivery_schedule = "Quarterly (4 deliveries)";
  annual.values.required_documents = "CoA, GMP certificate";
  annual.values.partial_deliveries = "Yes";
  const p = wantedToPayload(annual);
  assert.equal(p.order_type, "annual");
  assert.equal(p.delivery_schedule, "quarterly");
  assert.equal(p.partial_deliveries, null);
  assert.equal(p.registration_planned, false);
  assert.deepEqual(p.required_documents, ["CoA", "GMP certificate"]);
  const back = requestToDraft({ ...p, id: "x", quantity: 8000 });
  assert.equal(back.values.delivery_schedule, "Quarterly (4 deliveries)");
  assert.equal(back.values.registration_planned, "No");
  assert.equal(validateDraft({ ...base, values: { ...base.values, needed_by: "" } }, ["pharma"], "2026-11-25", WANTED_FIELDS).needed_by, "Required");
  console.log("order terms tests passed");
}
