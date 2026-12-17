"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { referralPopupDoneAction } from "@/app/activity-actions";

// Shown to approved buyers at the 2nd, 3rd and 4th sign-in after approval (the login page sets the flag, see referral_popup_on_login)
export function ReferralPopup() {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  useEffect(() => {
    if (sessionStorage.getItem("bx_referral_popup") === "1") setOpen(true);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function close() {
    sessionStorage.removeItem("bx_referral_popup");
    setOpen(false);
  }

  if (!open || pathname === "/login") return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4" onClick={close}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="referral-popup-title"
        className="card relative w-full max-w-md space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={close} aria-label="Close" className="absolute right-3 top-2 text-2xl leading-none text-slate-400 hover:text-slate-700">
          ×
        </button>
        <h2 id="referral-popup-title" className="pr-6 text-xl font-bold">Refer a business partner and earn up to €5,000*</h2>
        <p className="text-sm text-slate-600">
          Know a wholesaler, distributor or manufacturer who should be on the portal? Share your personal link. When
          they register and complete their first transaction, you receive a reward.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link href="/portal/refer" className="btn-primary" onClick={() => { close(); void referralPopupDoneAction(); }}>Refer a partner</Link>
          <button type="button" className="btn-secondary" onClick={close}>Not now</button>
        </div>
        <p className="text-xs text-slate-500">
          *Reward depends on the value of the referred company&apos;s first completed transaction. See{" "}
          <Link href="/referral-terms" className="underline" onClick={close}>Referral terms</Link>.
        </p>
      </div>
    </div>
  );
}
