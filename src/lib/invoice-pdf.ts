import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { COMPANY } from "@/content/company";
import { A4, LEFT, RIGHT, INK, GREY, BLUE, money, date, iban, clean, wrap } from "@/lib/credit-note-pdf";

// Commission invoice to a seller and its cancellation invoice (17.12.2026). Same layout as the Word invoices and the
// referral credit notes. Built on request from the snapshot stored in the invoices table.
// Not in the public repository, set as environment variables: BIONOSTIX_IBAN, BIONOSTIX_BIC, BIONOSTIX_BANK_NAME,
// BIONOSTIX_ACCOUNT_HOLDER (default: owner and trading name), BIONOSTIX_TAX_NUMBER.

export type Invoice = {
  number: string;
  kind: "commission" | "cancellation";
  invoice_date: string;
  due_date: string | null;
  net_eur: number | string;
  vat_mode: "de_vat" | "reverse_charge" | "not_taxable";
  vat_eur: number | string;
  total_eur: number | string;
  cancels_number?: string | null;
  customer: { name: string; address: string | null; country: string; vat_id: string | null; seller_code?: string | null };
  details: {
    order_number: string; product: string | null; quantity: number; unit_price: number | string;
    order_value: number | string; commission_pct: number | string; accepted_at: string;
  };
};

export function bankDetails() {
  const ibanNo = process.env.BIONOSTIX_IBAN?.replace(/\s/g, "").toUpperCase() || null;
  return {
    holder: process.env.BIONOSTIX_ACCOUNT_HOLDER?.trim() || `${COMPANY.owner}, ${COMPANY.name}`,
    iban: ibanNo ? iban(ibanNo) : null,
    bic: process.env.BIONOSTIX_BIC?.trim() || null,
    bank: process.env.BIONOSTIX_BANK_NAME?.trim() || null,
  };
}

const pct = (v: number | string) => Number(v).toLocaleString("en-GB", { maximumFractionDigits: 2 });

