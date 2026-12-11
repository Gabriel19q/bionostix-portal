"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CATEGORY_LABEL, type Category } from "@/lib/categories";
import {
  DOCUMENTS, FIELDS, FIELD_BY_KEY, OFFER_GROUPS, PACKAGING_OPTIONS, STRENGTH_UNITS, autoComplete, groupOf, guessListingMapping,
  parseCountryRule, parseIngredients, rowsToDrafts, serializeIngredients, validateDraft, type Draft, type FieldDef, type Ingredient,
} from "@/lib/listing";
import { readSheetFile, type Sheet } from "@/lib/sheet";
import { parseProductName } from "@/lib/product-name";
import { eur } from "@/lib/format";
import { COUNTRIES } from "@/lib/countries";
import { adminPrepareListingsAction, adminPrepareProductRequestsAction, saveListingsAction, saveProductRequestsAction, saveUploadDraftAction } from "../actions";
import { WANTED_BY_KEY, WANTED_FIELDS } from "@/lib/wanted";

type Step = "file" | "map" | "mask";

// Fields that make sense to set for all rows at once (often missing in sellers' lists)
const REQUEST_BULK_KEYS = ["category", "order_type", "delivery_schedule", "needed_by", "delivery_country", "registration_planned",
  "required_documents", "unit", "dosage_form"];
const BULK_KEYS = ["category", "incoterm", "incoterm_place", "valid_until", "packaging_language", "expiry", "lead_time_days",
  "moq", "accepts_price_proposals", "buyers", "ship", "documents_available", "unit", "brand"];

