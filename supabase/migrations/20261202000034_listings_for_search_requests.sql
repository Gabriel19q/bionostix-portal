-- Listings made for one buyer's search request (decision 02.12.2026).
-- * The seller creates the listing from the search request; it is linked to the request (for_request_id).
-- * The seller chooses whether all buyers see it (public) or only the buyer of the request.
-- * The buyer of the request confirms it directly: the order at the listed price is concluded at once (no request step).
--   Quantity between minimum order quantity and available stock. The listing is binding until valid_until.
-- The buyer stays anonymous to the seller until the order is concluded, as before.
alter table public.listings add column for_request_id uuid references public.sourcing_requests (id) on delete set null;
alter table public.listings add column public boolean not null default true;
create index on public.listings (for_request_id) where for_request_id is not null;

create or replace function public.save_listings_for(v_company uuid, p jsonb, p_status text) returns integer
language plpgsql security definer set search_path = public as $$
declare
  v_row jsonb;
  v_cat product_category;
  v_id uuid;
  v_n integer := 0;
  v_line integer := 0;
  v_docs text[];
  v_cp jsonb;
  v_expiry date;
  v_months integer;
  v_other text;
  v_req uuid;
  v_new boolean;
begin
  if v_company is null then raise exception 'not an approved seller'; end if;
  if p_status not in ('active', 'draft') then raise exception 'invalid status'; end if;
  if jsonb_typeof(p) <> 'array' or jsonb_array_length(p) = 0 then raise exception 'no offers'; end if;
  if jsonb_array_length(p) > 2000 then raise exception 'at most 2000 offers at once'; end if;

  for v_row in select * from jsonb_array_elements(p) loop
    v_line := v_line + 1;
    begin
      v_cat := (v_row ->> 'category')::product_category;
    exception when others then
      raise exception 'line %: unknown category', v_line;
    end;
    if not exists (select 1 from company_categories where company_id = v_company and role = 'sell'
                   and category = v_cat and status = 'approved') then
      raise exception 'line %: category not approved for you', v_line;
    end if;
    if coalesce(trim(v_row ->> 'product_name'), '') = '' or coalesce(trim(v_row ->> 'brand'), '') = ''
       or coalesce(trim(v_row ->> 'unit'), '') = '' or coalesce(trim(v_row ->> 'packaging_language'), '') = ''
       or coalesce(trim(v_row ->> 'incoterm_place'), '') = '' then
      raise exception 'line %: required field missing', v_line;
    end if;
    if v_cat in ('pharma', 'supplements') and (coalesce(trim(v_row ->> 'active_ingredients'), '') = ''
       or coalesce(trim(v_row ->> 'dosage_form'), '') = '') then
      raise exception 'line %: active ingredients and dosage form are required', v_line;
    end if;
    if v_cat = 'ivd' and (coalesce(trim(v_row ->> 'test_parameter'), '') = ''
       or coalesce(trim(v_row ->> 'method'), '') = '' or (v_row -> 'ce_marking') is null
       or jsonb_typeof(v_row -> 'ce_marking') <> 'boolean') then
      raise exception 'line %: test, method and CE marking are required', v_line;
    end if;
    if v_cat = 'health' and (coalesce(trim(v_row ->> 'product_type'), '') = ''
       or coalesce(trim(v_row ->> 'size_variant'), '') = '') then
      raise exception 'line %: product type and size are required', v_line;
    end if;
    foreach v_other in array array['dosage_form', 'test_parameter', 'method', 'product_type', 'size_variant'] loop
      if v_row ->> v_other = 'Other' and coalesce(trim(v_row ->> (v_other || '_other')), '') = '' then
        raise exception 'line %: please describe "Other"', v_line;
      end if;
    end loop;
    if (v_row ->> 'incoterm') not in ('EXW', 'FCA', 'CPT', 'CIP', 'DAP', 'DPU', 'DDP', 'FAS', 'FOB', 'CFR', 'CIF') then
      raise exception 'line %: unknown incoterm', v_line;
    end if;
    if (v_row ->> 'valid_until')::date < current_date then
      raise exception 'line %: offer validity is in the past', v_line;
    end if;
    v_expiry := nullif(v_row ->> 'expiry_date', '')::date;
    v_months := nullif(v_row ->> 'min_shelf_life_months', '')::integer;
    if num_nonnulls(v_expiry, v_months) <> 1 then raise exception 'line %: expiry missing', v_line; end if;
    if v_expiry is not null and v_expiry <= current_date then raise exception 'line %: product already expired', v_line; end if;
    if coalesce(v_row ->> 'buyers_mode', 'all') not in ('all', 'only', 'except')
       or coalesce(v_row ->> 'ship_mode', 'all') not in ('all', 'only', 'except') then
      raise exception 'line %: invalid country rule', v_line;
    end if;
    if coalesce(v_row ->> 'buyers_mode', 'all') <> 'all' and jsonb_array_length(coalesce(v_row -> 'buyers_countries', '[]')) = 0
       or coalesce(v_row ->> 'ship_mode', 'all') <> 'all' and jsonb_array_length(coalesce(v_row -> 'ship_countries', '[]')) = 0 then
      raise exception 'line %: country rule without countries', v_line;
    end if;
    if (v_row -> 'accepts_price_proposals') is not null and jsonb_typeof(v_row -> 'accepts_price_proposals') not in ('boolean', 'null') then
      raise exception 'line %: invalid price proposal setting', v_line;
    end if;
    v_docs := array(select jsonb_array_elements_text(coalesce(v_row -> 'documents_available', '[]')));
    if exists (select 1 from unnest(v_docs) d where d not in ('CoA', 'CPP', 'FSC', 'GMP certificate', 'Registration dossier',
        'Stability data', 'Declaration of conformity / CE certificate', 'ISO 13485 certificate', 'Certificate of origin', 'Other')) then
      raise exception 'line %: unknown document', v_line;
    end if;

    v_id := nullif(v_row ->> 'id', '')::uuid;
    v_new := v_id is null;
    if v_id is not null then
      if not exists (select 1 from listings where id = v_id and seller_company_id = v_company) then
        raise exception 'line %: offer not found', v_line;
      end if;
    else
      v_id := gen_random_uuid();
    end if;
    -- A listing made for one buyer's search request (02.12.2026). The link is set only when the listing is created.
    v_req := case when v_new then nullif(v_row ->> 'for_request_id', '')::uuid end;
    if v_req is not null and not exists (
        select 1 from sourcing_requests r where r.id = v_req and r.company_id <> v_company and r.category = v_cat
        and r.status in ('open', 'in_progress', 'offered')) then
      raise exception 'line %: search request no longer open', v_line;
    end if;
    if (v_row -> 'public') is not null and jsonb_typeof(v_row -> 'public') not in ('boolean', 'null') then
      raise exception 'line %: invalid visibility', v_line;
    end if;

    insert into listings as l (
      id, seller_company_id, category, item_no, product_name, name_on_pack, brand, active_ingredients,
      dosage_form, dosage_form_other, test_parameter, test_parameter_other, method, method_other,
      ce_marking, ivdr_class, sample_type, product_type, product_type_other, size_variant, size_variant_other,
      material, units_per_pack, unit, national_code, ma_holder, ean, packaging_language, quantity, moq, price,
      expiry_date, min_shelf_life_months, incoterm, incoterm_place, lead_time_days, valid_until,
      buyers_mode, buyers_countries, ship_mode, ship_countries, registered_in, documents_available, status,
      accepts_price_proposals, for_request_id, public)
    values (
      v_id, v_company, v_cat, left(nullif(trim(v_row ->> 'item_no'), ''), 100),
      left(trim(v_row ->> 'product_name'), 300), left(nullif(trim(v_row ->> 'name_on_pack'), ''), 300),
      left(trim(v_row ->> 'brand'), 200),
      left(nullif(trim(v_row ->> 'active_ingredients'), ''), 500),
      left(nullif(trim(v_row ->> 'dosage_form'), ''), 100), left(nullif(trim(v_row ->> 'dosage_form_other'), ''), 200),
      left(nullif(trim(v_row ->> 'test_parameter'), ''), 100), left(nullif(trim(v_row ->> 'test_parameter_other'), ''), 200),
      left(nullif(trim(v_row ->> 'method'), ''), 100), left(nullif(trim(v_row ->> 'method_other'), ''), 200),
      (v_row ->> 'ce_marking')::boolean, left(nullif(trim(v_row ->> 'ivdr_class'), ''), 50),
      left(nullif(trim(v_row ->> 'sample_type'), ''), 100),
      left(nullif(trim(v_row ->> 'product_type'), ''), 100), left(nullif(trim(v_row ->> 'product_type_other'), ''), 200),
      left(nullif(trim(v_row ->> 'size_variant'), ''), 100), left(nullif(trim(v_row ->> 'size_variant_other'), ''), 200),
      left(nullif(trim(v_row ->> 'material'), ''), 100),
      (v_row ->> 'units_per_pack')::integer, left(trim(v_row ->> 'unit'), 50),
      left(nullif(trim(v_row ->> 'national_code'), ''), 50), left(nullif(trim(v_row ->> 'ma_holder'), ''), 200),
      left(nullif(trim(v_row ->> 'ean'), ''), 20), left(trim(v_row ->> 'packaging_language'), 200),
      (v_row ->> 'quantity')::integer, nullif(v_row ->> 'moq', '')::integer, (v_row ->> 'price')::numeric,
      v_expiry, v_months, v_row ->> 'incoterm', left(trim(v_row ->> 'incoterm_place'), 200),
      nullif(v_row ->> 'lead_time_days', '')::integer, (v_row ->> 'valid_until')::date,
      coalesce(v_row ->> 'buyers_mode', 'all'),
      array(select left(x, 100) from jsonb_array_elements_text(coalesce(v_row -> 'buyers_countries', '[]')) x limit 250),
      coalesce(v_row ->> 'ship_mode', 'all'),
      array(select left(x, 100) from jsonb_array_elements_text(coalesce(v_row -> 'ship_countries', '[]')) x limit 250),
      array(select left(x, 100) from jsonb_array_elements_text(coalesce(v_row -> 'registered_in', '[]')) x limit 250),
      v_docs, p_status, coalesce((v_row ->> 'accepts_price_proposals')::boolean, true),
      v_req, v_req is null or coalesce((v_row ->> 'public')::boolean, true))
    on conflict (id) do update set
      category = excluded.category, item_no = excluded.item_no, product_name = excluded.product_name,
      name_on_pack = excluded.name_on_pack,
      brand = excluded.brand, active_ingredients = excluded.active_ingredients,
      dosage_form = excluded.dosage_form, dosage_form_other = excluded.dosage_form_other,
      test_parameter = excluded.test_parameter, test_parameter_other = excluded.test_parameter_other,
      method = excluded.method, method_other = excluded.method_other, ce_marking = excluded.ce_marking,
      ivdr_class = excluded.ivdr_class, sample_type = excluded.sample_type, product_type = excluded.product_type,
      product_type_other = excluded.product_type_other, size_variant = excluded.size_variant,
      size_variant_other = excluded.size_variant_other, material = excluded.material,
      units_per_pack = excluded.units_per_pack, unit = excluded.unit, national_code = excluded.national_code,
      ma_holder = excluded.ma_holder, ean = excluded.ean, packaging_language = excluded.packaging_language,
      quantity = excluded.quantity, moq = excluded.moq, price = excluded.price, expiry_date = excluded.expiry_date,
      min_shelf_life_months = excluded.min_shelf_life_months, incoterm = excluded.incoterm,
      incoterm_place = excluded.incoterm_place, lead_time_days = excluded.lead_time_days,
      valid_until = excluded.valid_until, buyers_mode = excluded.buyers_mode,
      buyers_countries = excluded.buyers_countries, ship_mode = excluded.ship_mode,
      ship_countries = excluded.ship_countries, registered_in = excluded.registered_in,
      documents_available = excluded.documents_available, status = excluded.status,
      accepts_price_proposals = excluded.accepts_price_proposals,
      public = l.for_request_id is null or coalesce((v_row ->> 'public')::boolean, l.public)
    where l.seller_company_id = v_company;

    delete from listing_country_prices where listing_id = v_id;
    if jsonb_array_length(coalesce(v_row -> 'country_prices', '[]')) > 250 then
      raise exception 'line %: too many country prices', v_line;
    end if;
    for v_cp in select * from jsonb_array_elements(coalesce(v_row -> 'country_prices', '[]')) loop
      if coalesce(trim(v_cp ->> 'country'), '') = '' or coalesce((v_cp ->> 'price')::numeric, 0) <= 0 then
        raise exception 'line %: invalid country price', v_line;
      end if;
      insert into listing_country_prices (listing_id, country, price)
      values (v_id, left(trim(v_cp ->> 'country'), 100), (v_cp ->> 'price')::numeric)
      on conflict (listing_id, country) do update set price = excluded.price;
    end loop;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $$;