export async function invoicePdf(inv: Invoice) {
  const cancellation = inv.kind === "cancellation";
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${cancellation ? "Cancellation invoice" : "Invoice"} ${inv.number} – ${COMPANY.name}`);
  pdf.setAuthor(COMPANY.name);
  pdf.setCreationDate(new Date());
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([A4.w, A4.h]);
  const text = (s: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    page.drawText(clean(font, s), { x, y, size, font, color });
  const textRight = (s: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    page.drawText(clean(font, s), { x: x - font.widthOfTextAtSize(clean(font, s), size), y, size, font, color });
  const rule = (y: number, from = LEFT, to = RIGHT, thickness = 1, color = INK) =>
    page.drawLine({ start: { x: from, y }, end: { x: to, y }, thickness, color });

  // Sender line and address block
  text(`${COMPANY.owner} | ${COMPANY.name} | ${COMPANY.street} | ${COMPANY.city}`, LEFT, 760, 7.5, regular, BLUE);
  let y = 735;
  const c = inv.customer;
  for (const l of [c.name, ...(c.address ?? "").split(",").map((p) => p.trim()).filter(Boolean), c.country]) {
    text(l, LEFT, y, 11);
    y -= 14;
  }
  if (c.vat_id) text(`VAT ID: ${c.vat_id}`, LEFT, y - 4, 9, regular, GREY);

  textRight("Date", RIGHT, 700, 10, bold);
  textRight(date(inv.invoice_date), RIGHT, 686);
  if (inv.due_date && !cancellation) {
    textRight("Due date", RIGHT, 664, 10, bold);
    textRight(date(inv.due_date), RIGHT, 650);
  }

  text(`${cancellation ? "Cancellation invoice" : "Invoice"} No. ${inv.number}`, LEFT, 600, 22);
  text(cancellation ? `Stornorechnung zu Rechnung ${inv.cancels_number ?? ""}` : "Rechnung", LEFT, 582, 11, regular, GREY);
  y = 556;
  const intro = cancellation
    ? `This cancellation invoice cancels our invoice ${inv.cancels_number ?? ""} in full.`
    : "For the order concluded through the Bionostix Germany partner portal, we invoice the commission agreed in the seller terms:";
  for (const l of wrap(regular, intro, 10, RIGHT - LEFT)) { text(l, LEFT, y); y -= 14; }

  // Item table
  y -= 14;
  rule(y);
  y -= 22;
  text("Pos.", LEFT + 4, y, 10, bold);
  text("Description", LEFT + 44, y, 10, bold);
  textRight("Amount (EUR)", RIGHT - 4, y, 10, bold);
  y -= 26;
  text("1", LEFT + 4, y, 9);
  const d = inv.details;
  const desc = [
    `Commission ${pct(d.commission_pct)} % for order ${d.order_number}, concluded on ${date(d.accepted_at)}`,
    `${d.product ?? "Product"}: ${Number(d.quantity).toLocaleString("de-DE")} x EUR ${money(d.unit_price)} = EUR ${money(d.order_value)} (net order value)`,
  ];
  let dy = y;
  for (const line of desc) for (const l of wrap(regular, line, 9, RIGHT - LEFT - 170)) { text(l, LEFT + 44, dy, 9); dy -= 13; }
  textRight(money(inv.net_eur), RIGHT - 4, y, 9);
  y = dy - 30;

  // Totals
  const col = RIGHT - 210;
  textRight("Net amount", RIGHT - 90, y, 11);
  textRight(money(inv.net_eur), RIGHT - 4, y, 11);
  y -= 12;
  rule(y, col, RIGHT);
  y -= 20;
  const vatLabel = inv.vat_mode === "de_vat" ? "VAT 19.00 %" : inv.vat_mode === "reverse_charge" ? "VAT 0.00 % (reverse charge)" : "VAT 0.00 % (not taxable)";
  textRight(vatLabel, RIGHT - 90, y, 11);
  textRight(money(inv.vat_eur), RIGHT - 4, y, 11);
  y -= 12;
  rule(y, col, RIGHT);
  y -= 22;
  textRight(cancellation ? "Total" : "Amount due", RIGHT - 90, y, 12, bold);
  textRight(money(inv.total_eur), RIGHT - 4, y, 12, bold);
  y -= 12;
  rule(y, col, RIGHT, 1, rgb(0.37, 0.64, 0.29));

  // Notes
  y -= 40;
  const bank = bankDetails();
  const notes = [
    inv.vat_mode === "reverse_charge"
      ? `Reverse charge: the recipient of the service is liable for VAT (Art. 196 VAT Directive). VAT ID of the recipient: ${c.vat_id ?? "–"}.`
      : "",
    inv.vat_mode === "not_taxable"
      ? "Not taxable in Germany: place of supply in the country of the recipient (§ 3a (2) UStG)."
      : "",
    cancellation
      ? "No payment is due for the cancelled invoice. If you have already paid it, we will refund the amount."
      : `Please transfer the amount due by ${inv.due_date ? date(inv.due_date) : "the due date"} to ${bank.holder}` +
        (bank.iban ? `, IBAN ${bank.iban}` : "") + (bank.bic ? `, BIC ${bank.bic}` : "") + (bank.bank ? ` (${bank.bank})` : "") +
        `, quoting the invoice number ${inv.number} as reference.`,
    `Date of service: ${date(d.accepted_at)} (conclusion of the order through the partner portal).`,
  ].filter(Boolean);
  for (const note of notes) {
    for (const l of wrap(regular, note, 8.5, RIGHT - LEFT)) { text(l, LEFT, y, 8.5, regular, GREY); y -= 12; }
    y -= 6;
  }

  // Footer
  const tax = process.env.BIONOSTIX_TAX_NUMBER?.trim();
  const fy = 92;
  [`${COMPANY.owner}`, `trading as ${COMPANY.name}`, COMPANY.street, COMPANY.city]
    .forEach((l, i) => text(l, LEFT, fy - i * 11, 8, regular, GREY));
  [`VAT ID: ${COMPANY.vatId ?? "–"}`, ...(tax ? [`Tax number: ${tax}`] : []), COMPANY.email, ...(COMPANY.phone ? [`Tel.: ${COMPANY.phone}`] : [])]
    .forEach((l, i) => text(l, LEFT + 165, fy - i * 11, 8, regular, GREY));
  [bank.holder, ...(bank.iban ? [`IBAN ${bank.iban}`] : []), ...(bank.bic ? [`BIC ${bank.bic}`] : []), ...(bank.bank ? [bank.bank] : [])]
    .forEach((l, i) => text(l, LEFT + 300, fy - i * 11, 8, regular, GREY));

  return Buffer.from(await pdf.save());
}