export function UploadWizard({ approved, initial, sellerCompanyId, mode = "offers", buyerCompanyId, confirm, resumed }: {
  confirm?: boolean; // the buyer confirms search requests prepared by Bionostix
  resumed?: boolean; // continuing the unfinished rows kept from an earlier upload
  approved: Category[]; initial: Draft[] | null;
  sellerCompanyId?: string; // set when an admin prepares offers for a seller
  mode?: "offers" | "requests"; // offers of a seller, or search requests (wanted list) of a buyer
  buyerCompanyId?: string; // set when an admin prepares search requests for a buyer
}) {
  const isRequests = mode === "requests";
  const fields = isRequests ? WANTED_FIELDS : FIELDS;
  const byKey = isRequests ? WANTED_BY_KEY : FIELD_BY_KEY;
  const bulkKeys = isRequests ? REQUEST_BULK_KEYS : BULK_KEYS;
  const noun = isRequests ? "search request" : "listing";
  const router = useRouter();
  const [step, setStep] = useState<Step>(initial ? "mask" : "file");
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [fileName, setFileName] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [defaultCategory, setDefaultCategory] = useState<Category | "">(approved.length === 1 ? approved[0] : "");
  const [drafts, setDrafts] = useState<Draft[]>(initial ?? []);
  const [open, setOpen] = useState<number | null>(initial ? 0 : null);
  const [onlyProblems, setOnlyProblems] = useState(false);
  const [showAll, setShowAll] = useState<number[]>([]);
  const [bulkKey, setBulkKey] = useState(approved.length > 1 ? "category" : "incoterm");
  const [bulkValue, setBulkValue] = useState("");
  const [over, setOver] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const errors = useMemo(() => drafts.map((d) => validateDraft(d, approved, undefined, fields)), [drafts, approved, fields]);
  const problemCount = errors.filter((e) => Object.keys(e).length > 0).length;
  const completeCount = drafts.length - problemCount;
  // Customers may submit the complete rows and keep the rest for later (not when Bionostix prepares rows,
  // not when confirming prepared rows and not when editing one existing row)
  const canKeep = !buyerCompanyId && !sellerCompanyId && !confirm && !(drafts.length === 1 && drafts[0].id);
  const kind = isRequests ? "requests" as const : "listings" as const;
  const listPage = isRequests ? "/portal/sourcing" : "/portal/sell";

  async function onFile(file: File | undefined) {
    setError(null);
    if (!file) return;
    if (!/\.(xlsx|xls|csv|txt)$/i.test(file.name)) {
      setError("Please use an Excel (.xlsx, .xls) or CSV file.");
      return;
    }
    try {
      const s = await readSheetFile(file);
      // Drop the hint row of the Bionostix template
      s.rows = s.rows.filter((r) => String(r[0] ?? "").trim() !== "Choose from list");
      if (s.rows.length === 0) throw new Error("The list has no rows.");
      if (s.rows.length > 2000) throw new Error("Please upload at most 2,000 rows at once.");
      setSheet(s);
      setFileName(file.name);
      const guessed = guessListingMapping(s.headers, fields);
      setMapping(guessed);
      toMask(s, guessed); // straight to the form; the column matching can be changed there if needed
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not read this file.");
    }
  }

  function toMask(sh: Sheet | null = sheet, map: Record<string, string> = mapping) {
    if (!sh) return;
    const rows = rowsToDrafts(sh.headers, sh.rows, map, defaultCategory, fields)
      .map((d) => autoComplete(d, approved, parseProductName));
    setDrafts(rows);
    setOpen(null);
    setOnlyProblems(rows.some((d) => Object.keys(validateDraft(d, approved, undefined, fields)).length > 0));
    setStep("mask");
  }

  function update(i: number, patch: Partial<Draft> | ((d: Draft) => Draft)) {
    setDrafts((list) => list.map((d, j) => (j === i ? (typeof patch === "function" ? patch(d) : { ...d, ...patch }) : d)));
  }
  function setValue(i: number, key: string, value: string) {
    // Editing a field confirms it: it is no longer marked as suggested
    // and keeps it on screen: otherwise the field vanished as soon as the first valid character was typed
    update(i, (d) => ({
      ...d, values: { ...d.values, [key]: value }, suggested: (d.suggested ?? []).filter((k) => k !== key),
      edited: (d.edited ?? []).includes(key) ? d.edited : [...(d.edited ?? []), key],
    }));
  }

  function applyBulk() {
    if (bulkKey === "category") {
      if (bulkValue) setDrafts((list) => list.map((d) => ({ ...d, category: bulkValue as Category })));
      return;
    }
    setDrafts((list) => list.map((d) => ({ ...d, values: { ...d.values, [bulkKey]: bulkValue } })));
  }

  async function onSave() {
    setBusy(true);
    setError(null);
    const complete = drafts.filter((_, i) => Object.keys(errors[i]).length === 0);
    const rest = drafts.filter((_, i) => Object.keys(errors[i]).length > 0);
    const res = isRequests
      ? (buyerCompanyId ? await adminPrepareProductRequestsAction(buyerCompanyId, complete) : await saveProductRequestsAction(complete))
      : sellerCompanyId ? await adminPrepareListingsAction(sellerCompanyId, complete) : await saveListingsAction(complete);
    if (!res.ok) {
      setBusy(false);
      setError(res.error);
      return;
    }
    let kept = 0;
    if (canKeep && (resumed || rest.length > 0)) {
      const k = await saveUploadDraftAction(kind, rest, resumed ? "replace" : "append");
      if (!k.ok) {
        setBusy(false);
        setDrafts(rest);
        setError(`${res.saved} ${noun}(s) saved. The rest could not be kept: ${k.error}`);
        return;
      }
      kept = rest.length;
    }
    setBusy(false);
    router.push(isRequests
      ? (buyerCompanyId ? `/admin/import-requests?buyer=${buyerCompanyId}&done=${res.saved}` : `/portal/sourcing${kept ? `?kept=${kept}` : ""}`)
      : sellerCompanyId ? `/admin/import?seller=${sellerCompanyId}&done=${res.saved}` : `/portal/sell${kept ? `?kept=${kept}` : ""}`);
    router.refresh();
  }

  // Keep all rows as they are and continue later; nothing is submitted or published
  async function onKeep() {
    setBusy(true);
    setError(null);
    const k = await saveUploadDraftAction(kind, drafts, resumed ? "replace" : "append");
    setBusy(false);
    if (!k.ok) {
      setError(k.error);
      return;
    }
    router.push(`${listPage}?kept=${drafts.length}`);
    router.refresh();
  }

  if (step === "file") {
    return (
      <div className="card max-w-3xl space-y-5">
        <p className="text-sm text-slate-600">
          {isRequests
            ? "Upload your list of wanted products as it is (Excel or CSV). The portal reads your columns, fills in the form and shows what is still missing. We then show you matching listings."
            : "Upload your own stock list as it is (Excel or CSV). The portal reads your columns, fills in the listing form and shows what is still missing. Nothing is published before you confirm."}
        </p>
        {approved.length > 1 && (
          <div className="max-w-sm">
            <label className="label" htmlFor="defcat">Category of the products in this list</label>
            <select id="defcat" className="input" value={defaultCategory} onChange={(e) => setDefaultCategory(e.target.value as Category)}>
              <option value="">Mixed – set per row</option>
              {approved.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
            </select>
          </div>
        )}
        <div
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); onFile(e.dataTransfer.files?.[0]); }}
          className={`flex flex-col items-center gap-3 rounded-md border-2 border-dashed px-6 py-10 text-center text-sm ${
            over ? "border-brand-600 bg-brand-50" : "border-slate-300 bg-slate-50"}`}
        >
          <p className="font-bold">Drag your list here</p>
          <p className="text-slate-500">or</p>
          <label className="btn-secondary cursor-pointer">
            Choose file
            <input type="file" accept=".xlsx,.xls,.csv,.txt" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
          </label>
          <p className="text-xs text-slate-500">Excel (.xlsx, .xls) or CSV · all tabs · up to 2,000 rows</p>
        </div>
        {!isRequests && <p className="text-sm text-slate-600">
          Optional: <a href="/templates/Bionostix-Offer-Upload-Template.xlsx" className="text-brand-600 underline">download our
          template</a> to see which information we need for each category.
        </p>}
        {error && <p className="text-sm text-danger">{error}</p>}
      </div>
    );
  }

  if (step === "map" && sheet) {
    const sample = (header: string) => {
      const i = sheet.headers.indexOf(header);
      const v = sheet.rows.find((r) => r[i] !== null && r[i] !== undefined && String(r[i]).trim() !== "")?.[i];
      return v === undefined ? "" : String(v).slice(0, 40);
    };
    // Only the fields of the categories this seller may sell
    const relevant = fields.filter((f) => f.hints.length > 0 && approved.some((c) => f.need[c] !== "N"));
    const withStrength = approved.some((c) => c === "pharma" || c === "supplements");
    const mappable = [
      ...(approved.length > 1 ? [{ key: "category", label: "Category" }] : []),
      ...relevant.flatMap((f) => f.key === "active_ingredients" && withStrength
        ? [f, { key: "strength", label: "Strength (if a separate column)" }] : [f]),
    ];
    return (
      <div className="card space-y-4">
        <div>
          <h2 className="font-bold">Change which column is which</h2>
          <p className="text-sm text-slate-600">
            {fileName}: {sheet.rows.length} row(s). Only needed if we read a column wrongly. Changes you made in the form
            are replaced when you apply.
          </p>
        </div>
        <div className="grid gap-x-6 gap-y-2 md:grid-cols-2">
          {mappable.map((f) => (
            <div key={f.key} className="grid grid-cols-[11rem_1fr] items-center gap-2 text-sm">
              <label htmlFor={`map-${f.key}`} className="font-medium">{f.label}</label>
              <div>
                <select id={`map-${f.key}`} className="input py-1" value={mapping[f.key] ?? ""}
                  onChange={(e) => setMapping((m) => ({ ...m, [f.key]: e.target.value }))}>
                  <option value="">– not in my list –</option>
                  {sheet.headers.map((h) => <option key={h} value={h}>{h}</option>)}
                </select>
                {mapping[f.key] && <p className="truncate text-xs text-slate-500">e.g. {sample(mapping[f.key])}</p>}
              </div>
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <button className="btn-secondary" onClick={() => setStep("mask")}>Cancel</button>
          <button className="btn-primary" onClick={() => toMask()}>Apply</button>
        </div>
      </div>
    );
  }

  // Mask
  const visible = drafts.map((d, i) => ({ d, i })).filter(({ d, i }) => !onlyProblems || Object.keys(errors[i]).length > 0 || (d.edited?.length ?? 0) > 0);
  const labelOf = (k: string) => (k === "category" ? "Category" : k === "strength" ? "Strength" : byKey[k]?.label ?? k);
  const used = Object.entries(mapping).filter(([, h]) => h);
  const unused = sheet ? sheet.headers.filter((h) => h && !used.some(([, x]) => x === h)) : [];
  return (
    <div className="space-y-4">
      {sheet && !initial && (
        <div className="card space-y-1 text-sm">
          <p>
            <strong>{fileName}</strong>: {sheet.rows.length} row(s) read
            {(sheet.tabs?.length ?? 0) > 1 && <> from {sheet.tabs!.length} tabs ({sheet.tabs!.map((t) => `${t.name}: ${t.rows}`).join(", ")})</>}.{" "}
            <button type="button" className="text-brand-600 underline" onClick={() => setStep("map")}>Change column matching</button>
          </p>
          <p className="text-xs text-slate-600">
            We read: {used.map(([k, h]) => `${h} → ${labelOf(k)}`).join(" · ") || "no columns"}
            {unused.length > 0 && <> · Not used: {unused.join(", ")}</>}
          </p>
        </div>
      )}
      {drafts.length > 1 && (
        <div className="card space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              <strong>{drafts.length}</strong> {noun}(s) ·{" "}
              {problemCount === 0
                ? <span className="font-bold text-success">all complete</span>
                : <span className="font-bold text-danger">{problemCount} with missing or invalid information</span>}
            </p>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={onlyProblems} onChange={(e) => setOnlyProblems(e.target.checked)} />
              Show only {noun}s with problems
            </label>
          </div>
          <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3 text-sm">
            <div>
              <label className="label" htmlFor="bulk-key">Set for all {noun}s</label>
              <select id="bulk-key" className="input py-1" value={bulkKey} onChange={(e) => { setBulkKey(e.target.value); setBulkValue(""); }}>
                {bulkKeys.map((k) => <option key={k} value={k}>{k === "category" ? "Category" : byKey[k].label}</option>)}
              </select>
            </div>
            <div className="min-w-56 flex-1">
              {bulkKey === "category" ? (
                <select id="bulk-value" className="input" value={bulkValue} onChange={(e) => setBulkValue(e.target.value)}>
                  <option value="">Select…</option>
                  {approved.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                </select>
              ) : (
                <FieldInput field={byKey[bulkKey]} value={bulkValue} onChange={setBulkValue} id="bulk-value" />
              )}
            </div>
            <button className="btn-secondary" onClick={applyBulk}>Apply to all</button>
          </div>
        </div>
      )}

      {visible.length === 0 && <div className="card text-sm text-slate-600">No {noun}s with problems.</div>}

      {visible.map(({ d, i }) => {
        const e = errors[i];
        const n = Object.keys(e).length;
        const isOpen = open === i || drafts.length === 1;
        const suggested = new Set(d.suggested ?? []);
        const full = showAll.includes(i) || initial?.length === 1;
        return (
          <div key={i} className={`card space-y-4 ${n > 0 ? "border-danger" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setOpen(isOpen ? null : i)}>
                <span className="font-bold">{d.values.product_name || `Untitled ${noun}`}</span>
                <span className="text-sm text-slate-500">
                  {d.category ? ` · ${CATEGORY_LABEL[d.category]}` : ""}{d.values.price && Number(d.values.price) > 0 ? ` · ${eur(Number(d.values.price))}` : ""}{d.values.quantity && isRequests ? ` · ${d.values.quantity} packs` : ""}
                </span>
                {isRequests && (
                  <span className="block text-sm text-slate-600">
                    {[d.values.active_ingredients, d.values.dosage_form, d.values.test_parameter, d.values.product_type, d.values.size_variant,
                      d.values.units_per_pack ? `${d.values.units_per_pack} ${d.values.unit ?? ""}`.trim() : "",
                      d.values.target_price ? `target ${eur(Number(d.values.target_price))} / pack` : "",
                      d.values.delivery_country ? `to ${d.values.delivery_country}` : ""].filter(Boolean).join(" · ")}
                  </span>
                )}
              </button>
              <div className="flex items-center gap-3">
                <span className={n > 0 ? "tag-danger" : "tag-success"}>{n > 0 ? `${n} to fix` : "Complete"}</span>
                {drafts.length > 1 && (
                  <button type="button" className="text-sm text-slate-500 underline"
                    onClick={() => { setDrafts((l) => l.filter((_, j) => j !== i)); setOpen(null); }}>
                    Remove
                  </button>
                )}
              </div>
            </div>

            {isOpen && (
              <div className="space-y-4 border-t border-slate-100 pt-4">
                <div className="max-w-sm">
                  <label className="label" htmlFor={`cat-${i}`}>Category <span className="text-danger">*</span></label>
                  <select id={`cat-${i}`} className={`input ${e.category ? "input-error" : ""}`} value={d.category}
                    onChange={(ev) => update(i, (x) => ({ ...x, category: ev.target.value as Category, suggested: (x.suggested ?? []).filter((k) => k !== "category") }))}>
                    <option value="">Select…</option>
                    {approved.map((c) => <option key={c} value={c}>{CATEGORY_LABEL[c]}</option>)}
                  </select>
                  {e.category ? <p className="field-error">{e.category}</p>
                    : suggested.has("category") && <p className="mt-1 text-xs font-bold text-attention">Suggested – please check</p>}
                </div>
                {d.category && (() => {
                  const shown = fields.filter((f) => f.need[d.category as Category] !== "N" && (!f.when || f.when(d.values)))
                    .filter((f) => !f.key.endsWith("_other") || d.values[f.key.replace(/_other$/, "")] === "Other")
                    // Only what is unclear: missing, invalid or filled in by the portal. "Show all fields" for the rest.
                    .filter((f) => full || e[f.key] || suggested.has(f.key) || d.edited?.includes(f.key) || (f.key.endsWith("_other") && e[f.key]));
                  const cell = (f: FieldDef) => (
                    <div key={f.key} className={f.type === "documents" || f.type === "countryRule" ? "md:col-span-3" : ""}>
                      <label className="label" htmlFor={`f-${i}-${f.key}`}>
                        {f.labelFor ? f.labelFor(d.values) : f.label} {f.need[d.category as Category] === "R" && <span className="text-danger">*</span>}
                      </label>
                      <FieldInput field={f} value={d.values[f.key] ?? ""} invalid={!!e[f.key]}
                        onChange={(v) => setValue(i, f.key, v)} id={`f-${i}-${f.key}`} />
                      {e[f.key] ? <p className="field-error">{e[f.key]}</p>
                        : suggested.has(f.key) && <p className="mt-1 text-xs font-bold text-attention">Suggested – please check</p>}
                      {f.help && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
                    </div>
                  );
                  // Offers with all fields: in blocks; optional blocks folded unless something needs attention there
                  if (isRequests || !full) return <div className="grid gap-4 md:grid-cols-3">{shown.map(cell)}</div>;
                  return (
                    <div className="space-y-5">
                      {OFFER_GROUPS.map((g) => {
                        const inGroup = shown.filter((f) => groupOf(f.key) === g.id);
                        if (inGroup.length === 0) return null;
                        const body = <div className="grid gap-4 md:grid-cols-3">{inGroup.map(cell)}</div>;
                        if (!g.folded) {
                          return (
                            <section key={g.id} className="space-y-3 border-t border-slate-100 pt-4 first:border-t-0 first:pt-0">
                              <h3 className="text-sm font-bold uppercase tracking-wide text-slate-600">{g.title}</h3>
                              {body}
                            </section>
                          );
                        }
                        const attention = inGroup.some((f) => e[f.key]);
                        return (
                          <details key={g.id} open={attention} className="rounded-md border border-slate-200 p-3">
                            <summary className="cursor-pointer text-sm font-bold uppercase tracking-wide text-slate-600">{g.title}</summary>
                            <div className="mt-3 space-y-3">
                              {g.hint && <p className="text-xs text-slate-500">{g.hint}</p>}
                              {body}
                            </div>
                          </details>
                        );
                      })}
                    </div>
                  );
                })()}
                {d.category && initial?.length !== 1 && (
                  <button type="button" className="text-sm text-brand-600 underline"
                    onClick={() => setShowAll((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))}>
                    {full ? "Show only fields to check" : "Show all fields"}
                  </button>
                )}
              </div>
            )}
          </div>
        );
      })}

      {!isRequests && drafts.length === 1 && drafts[0].values.for_request_id && (
        // Listing made for one buyer's search request (02.12.2026): the seller decides whether all buyers see it too
        <label className="card flex items-start gap-3 py-3 text-sm">
          <input type="checkbox" className="mt-1" checked={drafts[0].values.public !== "No"}
            onChange={(e) => setDrafts((ds) => [{ ...ds[0], values: { ...ds[0].values, public: e.target.checked ? "Yes" : "No" } }])} />
          <span>
            <strong>Also show this listing to all buyers</strong> under Product listings.
            <span className="block text-slate-600">
              If you leave this empty, only the buyer of this search request sees it. That buyer can confirm the order directly at
              your price; the contract is then concluded without a further request.
            </span>
          </span>
        </label>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {!initial && <button className="btn-secondary" onClick={() => setStep("file")}>Back</button>}
        <button className="btn-primary" disabled={busy || completeCount === 0 || (problemCount > 0 && !canKeep)} onClick={onSave}>
          {busy ? (isRequests && !buyerCompanyId ? "Submitting…" : "Saving…")
            : canKeep && problemCount > 0
              ? (isRequests ? `Submit ${completeCount} complete search request(s)` : `Publish ${completeCount} complete listing(s)`)
            : buyerCompanyId ? `Send ${drafts.length} search request(s) to the buyer`
            : confirm ? `Confirm ${drafts.length} search request(s)`
            : isRequests ? (drafts.length === 1 ? "Submit search request" : `Submit ${drafts.length} search requests`)
            : sellerCompanyId ? `Send ${drafts.length} listing(s) to the seller`
            : drafts.length === 1 ? "Save listing" : `Publish ${drafts.length} listings`}
        </button>
        {canKeep && drafts.length > 0 && (
          <button className="btn-secondary" disabled={busy} onClick={onKeep}>Save all and continue later</button>
        )}
        {problemCount > 0 && (canKeep
          ? <span className="text-sm text-slate-600">
              {problemCount} {noun}(s) marked in red are not complete yet. They are kept, so you can finish them later.
              Nothing is {isRequests ? "submitted" : "published"} before you click the button.
            </span>
          : <span className="text-sm text-slate-600">Please complete the {noun}s marked in red first.</span>)}
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
    </div>
  );
}

function FieldInput({ field, value, onChange, invalid, id }: {
  field: FieldDef; value: string; onChange: (v: string) => void; invalid?: boolean; id: string;
}) {
  const cls = `input ${invalid ? "input-error" : ""}`;
  if (field.type === "select" || field.type === "bool") {
    const options = field.type === "bool" ? ["Yes", "No"] : field.options ?? [];
    return (
      <select id={id} className={cls} value={options.includes(value) ? value : ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{value && !options.includes(value) ? `“${value}” – please choose` : "Select…"}</option>
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    );
  }
  if (field.type === "country") {
    return (
      <select id={id} className={cls} value={COUNTRIES.includes(value) ? value : ""} onChange={(e) => onChange(e.target.value)}>
        <option value="">{value && !COUNTRIES.includes(value) ? `“${value}” – please choose` : "Select…"}</option>
        {COUNTRIES.map((c) => <option key={c} value={c}>{c}</option>)}
      </select>
    );
  }
  if (field.type === "packaging") {
    // A country from the list, or "Custom" with free text (stored as the text itself)
    const mode = value === "" ? "" : PACKAGING_OPTIONS.includes(value) && value !== "Custom" ? value : "Custom";
    return (
      <div className="space-y-2">
        <select id={id} className={cls} value={mode} onChange={(e) => onChange(e.target.value === "Custom" ? " " : e.target.value)}>
          <option value="">Select…</option>
          {PACKAGING_OPTIONS.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        {mode === "Custom" && (
          <input className={cls} placeholder="e.g. German, English" value={value.trim()} aria-label="Custom packaging"
            onChange={(e) => onChange(e.target.value || " ")} />
        )}
      </div>
    );
  }
  if (field.type === "countryRule") {
    return <CountryRuleInput value={value} onChange={onChange} invalid={invalid} id={id} />;
  }
  if (field.type === "ingredients") {
    return <IngredientsInput value={value} onChange={onChange} invalid={invalid} id={id} />;
  }
  if (field.type === "date") {
    return <input id={id} type="date" className={cls} value={/^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ""} onChange={(e) => onChange(e.target.value)} />;
  }
  if (field.type === "documents") {
    const selected = value.split(",").map((s) => s.trim()).filter(Boolean);
    return (
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {DOCUMENTS.map((doc) => (
          <label key={doc} className="flex items-center gap-1.5">
            <input type="checkbox" checked={selected.includes(doc)}
              onChange={() => onChange((selected.includes(doc) ? selected.filter((s) => s !== doc) : [...selected, doc]).join(", "))} />
            {doc}
          </label>
        ))}
      </div>
    );
  }
  return (
    <input id={id} className={cls} value={value} onChange={(e) => onChange(e.target.value)}
      inputMode={field.type === "int" || field.type === "money" ? "decimal" : undefined} />
  );
}

// Active ingredients: one line per ingredient with name, amount and unit (unit from the list or free text)
function IngredientsInput({ value, onChange, invalid, id }: { value: string; onChange: (v: string) => void; invalid?: boolean; id: string }) {
  const list: Ingredient[] = value.trim() ? parseIngredients(value) : [{ name: "", amount: "", unit: "mg" }];
  const set = (next: Ingredient[]) => onChange(serializeIngredients(next) || " ");
  const cls = `input py-1 ${invalid ? "input-error" : ""}`;
  return (
    <div className="space-y-2">
      {list.map((ing, k) => {
        const known = STRENGTH_UNITS.includes(ing.unit);
        return (
          <div key={k} className="grid grid-cols-[1fr_5rem_6rem_auto] items-center gap-2">
            <input id={k === 0 ? id : undefined} className={cls} placeholder="Ingredient, e.g. Paracetamol" value={ing.name}
              onChange={(e) => set(list.map((x, m) => (m === k ? { ...x, name: e.target.value } : x)))} />
            <input className={cls} placeholder="500" inputMode="decimal" value={ing.amount} aria-label="Amount"
              onChange={(e) => set(list.map((x, m) => (m === k ? { ...x, amount: e.target.value.replace(",", ".") } : x)))} />
            {known || !ing.unit ? (
              <select className={cls} value={ing.unit} aria-label="Unit"
                onChange={(e) => set(list.map((x, m) => (m === k ? { ...x, unit: e.target.value === "other" ? "…" : e.target.value } : x)))}>
                <option value="">Unit</option>
                {STRENGTH_UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                <option value="other">Other…</option>
              </select>
            ) : (
              <input className={cls} value={ing.unit === "…" ? "" : ing.unit} placeholder="Unit" aria-label="Unit"
                onChange={(e) => set(list.map((x, m) => (m === k ? { ...x, unit: e.target.value || "…" } : x)))} />
            )}
            {list.length > 1 ? (
              <button type="button" className="text-sm text-slate-500 underline" onClick={() => set(list.filter((_, m) => m !== k))}>Remove</button>
            ) : <span />}
          </div>
        );
      })}
      <button type="button" className="text-sm text-brand-600 underline"
        onClick={() => set([...list, { name: "", amount: "", unit: "mg" }])}>+ Add ingredient</button>
    </div>
  );
}

// Country restriction: no restriction / only these countries / all countries except, with a country picker.
// Stored as text the import understands: "" · "Germany, Austria" · "all except Russia".
function CountryRuleInput({ value, onChange, invalid, id }: { value: string; onChange: (v: string) => void; invalid?: boolean; id: string }) {
  const parsed = parseCountryRule(value).rule;
  const [mode, setMode] = useState<"all" | "only" | "except">(parsed.mode);
  const countries = parsed.mode === "all" ? [] : parsed.countries;
  const write = (m: typeof mode, list: string[]) =>
    onChange(m === "all" || list.length === 0 ? "" : m === "except" ? `all except ${list.join(", ")}` : list.join(", "));
  const cls = `input ${invalid ? "input-error" : ""}`;
  return (
    <div className="space-y-2">
      <select id={id} className={`${cls} max-w-sm`} value={mode}
        onChange={(e) => { const m = e.target.value as typeof mode; setMode(m); write(m, countries); }}>
        <option value="all">No restriction</option>
        <option value="only">Only these countries</option>
        <option value="except">All countries except</option>
      </select>
      {mode !== "all" && (
        <div className="flex flex-wrap items-center gap-2">
          {countries.map((c) => (
            <span key={c} className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-0.5 text-sm">
              {c}
              <button type="button" className="text-slate-500" aria-label={`Remove ${c}`}
                onClick={() => write(mode, countries.filter((x) => x !== c))}>×</button>
            </span>
          ))}
          <select className="input w-56 py-1" aria-label="Add country" value=""
            onChange={(e) => e.target.value && write(mode, [...countries, e.target.value])}>
            <option value="">+ Add country…</option>
            {COUNTRIES.filter((c) => !countries.includes(c)).map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          {countries.length === 0 && <span className="text-xs text-slate-500">Add at least one country.</span>}
        </div>
      )}
    </div>
  );
}