revoke execute on function public.save_listings_for(uuid, jsonb, text) from public, anon, authenticated;

-- Private listings are visible only to the buyer company of the linked search request
create or replace function public.listing_visible_to(l public.listings, p_company uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select l.status = 'active' and l.valid_until >= current_date and l.quantity > 0
    and l.seller_company_id <> p_company
    and (l.public or exists (select 1 from sourcing_requests r where r.id = l.for_request_id and r.company_id = p_company))
    and exists (select 1 from company_categories k where k.company_id = p_company and k.role = 'buy'
                and k.category = l.category and k.status = 'approved')
    and (select case l.buyers_mode
           when 'all' then true
           when 'only' then c.country = any(l.buyers_countries)
           else not (c.country = any(l.buyers_countries)) end
         from companies c where c.id = p_company);
$$;
revoke execute on function public.listing_visible_to(public.listings, uuid) from public, anon, authenticated;

create or replace function public.listing_for_buyer(l public.listings, p_company uuid) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', l.id, 'category', l.category, 'product_name', l.product_name, 'name_on_pack', l.name_on_pack,
    'brand', l.brand, 'active_ingredients', l.active_ingredients, 'dosage_form', coalesce(l.dosage_form_other, l.dosage_form),
    'test_parameter', coalesce(l.test_parameter_other, l.test_parameter), 'method', coalesce(l.method_other, l.method),
    'ce_marking', l.ce_marking, 'ivdr_class', l.ivdr_class, 'sample_type', l.sample_type,
    'product_type', coalesce(l.product_type_other, l.product_type), 'size_variant', coalesce(l.size_variant_other, l.size_variant),
    'material', l.material, 'units_per_pack', l.units_per_pack, 'unit', l.unit, 'national_code', l.national_code,
    'ean', l.ean, 'packaging_language', l.packaging_language, 'quantity', l.quantity, 'moq', l.moq,
    'price', l.price, 'accepts_price_proposals', l.accepts_price_proposals,
    'expiry_date', l.expiry_date, 'min_shelf_life_months', l.min_shelf_life_months, 'incoterm', l.incoterm,
    'incoterm_place', l.incoterm_place, 'lead_time_days', l.lead_time_days, 'valid_until', l.valid_until,
    'registered_in', l.registered_in, 'documents_available', l.documents_available,
    'for_your_request', (select r.number from sourcing_requests r where r.id = l.for_request_id and r.company_id = p_company),
    'direct_confirm', l.for_request_id is not null
      and exists (select 1 from sourcing_requests r where r.id = l.for_request_id and r.company_id = p_company),
    'seller_code', s.seller_code, 'seller_country', s.country, 'updated_at', l.updated_at)
  from companies s where s.id = l.seller_company_id;
