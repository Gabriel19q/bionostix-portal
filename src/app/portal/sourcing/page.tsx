import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, isApprovedBuyer, isApprovedSeller } from "@/lib/session";
import { logActivity } from "@/lib/activity";
import { displayDate, eur } from "@/lib/format";
import { CATEGORY_LABEL, type Category } from "@/lib/categories";
import { SOURCING_STATUS, type SourcingStatus } from "@/lib/sourcing";
import { SubmitButton } from "@/components/submit-button";
import { orderTerms } from "@/lib/wanted";
import { EmptyState } from "@/components/empty-state";
import { closeProductRequestsAction } from "../sell/actions";

type Request = {
  id: string; number: string; product_name: string; note: string | null; needed_by: string | null;
  delivery_country: string; status: SourcingStatus; reply: string | null; category: Category | null;
  active_ingredients: string | null; dosage_form: string | null; test_parameter: string | null; method: string | null;
  product_type: string | null; size_variant: string | null; units_per_pack: number | null; unit: string | null;
  quantity: number | null; quantity_text: string | null; target_price: number | null; target_price_text: string | null;
  order_type: string | null; delivery_schedule: string | null; partial_deliveries: boolean | null;
  registration_planned: boolean | null; required_documents: string[] | null;
  created_at: string;
};
type Offer = {
  id: string; product_name: string; name_on_pack: string | null; brand: string; active_ingredients: string | null;
  dosage_form: string | null; test_parameter: string | null; method: string | null; product_type: string | null;
  size_variant: string | null; units_per_pack: number | null; unit: string; quantity: number; moq: number | null;
  price: number; expiry_date: string | null; min_shelf_life_months: number | null; incoterm: string;
  incoterm_place: string; valid_until: string; seller_code: string;
  for_your_request?: string | null; direct_confirm?: boolean;
};
type Match = { request_id: string; kind: "exact" | "similar"; offer: Offer };
type MarketRequest = Omit<Request, "status" | "reply"> & { buyer_country: string | null };

