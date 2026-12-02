import Link from "next/link";

// Seller area: offers and incoming orders under one menu item (keeps the top menu on one line)
export function SellTabs({ active, waiting = 0 }: { active: "offers" | "orders"; waiting?: number }) {
  const tab = (href: string, label: React.ReactNode, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined}
      className={`-mb-px inline-flex min-h-11 items-center gap-2 border-b-[3px] px-4 text-sm font-bold ${on ? "border-brand-600 text-brand-600" : "border-transparent text-slate-700 hover:text-brand-600"}`}>
      {label}
    </Link>
  );
  return (
    <nav aria-label="Selling" className="flex gap-1 border-b border-slate-200">
      {tab("/portal/sell", "My listings", active === "offers")}
      {tab("/portal/sell/orders", <>Incoming orders{waiting > 0 && <span className="rounded-full bg-brand-600 px-2 text-xs text-white">{waiting}</span>}</>, active === "orders")}
    </nav>
  );
}