$$;
revoke execute on function public.listing_for_buyer(public.listings, uuid) from public, anon, authenticated;

create or replace function public.submit_order(p jsonb) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_buyer uuid := my_buyer_company();
  l listings;
  v_qty integer;
  v_delivery text := trim(coalesce(p ->> 'delivery_country', ''));
  v_final text := nullif(trim(coalesce(p ->> 'final_destination', '')), '');
  v_needed date := nullif(p ->> 'needed_by', '')::date;
  v_docs text[];
  v_offer jsonb;
  v_id uuid;
  v_proposal numeric := nullif(p ->> 'proposed_price', '')::numeric;
  v_direct boolean;
begin
  if v_buyer is null then raise exception 'not an approved buyer'; end if;
  if (select count(*) from market_orders where buyer_company_id = v_buyer and created_at > now() - interval '1 day') >= 100 then
    raise exception 'too many requests today';
  end if;
  select * into l from listings where id = nullif(p ->> 'listing_id', '')::uuid;
  if l.id is null or not listing_visible_to(l, v_buyer) then raise exception 'offer not available'; end if;
  v_qty := (p ->> 'quantity')::integer;
  if v_qty is null or v_qty <= 0 then raise exception 'quantity missing'; end if;
  if v_qty > l.quantity then raise exception 'more than available'; end if;
  if l.moq is not null and v_qty < l.moq then raise exception 'below minimum order quantity'; end if;
  if v_delivery = '' then raise exception 'delivery country missing'; end if;
  if not country_allowed(l.ship_mode, l.ship_countries, v_delivery)
     or (v_final is not null and not country_allowed(l.ship_mode, l.ship_countries, v_final)) then
    raise exception 'offer cannot be shipped to this country';
  end if;
  if v_needed is not null and v_needed <= current_date then raise exception 'date must be in the future'; end if;
  v_docs := array(select jsonb_array_elements_text(coalesce(p -> 'required_documents', '[]')));
  -- Buyers may ask for any document type; the seller confirms (or declines / counters) when answering
  if exists (select 1 from unnest(v_docs) d where not (d = any(array['CoA', 'CPP', 'FSC', 'GMP certificate',
      'Registration dossier', 'Stability data', 'Declaration of conformity / CE certificate', 'ISO 13485 certificate',
      'Certificate of origin', 'Other']))) then
    raise exception 'unknown document';
  end if;
  if v_proposal is not null then
    if not l.accepts_price_proposals then raise exception 'seller does not accept price proposals'; end if;
    if v_proposal <= 0 or v_proposal >= l.price then raise exception 'price proposal must be below the offer price'; end if;
  end if;
  v_offer := listing_for_buyer(l, v_buyer);
  insert into market_orders (listing_id, buyer_company_id, seller_company_id, created_by, category, product, unit_price,
    offer_price, price_proposed, quantity, delivery_country, final_destination, needed_by, required_documents, comment)
  values (l.id, v_buyer, l.seller_company_id, auth.uid(), l.category, v_offer - 'seller_country' - 'for_your_request' - 'direct_confirm',
    coalesce(round(v_proposal, 2), l.price), l.price, v_proposal is not null,
    v_qty, left(v_delivery, 100), left(v_final, 100), v_needed, v_docs, left(nullif(trim(p ->> 'comment'), ''), 2000))
  returning id into v_id;
  -- Listing made for this buyer's search request (02.12.2026): the seller has already committed to it, so the buyer's
  -- order at the listed price with documents the seller offers concludes the contract directly. A price proposal or
  -- other documents go the normal way as a request.
  v_direct := l.for_request_id is not null and v_proposal is null
    and exists (select 1 from sourcing_requests r where r.id = l.for_request_id and r.company_id = v_buyer)
    and not exists (select 1 from unnest(v_docs) d where not (d = any(coalesce(l.documents_available, '{}'))));
  if v_direct then
    perform accept_order_internal(v_id, v_qty, l.price, 'buyer');
  else
    perform order_event(v_id, 'buyer', 'requested');
  end if;
  return v_id;
