"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { FileDrop } from "@/components/file-drop";
import { uploadCompanyDocumentV2 } from "@/lib/upload";
import { licenceUploadedAction } from "./actions";

const KINDS = [
  { value: "wholesale_licence", label: "Wholesale or import licence" },
  { value: "manufacturing_licence", label: "Manufacturing authorisation" },
  { value: "gdp_certificate", label: "GDP certificate" },
  { value: "iso13485", label: "ISO 13485 certificate" },
  { value: "food_registration", label: "Food business registration" },
  { value: "other", label: "Other document" },
];

// Upload a renewed licence or another document; Bionostix checks it and enters the new validity date
export function LicenceUpload({ companyId, siteId }: { companyId: string; siteId: string | null }) {
  const router = useRouter();
  const [kind, setKind] = useState(KINDS[0].value);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function upload() {
    if (!file) return;
    setBusy(true);
    setMessage(null);
    try {
      await uploadCompanyDocumentV2(createClient(), companyId, file, kind, kind.endsWith("licence") ? siteId : null);
      await licenceUploadedAction(file.name);
      setFile(null);
      setMessage({ ok: true, text: "Uploaded. Bionostix checks the document and updates the validity date." });
      router.refresh();
    } catch (e) {
      setMessage({ ok: false, text: e instanceof Error ? e.message : "Upload failed. Please try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      <div className="max-w-sm">
        <label className="label" htmlFor="doc-kind">Type of document</label>
        <select id="doc-kind" className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
          {KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
        </select>
      </div>
      <FileDrop label="File" file={file} onChange={setFile} />
      <button type="button" className="btn-primary" disabled={!file || busy} onClick={upload}>{busy ? "Uploading…" : "Upload"}</button>
      {message && <p className={message.ok ? "text-sm text-success" : "text-sm text-danger"}>{message.text}</p>}
    </div>
  );
}
