import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { COMPANY } from "@/content/company";

// Credit note (Gutschrift, self-billing) for a referral reward (17.12.2026). Layout follows the Word invoices of
// Bionostix Germany: sender line, address block, date, number, item table, totals, payment note, footer.
// The data is a snapshot stored with the reward (referral_rewards); the PDF is built from it on request.
// The tax number of Bionostix is not in the public repository: environment variable BIONOSTIX_TAX_NUMBER.

export type CreditNote = {
  credit_note_number: string;
  credit_note_date: string;
  order_number: string;
  reward_eur: number | string;
  vat_mode: "de_vat" | "reverse_charge";
  vat_eur: number | string;
  total_eur: number | string;
  payout_method: "transfer" | "offset";
  referred_company: string;
  supplier: {
    name: string; address: string | null; country: string; vat_id: string | null;
    account_holder: string | null; iban: string | null; bic: string | null;
  };
};

export const A4 = { w: 595.28, h: 841.89 };
export const LEFT = 64;
export const RIGHT = A4.w - 64;
export const INK = rgb(0.13, 0.13, 0.13);
export const GREY = rgb(0.33, 0.33, 0.33);
export const BLUE = rgb(0.07, 0.27, 0.73);

export const money = (v: number | string) =>
  Number(v).toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const date = (iso: string) => { const [y, m, d] = iso.slice(0, 10).split("-"); return `${d}.${m}.${y}`; };
export const iban = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

// Standard fonts only know Western characters
export function clean(font: PDFFont, text: string) {
  let out = "";
  for (const ch of text) {
    try { font.encodeText(ch); out += ch; } catch { out += "?"; }
  }
  return out;
}

export function wrap(font: PDFFont, text: string, size: number, width: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of clean(font, text).split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > width && line) { lines.push(line); line = word; } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function creditNotePdf(n: CreditNote) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`Credit note ${n.credit_note_number} – ${COMPANY.name}`);
  pdf.setAuthor(COMPANY.name);
  pdf.setCreationDate(new Date());
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page: PDFPage = pdf.addPage([A4.w, A4.h]);
  const text = (s: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    page.drawText(clean(font, s), { x, y, size, font, color });
  const textRight = (s: string, x: number, y: number, size = 10, font = regular, color = INK) =>
    page.drawText(clean(font, s), { x: x - font.widthOfTextAtSize(clean(font, s), size), y, size, font, color });
  const rule = (y: number, from = LEFT, to = RIGHT, thickness = 1, color = INK) =>
    page.drawLine({ start: { x: from, y }, end: { x: to, y }, thickness, color });

  // Sender line and address block (the referrer receives the credit note)
  text(`${COMPANY.owner} | ${COMPANY.name} | ${COMPANY.street} | ${COMPANY.city}`, LEFT, 760, 7.5, regular, BLUE);
  let y = 735;
  const s = n.supplier;
  for (const l of [s.name, ...(s.address ?? "").split(",").map((p) => p.trim()).filter(Boolean), s.country]) {
    text(l, LEFT, y, 11);
    y -= 14;
  }
  if (s.vat_id) { text(`VAT ID: ${s.vat_id}`, LEFT, y - 4, 9, regular, GREY); }

  textRight("Date", RIGHT, 700, 10, bold);
  textRight(date(n.credit_note_date), RIGHT, 686);

  text(`Credit note No. ${n.credit_note_number}`, LEFT, 600, 22);
  text("Gutschrift", LEFT, 582, 11, regular, GREY);
  y = 556;
  for (const l of wrap(regular, "Thank you for referring a business partner to the Bionostix Germany partner portal. " +
    "In accordance with our referral terms, we credit you with the following amount:", 10, RIGHT - LEFT)) {
    text(l, LEFT, y); y -= 14;
  }

  // Item table
  y -= 14;
  rule(y);
  y -= 22;
  text("Pos.", LEFT + 4, y, 10, bold);
  text("Description", LEFT + 44, y, 10, bold);
  textRight("Amount (EUR)", RIGHT - 4, y, 10, bold);
  y -= 26;
  text("1", LEFT + 4, y, 9);
  const desc = [
    `Referral reward: referral of ${n.referred_company} to the partner portal`,
    `First completed transaction of the referred company (order ${n.order_number})`,
  ];
  let dy = y;
  for (const d of desc) for (const l of wrap(regular, d, 9, RIGHT - LEFT - 170)) { text(l, LEFT + 44, dy, 9); dy -= 13; }
  textRight(money(n.reward_eur), RIGHT - 4, y, 9);
  y = dy - 30;

  // Totals
  const col = RIGHT - 210;
  textRight("Net amount", RIGHT - 90, y, 11);
  textRight(money(n.reward_eur), RIGHT - 4, y, 11);
  y -= 12;
  rule(y, col, RIGHT);
  y -= 20;
  if (n.vat_mode === "de_vat") {
    textRight("VAT 19.00 %", RIGHT - 90, y, 11);
    textRight(money(n.vat_eur), RIGHT - 4, y, 11);
  } else {
    textRight("VAT 0.00 % (reverse charge)", RIGHT - 90, y, 11);
    textRight(money(0), RIGHT - 4, y, 11);
  }
  y -= 12;
  rule(y, col, RIGHT);
  y -= 22;
  textRight("Credit amount", RIGHT - 90, y, 12, bold);
  textRight(money(n.total_eur), RIGHT - 4, y, 12, bold);
  y -= 12;
  rule(y, col, RIGHT, 1, rgb(0.37, 0.64, 0.29));

  // Notes
  y -= 40;
  const notes = [
    "This credit note is issued by the recipient of the service (self-billing, Gutschrift, § 14 (2) sentence 2 UStG) " +
      "under the referral terms of the partner portal. Please inform us without delay if any detail is incorrect.",
    n.vat_mode === "reverse_charge"
      ? "Reverse charge: the recipient of the service is liable for VAT (§ 13b UStG, Art. 196 VAT Directive). " +
        `VAT ID of the recipient: ${COMPANY.vatId ?? "–"}.`
      : "",
    n.payout_method === "transfer"
      ? `We transfer the credit amount to: ${s.account_holder ?? s.name}, IBAN ${iban(s.iban ?? "")}${s.bic ? `, BIC ${s.bic}` : ""}.`
      : "The credit amount is set off against your next commission invoice.",
  ].filter(Boolean);
  for (const note of notes) {
    for (const l of wrap(regular, note, 8.5, RIGHT - LEFT)) { text(l, LEFT, y, 8.5, regular, GREY); y -= 12; }
    y -= 6;
  }

  // Footer: Bionostix data (recipient of the service)
  const tax = process.env.BIONOSTIX_TAX_NUMBER?.trim();
  const fy = 92;
  [`${COMPANY.owner}`, `trading as ${COMPANY.name}`, COMPANY.street, COMPANY.city]
    .forEach((l, i) => text(l, LEFT, fy - i * 11, 8, regular, GREY));
  [`VAT ID: ${COMPANY.vatId ?? "–"}`, ...(tax ? [`Tax number: ${tax}`] : []), COMPANY.email, ...(COMPANY.phone ? [`Tel.: ${COMPANY.phone}`] : [])]
    .forEach((l, i) => text(l, LEFT + 230, fy - i * 11, 8, regular, GREY));

  return Buffer.from(await pdf.save());
}