end $$;

-- The seller's own listings, with the number of the search request a listing was made for
create or replace function public.get_my_listings() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(to_jsonb(l) - 'seller_company_id' || jsonb_build_object('country_prices',
    coalesce((select jsonb_agg(jsonb_build_object('country', cp.country, 'price', cp.price) order by cp.country)
              from listing_country_prices cp where cp.listing_id = l.id), '[]'::jsonb),
    'for_request_number', (select r.number from sourcing_requests r where r.id = l.for_request_id))
    order by l.status, l.updated_at desc), '[]'::jsonb)
  from listings l
  where l.seller_company_id = my_seller_company();
$$;

revoke execute on function public.submit_order(jsonb), public.get_my_listings() from public, anon;
grant execute on function public.submit_order(jsonb), public.get_my_listings() to authenticated;

-- A listing made for a search request always counts as an exact match for that request, even if the seller changed
-- product details; the buyer is e-mailed like for any new match.
create or replace function public.get_my_request_matches() returns jsonb
language sql stable security definer set search_path = public as $$
  with b as (select my_buyer_company() as company),
  req as (select s.* from sourcing_requests s, b where s.company_id = b.company and s.status in ('open', 'in_progress', 'offered')),
  vis as (select l.* from listings l, b where b.company is not null and listing_visible_to(l, b.company)),
  m as (
    select r.id as request_id, v.id as listing_id,
      case
        when v.for_request_id = r.id then 'exact'
        when r.category in ('pharma', 'supplements') and ingredient_key(r.active_ingredients) = ingredient_key(v.active_ingredients)
             and (r.dosage_form is null or r.dosage_form = v.dosage_form)
             and (r.units_per_pack is null or r.units_per_pack = v.units_per_pack) then 'exact'
        when r.category = 'ivd' and lower(r.test_parameter) = lower(v.test_parameter)
             and (r.method is null or r.method = v.method)
             and (r.units_per_pack is null or r.units_per_pack = v.units_per_pack) then 'exact'
        when r.category = 'health' and lower(r.product_type) = lower(v.product_type)
             and (r.size_variant is null or r.size_variant = v.size_variant) then 'exact'
        else 'similar' end as kind
    from req r join vis v on v.category = r.category
    where v.for_request_id = r.id
       or (r.category in ('pharma', 'supplements') and cardinality(ingredient_names(r.active_ingredients)) > 0
           and ingredient_names(r.active_ingredients) = ingredient_names(v.active_ingredients))
       or (r.category = 'ivd' and lower(r.test_parameter) = lower(v.test_parameter))
       or (r.category = 'health' and lower(r.product_type) = lower(v.product_type))
  )
  select coalesce(jsonb_agg(jsonb_build_object('request_id', m.request_id, 'kind', m.kind,
    'offer', listing_for_buyer(l, (select company from b))) order by m.kind, l.updated_at desc), '[]'::jsonb)
  from m join listings l on l.id = m.listing_id;
$$;

create or replace function public.claim_new_request_matches() returns uuid[]
language sql volatile security definer set search_path = public as $$
  with ins as (
    insert into request_match_notices (request_id, listing_id, kind)
    select r.id, l.id, case when l.for_request_id = r.id then 'exact' else request_listing_match(r, l) end
    from listings l
    join sourcing_requests r on r.category = l.category and r.status in ('open', 'in_progress', 'offered')
    where my_seller_company() is not null
      and l.seller_company_id = my_seller_company()
      and listing_visible_to(l, r.company_id)
      and (l.for_request_id = r.id or request_listing_match(r, l) is not null)
    on conflict (request_id, listing_id) do nothing
    returning id
  )
  select coalesce(array_agg(id), '{}') from ins;
$$;

revoke execute on function public.get_my_request_matches(), public.claim_new_request_matches() from public, anon;
grant execute on function public.get_my_request_matches(), public.claim_new_request_matches() to authenticated;
