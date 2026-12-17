"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

// Account menu top right (02.12.2026): who is signed in, the company, links to "My company" and sign out
export function UserMenu({ name, email, company, sellerCode, admin, canRefer = false }: {
  name: string; email: string; company: string | null; sellerCode: string | null; admin: boolean; canRefer?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, []);
  const initials = (name || email).split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");
  return (
    <div className="relative" ref={box}>
      <button type="button" className="flex min-h-11 items-center gap-2 rounded-md px-1 text-left hover:bg-slate-50"
        aria-haspopup="menu" aria-expanded={open} aria-label={`Account menu: ${name || email}`} title={company ? `${name || email} · ${company}` : name || email} onClick={() => setOpen((o) => !o)}>
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">{initials}</span>
        <span aria-hidden="true" className="text-xs text-slate-500">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-2 w-64 rounded-md border border-slate-200 bg-white py-2 text-sm shadow-lg">
          <div className="border-b border-slate-100 px-4 pb-2">
            <p className="truncate font-bold">{name || email}</p>
            <p className="truncate text-xs text-slate-500">{email}</p>
            {company && <p className="truncate text-xs text-brand-600">{company}{sellerCode ? ` · Seller ${sellerCode}` : ""}</p>}
          </div>
          {admin ? (
            <Link role="menuitem" href="/admin" className="block px-4 py-2 hover:bg-slate-50" onClick={() => setOpen(false)}>Admin</Link>
          ) : (
            <>
              <Link role="menuitem" href="/portal/company" className="block px-4 py-2 hover:bg-slate-50" onClick={() => setOpen(false)}>My company</Link>
              {canRefer && (
                <Link role="menuitem" href="/portal/refer" className="block px-4 py-2 hover:bg-slate-50" onClick={() => setOpen(false)}>Refer a partner</Link>
              )}
            </>
          )}
          <form action="/auth/signout" method="post">
            <button role="menuitem" className="block w-full px-4 py-2 text-left hover:bg-slate-50">Sign out</button>
          </form>
        </div>
      )}
    </div>
  );
}
