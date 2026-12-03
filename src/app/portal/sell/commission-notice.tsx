import Link from "next/link";
import { SubmitButton } from "@/components/submit-button";
import { confirmCommissionAction } from "./actions";

// Seller terms and commission (decisions 02./03.12.2026): Bionostix agrees the commission with each seller and enters
// it at approval. At the first sign-in after approval the seller accepts the seller terms together with this rate
// (and confirms again after a change). Until then listings cannot be published. Only the seller ever sees this.
export function CommissionNotice({ pct, confirmed }: { pct: number | null | undefined; confirmed: boolean | null | undefined }) {
  if (confirmed) return null;
  if (pct === null || pct === undefined) {
    return (
      <div className="notice-attention text-sm">
        Bionostix Germany is setting up your seller terms. You can publish listings as soon as you have accepted them;
        we will inform you by email.
      </div>
    );
  }
  return (
    <form action={confirmCommissionAction} className="notice-attention space-y-3 text-sm">
      <input type="hidden" name="pct" value={pct} />
      <p className="font-bold">Please accept the seller terms before you publish listings</p>
      <label className="flex max-w-3xl items-start gap-2">
        <input type="checkbox" name="accept" required className="mt-1" />
        <span>
          I accept the <Link href="/commission-agreement" target="_blank" className="text-brand-600 underline">seller terms</Link> on
          behalf of my company and confirm the commission agreed with Bionostix Germany: <strong>{pct.toLocaleString("en-GB")} %</strong>{" "}
          of the net order value of every contract concluded through the portal.
        </span>
      </label>
      <SubmitButton pendingText="Saving…">Accept seller terms</SubmitButton>
    </form>
  );
}
