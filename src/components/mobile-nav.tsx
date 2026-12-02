"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

// Menu button for phones (02.12.2026): the main links fold into one dropdown below the md breakpoint.
export function MobileNav({ links }: { links: { href: string; label: string; exact?: boolean }[] }) {
  const path = usePathname();
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => { if (ref.current) ref.current.open = false; }, [path]);
  return (
    <details ref={ref} className="relative md:hidden">
      <summary className="btn-secondary min-h-10 cursor-pointer list-none px-3 py-1 text-sm [&::-webkit-details-marker]:hidden">Menu ▾</summary>
      <div className="absolute right-0 z-20 mt-2 w-56 rounded-md border border-slate-200 bg-white py-1 shadow-lg">
        {links.map((l) => {
          const active = l.exact ? path === l.href : path === l.href || path.startsWith(l.href + "/");
          return (
            <Link key={l.href} href={l.href} aria-current={active ? "page" : undefined}
              className={`block px-4 py-3 text-sm font-bold ${active ? "text-brand-600" : "text-slate-800 hover:bg-slate-50"}`}>
              {l.label}
            </Link>
          );
        })}
      </div>
    </details>
  );
}
