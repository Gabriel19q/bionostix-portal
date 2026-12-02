"use client";

import { useState } from "react";
import { eur } from "@/lib/format";

// Price proposal of the buyer. More than 15 % below the listed price shows a warning (decision 01.12.2026):
// Bionostix asks for realistic, market-standard proposals. The request can still be sent.
export function ProposalInput({ offerPrice }: { offerPrice: number }) {
  const [value, setValue] = useState("");
  const proposal = Number(value.replace(",", "."));
  const tooLow = value.trim() !== "" && proposal > 0 && proposal < offerPrice * 0.85;
  return (
    <div>
      <label className="label" htmlFor="proposed_price">Propose a lower price per pack (EUR, optional)</label>
      <input id="proposed_price" name="proposed_price" className={`input ${tooLow ? "input-error" : ""}`} inputMode="decimal"
        placeholder={`below ${eur(offerPrice)}`} value={value} onChange={(e) => setValue(e.target.value)}
        aria-describedby="proposal-hint" />
      {tooLow ? (
        <p id="proposal-hint" className="field-error" role="status">
          Please note: your proposal is more than 15 % below the listed price. You can still send it, but we value realistic
          price expectations in dealing with our partners and ask you to propose prices in line with the market.
        </p>
      ) : (
        <p id="proposal-hint" className="mt-1 text-xs text-slate-500">
          Leave empty to buy at {eur(offerPrice)}. With a proposal, your request is binding at your price; the seller
          accepts, declines or makes a counter-offer.
        </p>
      )}
    </div>
  );
}
