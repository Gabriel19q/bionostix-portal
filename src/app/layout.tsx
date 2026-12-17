import type { Metadata } from "next";
import localFont from "next/font/local";
import Image from "next/image";
import Link from "next/link";
import { IMPRINT_URL, PRIVACY_URL, WEBSITE_URL } from "@/content/company";
import "./globals.css";
import { getSession, isApprovedSeller } from "@/lib/session";
import { MobileNav } from "@/components/mobile-nav";
import { NavLink } from "@/components/nav-link";
import { UserMenu } from "@/components/user-menu";
import { ReferralPopup } from "@/components/referral-popup";
import { Toaster } from "@/components/ui/sonner";

export const metadata: Metadata = {
  title: "Bionostix Germany · Partner Portal",
  description: "The B2B marketplace for pharmaceutical and healthcare products.",
  robots: { index: false, follow: false },
};

// Montserrat, self-hosted (SIL Open Font License, see fonts/OFL.txt).
const montserrat = localFont({
  src: [
    { path: "./fonts/Montserrat-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/Montserrat-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-montserrat",
  display: "swap",
});

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user, profile, account } = await getSession();
  const seller = isApprovedSeller(account);

  return (
    <html lang="en" className={montserrat.variable}>
      <body className="flex min-h-screen flex-col">
        <header className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-3 px-6 py-3">
            {/* Bionostix Germany wordmark (CI): leads to the company website; "Partner Portal" leads to the portal home */}
            <div className="flex items-center gap-4">
              <a href={WEBSITE_URL} className="p-[11px]" aria-label="Bionostix Germany website">
                <Image src="/brand/Bionostix-Germany-Colour.svg" alt="" width={176} height={60} priority className="h-auto w-[140px] sm:w-[176px]" />
              </a>
              <Link href="/" className="hidden border-l border-slate-200 py-2 pl-4 text-sm font-bold text-slate-900 hover:text-brand-600 sm:block">
                Partner Portal
              </Link>
            </div>
            <nav className="flex flex-wrap items-center gap-3 text-sm">
              {user ? (
                <>
                  {profile?.role === "admin" ? (
                    <NavLink href="/admin/requests" match="/admin">Admin</NavLink>
                  ) : (
                    <>
                      <span className="hidden items-center gap-3 md:flex">
                        <NavLink href="/portal" exact>Overview</NavLink>
                        <NavLink href="/portal/catalog">Product listings</NavLink>
                        <NavLink href="/portal/requests">My orders</NavLink>
                        <NavLink href="/portal/sourcing">Product search</NavLink>
                        {seller && <NavLink href="/portal/sell">My listings</NavLink>}
                      </span>
                      <MobileNav links={[
                        { href: "/portal", label: "Overview", exact: true },
                        { href: "/portal/catalog", label: "Product listings" },
                        { href: "/portal/requests", label: "My orders" },
                        { href: "/portal/sourcing", label: "Product search" },
                        ...(seller ? [{ href: "/portal/sell", label: "My listings" }] : []),
                      ]} />
                    </>
                  )}
                  <UserMenu name={profile?.full_name ?? ""} email={profile?.email ?? user.email ?? ""}
                    company={account?.company?.name ?? null} sellerCode={seller ? account?.company?.seller_code ?? null : null}
                    admin={profile?.role === "admin"} canRefer={account?.company?.status === "approved"} />
                </>
              ) : (
                <>
                  <Link href="/login" className="btn-secondary">
                    Sign in
                  </Link>
                  <Link href="/signup" className="btn-primary">
                    Request access
                  </Link>
                </>
              )}
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-10">{children}</main>
        {user && profile?.role !== "admin" && <ReferralPopup />}
        <footer className="border-t border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-4 text-xs text-slate-500">
            <span>Bionostix Germany · The European trading arm of the Bionostix Group</span>
            <span className="flex flex-wrap gap-x-4 gap-y-1">
              <span>For business customers only – no sales to consumers.</span>
              <Link href="/terms" className="underline hover:text-brand-600">Terms &amp; conditions</Link>
              <a href={IMPRINT_URL} className="underline hover:text-brand-600">Legal notice</a>
              <a href={PRIVACY_URL} className="underline hover:text-brand-600">Privacy</a>
            </span>
          </div>
        </footer>
        <Toaster />
      </body>
    </html>
  );
}
