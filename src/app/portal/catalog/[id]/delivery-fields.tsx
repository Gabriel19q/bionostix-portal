"use client";

import { useState } from "react";
import { COUNTRIES, EEA_COUNTRIES } from "@/lib/countries";

// Delivery country, final destination and, for IVDs from a seller outside the EEA delivered into the EEA, the
// importer's EUDAMED SRN (decision 03.12.2026; the database checks the same rule in submit_order).
export function DeliveryFields({ home, ivdFromOutsideEea, companySrn }: {
  home: string; ivdFromOutsideEea: boolean; companySrn: string;
}) {
  const [delivery, setDelivery] = useState(home);
  const needsSrn = ivdFromOutsideEea && EEA_COUNTRIES.includes(delivery);
  return (
    <>
      <div>
        <label className="label" htmlFor="delivery_country">Delivery country <span className="text-danger">*</span></label>
        <select id="delivery_country" name="delivery_country" className="input" required value={delivery}
          onChange={(e) => setDelivery(e.target.value)}>
          <option value="">Please choose</option>
          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="final_destination">Final destination (end market)</label>
        <select id="final_destination" name="final_destination" className="input" defaultValue="">
          <option value="">Not specified</option>
          {COUNTRIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <p className="mt-1 text-xs text-slate-500">Optional: the country where the goods will finally be sold</p>
      </div>
      {needsSrn && (
        <div className="md:col-span-2">
          <label className="label" htmlFor="importer_srn">EUDAMED SRN of the importer <span className="text-danger">*</span></label>
          <input id="importer_srn" name="importer_srn" className="input" required maxLength={40} defaultValue={companySrn}
            placeholder="e.g. DE-IM-000012345" />
          <p className="mt-1 text-xs text-slate-500">
            This IVD comes from a seller outside the EEA. Whoever brings it into the EEA is the importer and must be registered
            in EUDAMED (Art. 13 and 28 IVDR). The seller sees the number only once the contract is concluded.
          </p>
        </div>
      )}
    </>
  );
}