export default async function ProductRequestsPage({ searchParams }: { searchParams: Promise<{ closed?: string; tab?: string; kept?: string }> }) {
  const { closed, tab: tabParam, kept } = await searchParams;
  const { supabase, user, profile, account } = await getSession();
  if (!user) redirect("/login");
  if (profile?.role === "admin") redirect("/admin/sourcing");
  if (!account?.company || account.company.status !== "approved") redirect("/portal");
  const buyer = isApprovedBuyer(account);
  const seller = isApprovedSeller(account);
  if (!buyer && !seller) {
    return (
      <div className="card mx-auto max-w-2xl space-y-2">
        <h1 className="text-xl font-bold">Product search</h1>
        <p className="text-sm text-slate-600">Product search is for approved buyers and sellers. Your access is not active yet.</p>
      </div>
    );
  }
  // Sellers see the open requests of all buyers in their categories, buyer anonymous (02.12.2026)
  const tab: "mine" | "market" = seller && (!buyer || tabParam === "market") ? "market" : "mine";
  const tabs = buyer && seller && (
    <nav aria-label="Product search" className="flex flex-wrap gap-1 border-b border-slate-200">
      {([["mine", "My requests"], ["market", "Requests from buyers"]] as const).map(([id, label]) => (
        <Link key={id} href={`/portal/sourcing?tab=${id}`} aria-current={tab === id ? "page" : undefined}
          className={`-mb-px inline-flex min-h-11 items-center border-b-[3px] px-4 text-sm font-bold ${tab === id ? "border-brand-600 text-brand-600" : "border-transparent text-slate-700 hover:text-brand-600"}`}>
          {label}
        </Link>
      ))}
    </nav>
  );

  if (tab === "market") {
    const { data } = await supabase.rpc("get_market_product_requests");
    const market = (data ?? []) as MarketRequest[];
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Product search</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Products buyers are looking for in your categories. Buyers stay anonymous until the order is concluded. Create a
            listing for a search request: the buyer is informed and can confirm the order directly at your price.
          </p>
        </div>
        {tabs}
        {market.length === 0 ? (
          <div className="card"><EmptyState icon="search" title="No open search requests in your categories"
            text="New requests from buyers appear here." /></div>
        ) : (
          <div className="space-y-3">{market.map((r) => <MarketCard key={r.id} r={r} />)}</div>
        )}
      </div>
    );
  }

  const [{ data: reqData }, { data: matchData }, { data: keptData }] = await Promise.all([
    supabase.rpc("get_my_product_requests"),
    supabase.rpc("get_my_request_matches"),
    supabase.rpc("get_upload_draft", { p_kind: "requests" }),
  ]);
  const keptRows = (keptData as { rows?: number } | null)?.rows ?? 0;
  await logActivity(supabase, "view_sourcing", "/portal/sourcing");
  const all = (reqData ?? []) as Request[];
  const drafts = all.filter((r) => r.status === "draft");
  const active = all.filter((r) => r.status !== "draft" && r.status !== "closed");
  const done = all.filter((r) => r.status === "closed");
  const matches = (matchData ?? []) as Match[];
  const matchesFor = (id: string) => matches.filter((m) => m.request_id === id);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Product search</h1>
          <p className="max-w-2xl text-sm text-slate-600">
            Tell us which products you are looking for. The portal shows you matching listings from verified sellers right
            away: exact matches and similar ones (for example another pack size or strength). We also check your requests
            with our manufacturers. Approved sellers see your requests without your company name and can create listings.
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/portal/sourcing/upload?manual=1" className="btn-secondary">Add a search request</Link>
          <Link href="/portal/sourcing/upload" className="btn-primary">+ Upload your list</Link>
        </div>
      </div>

      {tabs}
      {closed && <p className="notice-success">Search request(s) deleted.</p>}
      {kept && <p className="notice-success">Saved. Unfinished search requests are kept – continue whenever you like.</p>}
      {keptRows > 0 && (
        <div className="notice-attention flex flex-wrap items-center justify-between gap-3">
          <span>You have {keptRows} unfinished search request(s) from an upload. They are not submitted until you complete them.</span>
          <Link href="/portal/sourcing/upload?resume=1" className="btn-primary">Continue</Link>
        </div>
      )}
      {drafts.length > 0 && (
        <div className="notice-attention flex flex-wrap items-center justify-between gap-3">
          <span>
            Bionostix prepared {drafts.length} search request(s) from your list. They are not active until you check
            and confirm them.
          </span>
          <Link href="/portal/sourcing/upload?drafts=1" className="btn-primary">Check and confirm</Link>
        </div>
      )}

      {active.length === 0 ? (
        <div className="card"><EmptyState icon="search" title="No open search requests"
          text="Upload your list of wanted products as it is (Excel or CSV, e.g. a tender list) or add a single request. We show you matching listings."
          action={{ href: "/portal/sourcing/upload?manual=1", label: "+ Add a search request" }} /></div>
      ) : (
        <form action={closeProductRequestsAction} className="space-y-3">
          {active.map((r) => <RequestCard key={r.id} r={r} matches={matchesFor(r.id)} />)}
          <div className="flex flex-wrap items-center gap-3">
            <SubmitButton pendingText="Deleting…" className="btn-secondary">Delete selected requests</SubmitButton>
            <span className="text-xs text-slate-600">Delete requests you no longer need. Sellers who made a listing for them are informed.</span>
          </div>
        </form>
      )}

      {done.length > 0 && (
        <details className="card">
          <summary className="cursor-pointer font-bold">Deleted search requests ({done.length})</summary>
          <ul className="mt-2 divide-y divide-slate-100 text-sm">
            {done.map((r) => (
              <li key={r.id} className="py-2">
                {r.product_name} <span className="text-xs text-slate-600">· {r.number} · {displayDate(r.created_at)}</span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function spec(r: { active_ingredients: string | null; dosage_form: string | null; test_parameter: string | null; method: string | null; product_type: string | null; size_variant: string | null; units_per_pack: number | null; unit: string | null }) {
  const pack = r.units_per_pack ? `${r.units_per_pack} ${r.unit ?? ""}`.trim() : null;
  return [r.active_ingredients, r.dosage_form, r.test_parameter, r.method, r.product_type, r.size_variant, pack]
    .filter(Boolean).join(" · ");
}

function MarketCard({ r }: { r: MarketRequest }) {
  return (
    <div className="card flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0 space-y-1">
        <div className="font-bold">{r.product_name}</div>
        {spec(r) && <div className="text-sm text-slate-700">{spec(r)}</div>}
        <div className="text-xs text-slate-600">
          {r.number} · {r.category ? `${CATEGORY_LABEL[r.category]} · ` : ""}
          {r.quantity ? `${r.quantity} packs${r.order_type === "annual" ? " per year" : ""}` : r.quantity_text ?? ""}
          {r.target_price ? ` · target ${eur(r.target_price)} / pack` : r.target_price_text ? ` · target ${r.target_price_text}` : ""}
          {` · to ${r.delivery_country}`}{r.buyer_country ? ` · buyer based in ${r.buyer_country}` : ""}
          {r.needed_by ? ` · needed by ${displayDate(r.needed_by)}` : ""}
        </div>
        {orderTerms(r) && <div className="text-xs text-slate-600">{orderTerms(r)}</div>}
        {r.note && <p className="text-sm whitespace-pre-line text-slate-700">{r.note}</p>}
        <div className="text-xs text-slate-500">Posted {displayDate(r.created_at)}</div>
      </div>
      {r.category
        ? <Link href={`/portal/sell/upload?manual=1&request=${r.id}`} className="btn-primary">Create a listing for this</Link>
        : <Link href="/portal/sell/upload?manual=1" className="btn-secondary">Add a listing</Link>}
    </div>
  );
}

function RequestCard({ r, matches }: { r: Request; matches: Match[] }) {
  const st = SOURCING_STATUS[r.status];
  const exact = matches.filter((m) => m.kind === "exact");
  const similar = matches.filter((m) => m.kind === "similar");
  return (
    <div className="card space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <label className="flex items-start gap-3">
          <input type="checkbox" name="id" value={r.id} className="mt-1" aria-label={`Select ${r.product_name}`} />
          <span>
            <span className="block font-bold">{r.product_name}</span>
            {spec(r) && <span className="block text-sm text-slate-700">{spec(r)}</span>}
            <span className="block text-xs text-slate-600">
              {r.number} · {r.category ? `${CATEGORY_LABEL[r.category]} · ` : ""}
              {r.quantity ? `${r.quantity} packs${r.order_type === "annual" ? " per year" : ""}` : r.quantity_text ?? ""}
              {r.target_price ? ` · target ${eur(r.target_price)} / pack` : r.target_price_text ? ` · target ${r.target_price_text}` : ""}
              {` · to ${r.delivery_country}`}
            </span>
            {orderTerms(r) && <span className="block text-xs text-slate-600">{orderTerms(r)}</span>}
          </span>
        </label>
        <div className="flex items-center gap-2">
          {r.category && <Link href={`/portal/sourcing/upload?edit=${r.id}`} className="text-sm text-brand-600 underline">Edit</Link>}
          <span className={st.tag}>{st.label}</span>
        </div>
      </div>
      {r.note && <p className="text-sm whitespace-pre-line text-slate-700">{r.note}</p>}
      {r.reply && (
        <div className="notice-info whitespace-pre-line">
          <span className="font-bold">Message from Bionostix Germany:</span>
          {"\n"}{r.reply}
        </div>
      )}
      {matches.length === 0 ? (
        <p className="text-xs text-slate-600">No matching listings in the portal yet. {st.hint}</p>
      ) : (
        <div className="space-y-2">
          {exact.length > 0 && <MatchList title={`Exact matches (${exact.length})`} items={exact} />}
          {similar.length > 0 && <MatchList title={`Similar listings (${similar.length})`} items={similar} hint="Same active ingredient or test, but e.g. another strength, form or pack size." />}
        </div>
      )}
    </div>
  );
}

function MatchList({ title, items, hint }: { title: string; items: Match[]; hint?: string }) {
  return (
    <details open={items.length <= 5} className="rounded-lg border border-slate-200">
      <summary className="cursor-pointer bg-slate-50 px-3 py-2 text-sm font-bold">{title}</summary>
      {hint && <p className="px-3 pt-2 text-xs text-slate-600">{hint}</p>}
      <ul className="divide-y divide-slate-100">
        {items.map(({ offer: o }) => (
          <li key={o.id} className="flex flex-wrap items-start justify-between gap-2 px-3 py-2 text-sm">
            <div>
              {o.for_your_request && <span className="tag-success mb-1 inline-block">Made for this search request</span>}
              <div className="font-bold">{o.product_name}</div>
              {o.brand && <div className="text-xs text-slate-600">Manufacturer: {o.brand}</div>}
              <div className="text-xs text-slate-700">{spec(o)}</div>
              <div className="text-xs text-slate-600">
                {o.quantity} packs available · {o.moq ? `MOQ ${o.moq}` : "no minimum order"}
                {o.expiry_date ? ` · expiry ${displayDate(o.expiry_date)}` : o.min_shelf_life_months ? ` · min. ${o.min_shelf_life_months} months shelf life` : ""}
                {` · ${o.incoterm} ${o.incoterm_place} · valid until ${displayDate(o.valid_until)}`}
              </div>
              <div className="text-xs text-slate-600">Seller {o.seller_code} · Licence verified by Bionostix</div>
            </div>
            <div className="flex flex-col items-end gap-1 text-right font-bold">
              <span>{eur(o.price)}<span className="block text-xs font-normal text-slate-600">per pack</span></span>
              <Link href={`/portal/catalog/${o.id}`} className="text-xs font-normal text-brand-600 underline">{o.direct_confirm ? "Confirm order" : "Send request"}</Link>
            </div>
          </li>
        ))}
      </ul>
    </details>
  );
}
