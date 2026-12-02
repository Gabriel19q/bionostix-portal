import Link from "next/link";

// Friendly empty state (02.12.2026): icon, one sentence, one action
const ICONS: Record<string, string> = {
  box: "M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10",
  doc: "M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6",
  cart: "M3 4h2l2.4 11h10.2L20 8H6.2M9 20a1 1 0 100-2 1 1 0 000 2zm8 0a1 1 0 100-2 1 1 0 000 2z",
  search: "M11 18a7 7 0 100-14 7 7 0 000 14zm9 3l-4.3-4.3",
  users: "M16 19v-1a4 4 0 00-4-4H7a4 4 0 00-4 4v1M9.5 10a3.5 3.5 0 100-7 3.5 3.5 0 000 7zM21 19v-1a4 4 0 00-3-3.9M16 3.1a3.5 3.5 0 010 6.8",
};
export function EmptyState({ icon = "doc", title, text, action }: {
  icon?: keyof typeof ICONS; title: string; text?: React.ReactNode; action?: { href: string; label: string };
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-md border-2 border-dashed border-slate-200 px-6 py-10 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-md bg-slate-50 text-brand-600" aria-hidden="true">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d={ICONS[icon]} />
        </svg>
      </span>
      <p className="font-bold">{title}</p>
      {text && <p className="max-w-md text-sm text-slate-600">{text}</p>}
      {action && <Link href={action.href} className="btn-primary mt-2">{action.label}</Link>}
    </div>
  );
}
