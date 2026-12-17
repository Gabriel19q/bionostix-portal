import Link from "next/link";
import { getSession, isApprovedBuyer, isApprovedSeller } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import { displayDate } from "@/lib/format";
import { ORDER_STATUS, OPEN_STATUSES, type Order } from "@/lib/orders";
import { CommissionNotice } from "./sell/commission-notice";

type Todo = { href: string; text: string };

// Start page after login: what needs to be done now, for buyers and sellers separately.
export async function Overview() {
  const { supabase, account, profile } = await getSession();
  if (!account?.company) return null;
  const buyer = isApprovedBuyer(account);
  const seller = isApprovedSeller(account);

  const [{ data: orderData }, { data: reqData }, { data: matchData }, { data: listingData }, { data: marketData }] = await Promise.all([
    supabase.rpc("get_my_orders"),
    buyer ? supabase.rpc("get_my_product_requests") : Promise.resolve({ data: [] }),
    buyer ? supabase.rpc("get_my_request_matches") : Promise.resolve({ data: [] }),
    seller ? supabase.rpc("get_my_listings") : Promise.resolve({ data: [] }),
    seller ? supabase.rpc("get_market_product_requests") : Promise.resolve({ data: [] }),
  ]);
  await logActivity(supabase, "view_requests", "/portal", { overview: true });
  const orders = (orderData ?? []) as Order[];
  const requests = (reqData ?? []) as { id: string; status: string }[];
  const matches = (matchData ?? []) as { request_id: string; kind: string }[];
  const listings = (listingData ?? []) as { status: string; valid_until: string }[];
  const marketRequests = ((marketData ?? []) as unknown[]).length;
  const today = new Date().toISOString().slice(0, 10);

  const bought = orders.filter((o) => o.side === "buyer");
  const sold = orders.filter((o) => o.side === "seller");
  const hasInvoice = (o: Order) => o.documents.some((d) => d.mine && ["invoice", "order_confirmation"].includes(d.kind));

  const todos: Todo[] = [];
  for (const o of bought.filter((x) => x.status === "countered")) todos.push({ href: `/portal/requests/${o.id}`, text: `Answer the counter-offer for ${o.number} (${o.product.product_name})` });
  for (const o of sold.filter((x) => x.status === "requested")) todos.push({ href: `/portal/sell/orders/${o.id}`, text: `Answer the request ${o.number} (${o.product.product_name}, ${o.quantity} packs)` });
  for (const o of sold.filter((x) => x.status === "accepted" && !hasInvoice(x))) todos.push({ href: `/portal/sell/orders/${o.id}`, text: `Upload the invoice or order confirmation for ${o.number}` });
  const drafts = requests.filter((r) => r.status === "draft").length;
  if (drafts) todos.push({ href: "/portal/sourcing/upload?drafts=1", text: `Confirm ${drafts} search request(s) prepared by Bionostix` });
  const draftOffers = listings.filter((l) => l.status === "draft").length;
  if (draftOffers) todos.push({ href: "/portal/sell/upload?drafts=1", text: `Check and publish ${draftOffers} listing(s) prepared by Bionostix` });
  const expired = listings.filter((l) => l.status === "active" && l.valid_until < today).length;
  if (expired) todos.push({ href: "/portal/sell", text: `${expired} listing(s) have expired – update the validity` });

  const openBought = bought.filter((o) => OPEN_STATUSES.includes(o.status));
  const openSold = sold.filter((o) => OPEN_STATUSES.includes(o.status));
  const withMatches = new Set(matches.map((m) => m.request_id)).size;

  const firstName = (profile?.full_name ?? account.company.contact_name ?? "").split(" ")[0];
  const rep = account.company.contact_rep;
  const toAnswer = sold.filter((o) => o.status === "requested").length;
  const activeRequests = requests.filter((r) => ["open", "in_progress", "offered"].includes(r.status)).length;
  // Start page in two columns (02.12.2026): search requests left, product listings right.
  // The blue button is the action; below it the general list and the own entries.
  type Row = { href: string; label: string; text: string; value?: number };
  const columns: { title: string; action?: { href: string; label: string }; rows: Row[] }[] = [
    {
      title: "Product search",
      action: buyer ? { href: "/portal/sourcing/upload?manual=1", label: "+ Add a search request" } : undefined,
      rows: [
        ...(seller ? [{ href: "/portal/sourcing?tab=market", label: "Search requests from buyers", text: "What buyers are looking for in your categories. Create a listing for them.", value: marketRequests }] : []),
        ...(buyer ? [{ href: "/portal/sourcing", label: "My search requests", text: withMatches > 0 ? `${withMatches} with matching listings` : "Your active requests and matching listings.", value: activeRequests }] : []),
      ],
    },
    {
      title: "Product listings",
      action: seller ? { href: "/portal/sell/upload?manual=1", label: "+ Add a listing" } : undefined,
      rows: [
        ...(buyer ? [{ href: "/portal/catalog", label: "Product listings", text: "Listings from verified sellers that you may buy." }] : []),
        ...(seller ? [{ href: "/portal/sell", label: "My listings", text: "Your listings and the orders you received.", value: listings.filter((l) => l.status === "active").length }] : []),
      ],
    },
  ];
  const counters: { label: string; value: number; href: string }[] = [
    ...(buyer ? [{ label: "Open orders (buying)", value: openBought.length, href: "/portal/requests" }] : []),
    ...(seller ? [{ label: "Requests to answer", value: toAnswer, href: "/portal/sell/orders" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold tracking-wide text-brand-600 uppercase">Welcome back</p>
          <h1 className="text-2xl font-bold">Hello{firstName ? ` ${firstName}` : ""}</h1>
          <p className="text-sm text-slate-600">{account.company.name}</p>
        </div>
        {rep?.name && (
          <div className="card min-w-64 space-y-1 text-sm">
            <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">Your contact at Bionostix</p>
            <p className="font-bold">{rep.name}</p>
            {rep.email && <p className="break-all select-all">{rep.email}</p>}
            {rep.phone && <p className="select-all">{rep.phone}</p>}
          </div>
        )}
      </div>

      {seller && <CommissionNotice pct={account.company.commission_pct} confirmed={account.company.commission_confirmed} />}

      <div className="grid gap-4 md:grid-cols-2">
        {columns.map((col) => (
          <section key={col.title} className="card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-bold">{col.title}</h2>
              {col.action && <Link href={col.action.href} className="btn-primary">{col.action.label}</Link>}
            </div>
            <ul className="divide-y divide-slate-100">
              {col.rows.map((r) => (
                <li key={r.href}>
                  <Link href={r.href} className="group flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0">
                      <span className="block font-bold text-brand-600 group-hover:underline">{r.label} →</span>
                      <span className="block text-sm text-slate-600">{r.text}</span>
                    </span>
                    {r.value !== undefined && <span className="shrink-0 text-2xl font-bold tabular-nums">{r.value}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {counters.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2">
          {counters.map((c) => (
            <Link key={c.label} href={c.href} className="rounded-md border border-slate-200 bg-white p-4 hover:border-brand-600">
              <span className="block text-sm text-slate-600">{c.label}</span>
              <span className="block text-2xl font-bold tabular-nums">{c.value}</span>
            </Link>
          ))}
        </div>
      )}

      {account.company.status === "approved" && (
        <Link href="/portal/refer" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-sand px-5 py-4 hover:ring-1 hover:ring-brand-600">
          <span>
            <span className="block font-bold">Refer a business partner and earn up to €5,000*</span>
            <span className="block text-xs text-slate-600">* Depends on the value of their first completed transaction. See the referral terms.</span>
          </span>
          <span className="text-sm font-bold text-brand-600">Refer a partner →</span>
        </Link>
      )}

      <div className="card space-y-2">
        <h2 className="font-bold">To do</h2>
        {todos.length === 0 ? <p className="text-sm text-slate-600">Nothing to do right now. You&apos;re all caught up.</p> : (
          <ul className="space-y-1 text-sm">
            {todos.map((t) => <li key={t.href + t.text}><Link href={t.href} className="text-brand-600 underline">{t.text}</Link></li>)}
          </ul>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {buyer && (
          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">Buying</h2>
            </div>
            <p className="text-sm text-slate-600">
              {openBought.length} open order(s) ·{" "}
              <Link href="/portal/sourcing" className="text-brand-600 underline">
                {requests.filter((r) => ["open", "in_progress", "offered"].includes(r.status)).length} search request(s)
              </Link>
              {withMatches > 0 && <>, {withMatches} with matching listings</>}
            </p>
            <OrderLines orders={openBought.slice(0, 5)} base="/portal/requests/" />
          </div>
        )}
        {seller && (
          <div className="card space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-bold">Selling</h2>
            </div>
            <p className="text-sm text-slate-600">
              {listings.filter((l) => l.status === "active").length} active listing(s) · {openSold.length} open order(s)
            </p>
            <OrderLines orders={openSold.slice(0, 5)} base="/portal/sell/orders/" />
          </div>
        )}
      </div>
    </div>
  );
}

function OrderLines({ orders, base }: { orders: Order[]; base: string }) {
  if (orders.length === 0) return null;
  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {orders.map((o) => (
        <li key={o.id} className="flex items-center justify-between gap-3 py-2">
          <Link href={base + o.id} className="min-w-0 truncate text-brand-600 underline">{o.number} · {o.product.product_name}</Link>
          <span className="shrink-0 text-xs text-slate-500">{displayDate(o.updated_at)} <span className={ORDER_STATUS[o.status].tag}>{ORDER_STATUS[o.status].label}</span></span>
        </li>
      ))}
    </ul>
  );
}
