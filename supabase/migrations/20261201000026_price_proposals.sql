-- One price per offer (decision 01.12.2026): country prices are no longer shown or used; the table stays for later.
-- Instead the seller decides per offer whether buyers may propose a lower price. A proposal makes the binding
-- request at the buyer's price; the seller accepts, declines or counters as usual. "Registered in" is no longer
-- filled in by the portal (column stays).
alter table public.listings add column accepts_price_proposals boolean not null default true;
alter table public.market_orders add column offer_price numeric(12,2), add column price_proposed boolean not null default false;
update public.market_orders set offer_price = unit_price where offer_price is null;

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
    if v_id is not null then
      if not exists (select 1 from listings where id = v_id and seller_company_id = v_company) then
        raise exception 'line %: offer not found', v_line;
      end if;
    else
      v_id := gen_random_uuid();
    end if;

    insert into listings as l (
      id, seller_company_id, category, item_no, product_name, name_on_pack, brand, active_ingredients,
      dosage_form, dosage_form_other, test_parameter, test_parameter_other, method, method_other,
      ce_marking, ivdr_class, sample_type, product_type, product_type_other, size_variant, size_variant_other,
      material, units_per_pack, unit, national_code, ma_holder, ean, packaging_language, quantity, moq, price,
      expiry_date, min_shelf_life_months, incoterm, incoterm_place, lead_time_days, valid_until,
      buyers_mode, buyers_countries, ship_mode, ship_countries, registered_in, documents_available, status,
      accepts_price_proposals)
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
      v_docs, p_status, coalesce((v_row ->> 'accepts_price_proposals')::boolean, true))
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
      accepts_price_proposals = excluded.accepts_price_proposals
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
  v_final text := trim(coalesce(nullif(p ->> 'final_destination', ''), p ->> 'delivery_country', ''));
  v_needed date := nullif(p ->> 'needed_by', '')::date;
  v_docs text[];
  v_offer jsonb;
  v_id uuid;
  v_proposal numeric := nullif(p ->> 'proposed_price', '')::numeric;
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
  if not country_allowed(l.ship_mode, l.ship_countries, v_delivery) or not country_allowed(l.ship_mode, l.ship_countries, v_final) then
    raise exception 'offer cannot be shipped to this country';
  end if;
  if v_needed is not null and v_needed <= current_date then raise exception 'date must be in the future'; end if;
  v_docs := array(select jsonb_array_elements_text(coalesce(p -> 'required_documents', '[]')));
  if exists (select 1 from unnest(v_docs) d where not (d = any(l.documents_available))) then
    raise exception 'document not offered by the seller';
  end if;
  if v_proposal is not null then
    if not l.accepts_price_proposals then raise exception 'seller does not accept price proposals'; end if;
    if v_proposal <= 0 or v_proposal >= l.price then raise exception 'price proposal must be below the offer price'; end if;
  end if;
  v_offer := listing_for_buyer(l, v_buyer);
  insert into market_orders (listing_id, buyer_company_id, seller_company_id, created_by, category, product, unit_price,
    offer_price, price_proposed, quantity, delivery_country, final_destination, needed_by, required_documents, comment)
  values (l.id, v_buyer, l.seller_company_id, auth.uid(), l.category, v_offer - 'seller_country',
    coalesce(round(v_proposal, 2), l.price), l.price, v_proposal is not null,
    v_qty, left(v_delivery, 100), left(v_final, 100), v_needed, v_docs, left(nullif(trim(p ->> 'comment'), ''), 2000))
  returning id into v_id;
  perform order_event(v_id, 'buyer', 'requested');
  return v_id;
end $$;


create or replace function public.order_for_me(o public.market_orders) returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select my_company_id() as id),
  side as (select case when (select id from me) = o.seller_company_id then 'seller' else 'buyer' end as s),
  open_deal as (select o.status in ('accepted', 'paid', 'shipped', 'completed') as yes)
  select jsonb_build_object(
    'id', o.id, 'number', o.number, 'side', (select s from side), 'status', o.status, 'category', o.category,
    'product', o.product, 'unit_price', o.unit_price, 'offer_price', o.offer_price, 'price_proposed', o.price_proposed, 'quantity', o.quantity, 'total', round(o.unit_price * o.quantity, 2),
    'delivery_country', o.delivery_country, 'final_destination', o.final_destination, 'needed_by', o.needed_by,
    'required_documents', o.required_documents, 'comment', o.comment,
    'counter_quantity', o.counter_quantity, 'counter_price', o.counter_price, 'counter_note', o.counter_note,
    'decline_reason', o.decline_reason, 'accepted_at', o.accepted_at, 'tracking', o.tracking,
    'created_at', o.created_at, 'updated_at', o.updated_at, 'listing_id', o.listing_id,
    'seller', case
      when (select s from side) = 'seller' or o.seller_revealed_at is not null then
        (select jsonb_build_object('code', c.seller_code, 'name', c.name, 'country', c.country, 'address', c.address,
                                   'vat_id', c.vat_id, 'contact_email', c.contact_email, 'contact_phone', c.contact_phone)
         from companies c where c.id = o.seller_company_id)
      else (select jsonb_build_object('code', c.seller_code, 'country', c.country) from companies c where c.id = o.seller_company_id) end,
    'buyer', case
      when (select s from side) = 'buyer' then null
      when (select yes from open_deal) then
        (select jsonb_build_object('name', c.name, 'country', c.country, 'address', c.address, 'vat_id', c.vat_id,
                  'contact_name', c.contact_name, 'contact_email', c.contact_email, 'contact_phone', c.contact_phone,
                  'documents', coalesce((select jsonb_agg(jsonb_build_object('file_name', d.file_name, 'kind', d.kind,
                                 'storage_path', d.storage_path) order by d.created_at)
                               from documents d where d.company_id = c.id and d.storage_path like 'company/%'), '[]'::jsonb))
         from companies c where c.id = o.buyer_company_id)
      else
        (select jsonb_build_object('country', c.country,
                  'licence_valid_until', coalesce((select min(s.licence_valid_until) from company_sites s
                                                   where s.company_id = c.id and s.status = 'approved'), c.license_expires_on),
                  'completed_deals', (select count(*) from market_orders x where x.buyer_company_id = c.id
                                      and x.status in ('accepted', 'paid', 'shipped', 'completed')))
         from companies c where c.id = o.buyer_company_id) end,
    'documents', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'kind', d.kind, 'file_name', d.file_name,
                   'storage_path', d.storage_path, 'mine', d.uploaded_by_company = (select id from me),
                   'created_at', d.created_at) order by d.created_at)
                 from market_order_documents d where d.order_id = o.id), '[]'::jsonb),
    'events', coalesce((select jsonb_agg(jsonb_build_object('actor', e.actor, 'event', e.event, 'note', e.note,
                 'created_at', e.created_at) order by e.id)
               from market_order_events e where e.order_id = o.id), '[]'::jsonb)
  );
$$;
revoke execute on function public.order_for_me(public.market_orders) from public, anon, authenticated;
