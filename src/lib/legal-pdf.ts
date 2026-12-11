import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import { COMPANY } from "@/content/company";
import type { LegalDoc } from "@/content/legal-drafts";

// PDF copy of a legal text exactly as accepted (11.12.2026): attached to the confirmation email so the member keeps
// the full wording of the version. The texts themselves live in src/content/legal-drafts.ts (history in git).

const A4 = { w: 595.28, h: 841.89 };
const MARGIN = 56;
const WIDTH = A4.w - 2 * MARGIN;

// Standard PDF fonts only know Western characters: replace or drop the rest
const REPLACE: Record<string, string> = { "≥": ">=", "≤": "<=", "→": "->", "‑": "-", " ": " ", " ": " ", " ": " " };
function clean(font: PDFFont, text: string) {
  let out = "";
  for (const ch of text) {
    const c = REPLACE[ch] ?? ch;
    try {
      font.encodeText(c);
      out += c;
    } catch {
      out += "?";
    }
  }
  return out;
}

function wrap(font: PDFFont, text: string, size: number) {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) > WIDTH && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

export async function legalPdf(doc: LegalDoc, version: string, acceptance: string) {
  const pdf = await PDFDocument.create();
  pdf.setTitle(`${doc.title} – ${COMPANY.name} – version ${version}`);
  pdf.setAuthor(COMPANY.name);
  pdf.setCreationDate(new Date());
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  let page = pdf.addPage([A4.w, A4.h]);
  let y = A4.h - MARGIN;

  const write = (text: string, font: PDFFont, size: number, gapAfter: number, color = rgb(0.12, 0.16, 0.23)) => {
    for (const l of wrap(font, clean(font, text), size)) {
      if (y < MARGIN + size + 20) {
        page = pdf.addPage([A4.w, A4.h]);
        y = A4.h - MARGIN;
      }
      page.drawText(l, { x: MARGIN, y: y - size, size, font, color });
      y -= size * 1.4;
    }
    y -= gapAfter;
  };

  write(doc.title, bold, 18, 4);
  write(`${COMPANY.name} · B2B partner portal · Version ${version}`, regular, 10, 2, rgb(0.39, 0.45, 0.55));
  write(acceptance, regular, 10, 14, rgb(0.39, 0.45, 0.55));
  write(doc.intro, regular, 10, 10);
  for (const s of doc.sections) {
    write(s.title, bold, 11, 4);
    for (const p of s.paras) write(p, regular, 10, 6);
    y -= 6;
  }
  write(`${COMPANY.owner}, trading as ${COMPANY.name} · ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country} · ${COMPANY.email}`,
    regular, 8, 0, rgb(0.39, 0.45, 0.55));

  const pages = pdf.getPages();
  pages.forEach((p, i) => p.drawText(`${doc.title} · version ${version} · page ${i + 1} of ${pages.length}`,
    { x: MARGIN, y: 28, size: 8, font: regular, color: rgb(0.39, 0.45, 0.55) }));
  return Buffer.from(await pdf.save());
}
