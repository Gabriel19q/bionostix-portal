import * as XLSX from "xlsx";

// A seller's or manufacturer's own list: header row and data rows.
// tabs: the worksheets the rows come from (more than one when a workbook has several filled tabs).
export type Sheet = { headers: string[]; rows: unknown[][]; tabs?: { name: string; rows: number }[] };

const filled = (c: unknown) => c !== null && c !== undefined && String(c).trim() !== "";
const norm = (c: unknown) => String(c ?? "").toLowerCase().replace(/[*()]/g, "").replace(/\s+/g, " ").trim();

// A row that repeats the header (e.g. a second table further down the same tab, or a title "Product"):
// at least half of its filled cells are header names. It is not a product.
function isHeaderLike(row: unknown[], headerNames: Set<string>) {
  const cells = row.filter(filled);
  if (cells.length === 0) return false;
  const hits = cells.filter((c) => headerNames.has(norm(c))).length;
  return hits > 0 && hits * 2 >= cells.length;
}

// First row with at least 3 filled cells is taken as the header row
export function toSheet(grid: unknown[][]): Sheet {
  const headerIndex = grid.findIndex((r) => r.filter(filled).length >= 3);
  if (headerIndex < 0) throw new Error("Could not find a header row in this file.");
  const raw = grid[headerIndex];
  const width = Math.max(...grid.slice(headerIndex).map((r) => r.length));
  const headers: string[] = [];
  for (let i = 0; i < width; i++) {
    let h = filled(raw[i]) ? String(raw[i]).trim() : `Column ${i + 1}`;
    while (headers.includes(h)) h = `${h} (2)`;
    headers.push(h);
  }
  const headerNames = new Set(raw.filter(filled).map(norm));
  const rows = grid
    .slice(headerIndex + 1)
    .filter((r) => r.some(filled) && !isHeaderLike(r, headerNames));
  return { headers, rows };
}

// Several tabs into one list: columns with the same name are put together, others are added at the end
export function mergeSheets(parts: { name: string; sheet: Sheet }[]): Sheet {
  if (parts.length === 1) return { ...parts[0].sheet, tabs: [{ name: parts[0].name, rows: parts[0].sheet.rows.length }] };
  const headers: string[] = [];
  for (const p of parts) for (const h of p.sheet.headers) {
    if (/^Column \d+$/.test(h)) continue;
    if (!headers.some((x) => norm(x) === norm(h))) headers.push(h);
  }
  const rows: unknown[][] = [];
  for (const p of parts) {
    const index = p.sheet.headers.map((h) => headers.findIndex((x) => norm(x) === norm(h)));
    for (const r of p.sheet.rows) {
      const out: unknown[] = headers.map(() => null);
      index.forEach((j, i) => { if (j >= 0 && filled(r[i])) out[j] = r[i]; });
      if (out.some(filled)) rows.push(out);
    }
  }
  return { headers, rows, tabs: parts.map((p) => ({ name: p.name, rows: p.sheet.rows.length })) };
}

// Reads an Excel or CSV file in the browser. Excel: every tab with a list, except guide tabs of our template
export async function readSheetFile(file: File): Promise<Sheet> {
  if (/\.(csv|txt)$/i.test(file.name)) {
    const text = await file.text();
    const firstLine = text.split(/\r?\n/)[0] ?? "";
    const FS = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
    const wb = XLSX.read(text, { type: "string", FS, raw: true });
    const grid = XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: null });
    return toSheet(grid);
  }
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  return workbookToSheet(wb);
}

export function workbookToSheet(wb: XLSX.WorkBook): Sheet {
  const grid = (name: string) => XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, raw: true, defval: null });
  // The Bionostix template has a field guide and lists next to it: only "Upload template" holds products
  const template = wb.SheetNames.find((n) => n.toLowerCase() === "upload template");
  if (template) return mergeSheets([{ name: template, sheet: toSheet(grid(template)) }]);
  const parts: { name: string; sheet: Sheet }[] = [];
  for (const name of wb.SheetNames) {
    if (wb.Workbook?.Sheets?.find((s) => s.name === name)?.Hidden) continue;
    try {
      const sheet = toSheet(grid(name));
      if (sheet.rows.length > 0) parts.push({ name, sheet });
    } catch { /* tab without a list (cover page, notes): skipped */ }
  }
  if (parts.length === 0) throw new Error("Could not find a header row in this file.");
  return mergeSheets(parts);
}
