import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { confirmCommissionAction } from "./actions";

// Commission agreed individually (decision 02.12.2026): Bionostix enters the rate at approval, the seller confirms it
// once (and again after a change). Until then listings cannot be published. Only the seller ever sees this.
export function CommissionNotice({ pct, confirmed }: { pct: number | null | undefined; confirmed: boolean | null | undefined }) {
  if (confirmed) return null;
  if (pct === null || pct === undefined) {
    return (
      <div className="notice-attention text-sm">
        Your commission is being set up by Bionostix Germany. You can publish listings as soon as you have confirmed it;
        we will inform you by email.
      </div>
    );
  }
  return (
    <form action={confirmCommissionAction} className="notice-attention flex flex-wrap items-center justify-between gap-4 text-sm">
      <input type="hidden" name="pct" value={pct} />
      <span className="max-w-2xl">
        <strong>Please confirm your commission:</strong> {pct.toLocaleString("en-GB")} % of the net order value for every
        contract concluded through the portal, as agreed with Bionostix Germany, under the{" "}
        <Link href="/commission-agreement" target="_blank" className="text-brand-600 underline">seller terms</Link>.
        You can publish listings once you have confirmed it.
      </span>
      <SubmitButton pendingText="Confirming…">Confirm commission</SubmitButton>
    </form>
  );
}
