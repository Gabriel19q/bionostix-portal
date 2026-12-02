-- E-mail to the buyer when a new offer matches an open product request (decision 02.12.2026).
-- Each (request, offer) pair is announced only once. The seller's save triggers the check, but the seller never learns
-- who the buyer is: claim_new_request_matches() only returns opaque notice ids; the server looks up the buyer's
-- e-mail addresses with the service role key and marks the notice as e-mailed.
create table public.request_match_notices (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.sourcing_requests (id) on delete cascade,
  listing_id uuid not null references public.listings (id) on delete cascade,
  kind text not null check (kind in ('exact', 'similar')),
  created_at timestamptz not null default now(),
  emailed_at timestamptz,
  unique (request_id, listing_id)
);
alter table public.request_match_notices enable row level security;
create policy admin_all on public.request_match_notices for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.request_match_notices from anon, authenticated;

-- Same rules as get_my_request_matches: exact or similar, or null when the offer does not fit the request
create or replace function public.request_listing_match(r public.sourcing_requests, l public.listings) returns text
language sql immutable set search_path = public as $$
  select case
    when r.category is distinct from l.category then null
    when r.category in ('pharma', 'supplements') then case
      when cardinality(ingredient_names(r.active_ingredients)) = 0
           or ingredient_names(r.active_ingredients) <> ingredient_names(l.active_ingredients) then null
      when ingredient_key(r.active_ingredients) = ingredient_key(l.active_ingredients)
           and (r.dosage_form is null or r.dosage_form = l.dosage_form)
           and (r.units_per_pack is null or r.units_per_pack = l.units_per_pack) then 'exact'
      else 'similar' end
    when r.category = 'ivd' then case
      when lower(r.test_parameter) is distinct from lower(l.test_parameter) or r.test_parameter is null then null
      when (r.method is null or r.method = l.method) and (r.units_per_pack is null or r.units_per_pack = l.units_per_pack) then 'exact'
      else 'similar' end
    when r.category = 'health' then case
      when lower(r.product_type) is distinct from lower(l.product_type) or r.product_type is null then null
      when r.size_variant is null or r.size_variant = l.size_variant then 'exact'
      else 'similar' end
  end;
$$;

-- Called by the seller after saving offers: records new matches of the caller's active offers with open requests of
-- buyers who may see the offer. Returns only the ids of the new notices (no buyer data).
create or replace function public.claim_new_request_matches() returns uuid[]
language sql volatile security definer set search_path = public as $$
  with ins as (
    insert into request_match_notices (request_id, listing_id, kind)
    select r.id, l.id, request_listing_match(r, l)
    from listings l
    join sourcing_requests r on r.category = l.category and r.status in ('open', 'in_progress', 'offered')
    where my_seller_company() is not null
      and l.seller_company_id = my_seller_company()
      and listing_visible_to(l, r.company_id)
      and request_listing_match(r, l) is not null
    on conflict (request_id, listing_id) do nothing
    returning id
  )
  select coalesce(array_agg(id), '{}') from ins;
$$;

revoke execute on function public.request_listing_match(public.sourcing_requests, public.listings) from public, anon, authenticated;
revoke execute on function public.claim_new_request_matches() from public, anon;
grant execute on function public.claim_new_request_matches() to authenticated;
