-- EUDAMED registration number (SRN), decided 03.12.2026:
-- * Registration: optional SRN for every company that buys or sells IVDs (before: IVD sellers only).
-- * Order: an IVD listing from a seller outside the EEA delivered into the EEA is an import (Art. 2 No. 28, Art. 28
--   IVDR: the importer registers in EUDAMED before placing the device on the market). The buyer must then give the
--   importer's SRN. It is stored on the order, shown to the seller only once the contract is concluded (it identifies
--   the buyer) and copied to the buyer's company if that has none yet.

create or replace function public.is_eea_country(p text) returns boolean
language sql immutable set search_path = public as $$
  select coalesce(p, '') = any(array['Austria', 'Belgium', 'Bulgaria', 'Croatia', 'Cyprus', 'Czechia', 'Denmark',
    'Estonia', 'Finland', 'France', 'Germany', 'Greece', 'Hungary', 'Ireland', 'Italy', 'Latvia', 'Lithuania',
    'Luxembourg', 'Malta', 'Netherlands', 'Poland', 'Portugal', 'Romania', 'Slovakia', 'Slovenia', 'Spain', 'Sweden',
    'Iceland', 'Liechtenstein', 'Norway']);
$$;
revoke execute on function public.is_eea_country(text) from public, anon;
grant execute on function public.is_eea_country(text) to authenticated;

alter table public.market_orders add column importer_srn text;

create or replace function public.apply_for_access_v2(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_company uuid;
  v_buy boolean := coalesce((p ->> 'wants_buy')::boolean, false);
  v_sell boolean := coalesce((p ->> 'wants_sell')::boolean, false);
  v_phone text := regexp_replace(coalesce(p ->> 'phone', ''), '[\s().\/-]', '', 'g');
  v_version text := left(coalesce(p ->> 'version', ''), 50);
  v_sites jsonb := coalesce(p -> 'sites', '[]'::jsonb);
  v_cats jsonb := coalesce(p -> 'sell_categories', '[]'::jsonb);
  v_buy_cats jsonb := coalesce(p -> 'buy_categories', '[]'::jsonb);
  v_desc text := trim(coalesce(p ->> 'seller_description', ''));
  v_site jsonb;
  v_site_ids uuid[] := '{}';
  v_site_id uuid;
  v_cat text;
  v_code text;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  if (select company_id from profiles where id = v_uid) is not null then
    raise exception 'access already requested';
  end if;
  if length(trim(coalesce(p ->> 'name', ''))) = 0 then raise exception 'company name is required'; end if;
  if length(trim(coalesce(p ->> 'contact_name', ''))) = 0 then raise exception 'contact person is required'; end if;
  if v_phone !~ '^\+[1-9][0-9]{6,14}$' then
    raise exception 'phone number must be in international format';
  end if;
  if not (v_buy or v_sell) then raise exception 'choose buy and/or sell'; end if;
  if v_version = '' then raise exception 'version of the accepted terms is missing'; end if;

  if jsonb_typeof(v_sites) <> 'array' or jsonb_array_length(v_sites) = 0 then
    raise exception 'at least one site (country) is required';
  end if;
  if jsonb_array_length(v_sites) > 20 then raise exception 'too many sites'; end if;
  for v_site in select * from jsonb_array_elements(v_sites) loop
    if length(trim(coalesce(v_site ->> 'country', ''))) = 0 then
      raise exception 'every site needs a country';
    end if;
  end loop;

  if coalesce((p -> 'consents' ->> 'terms')::boolean, false) is not true
     or coalesce((p -> 'consents' ->> 'confidentiality')::boolean, false) is not true then
    raise exception 'terms of use and confidentiality must be accepted';
  end if;

  if v_buy then
    if jsonb_typeof(v_buy_cats) <> 'array' or jsonb_array_length(v_buy_cats) = 0 then
      raise exception 'buyers must choose at least one category';
    end if;
    for v_cat in select jsonb_array_elements_text(v_buy_cats) loop
      if v_cat not in ('pharma', 'ivd', 'supplements', 'health') then
        raise exception 'unknown category';
      end if;
    end loop;
  end if;

  if v_sell then
    if jsonb_typeof(v_cats) <> 'array' or jsonb_array_length(v_cats) = 0 then
      raise exception 'sellers must choose at least one category';
    end if;
    for v_cat in select jsonb_array_elements_text(v_cats) loop
      if v_cat not in ('pharma', 'ivd', 'supplements', 'health') then
        raise exception 'unknown category';
      end if;
    end loop;
    if coalesce((p -> 'consents' ->> 'commission')::boolean, false) is not true then
      raise exception 'sellers must accept the commission agreement';
    end if;
    if v_cats ? 'ivd' and coalesce((p ->> 'ivdr_confirmed')::boolean, false) is not true then
      raise exception 'IVD sellers must confirm the distributor obligations under the IVDR';
    end if;
    -- Anonymous seller number shown to buyers, e.g. S-48213
    loop
      v_code := 'S-' || (10000 + floor(random() * 90000))::int;
      exit when not exists (select 1 from companies where seller_code = v_code);
    end loop;
  end if;

  insert into companies (
    name, country, address, contact_name, contact_email, contact_phone, vat_id,
    wants_buy, wants_sell, buy_status, sell_status, seller_code, seller_description,
    eudamed_srn, ivdr_duties_confirmed_at)
  values (
    trim(p ->> 'name'), trim(v_sites -> 0 ->> 'country'), nullif(trim(coalesce(p ->> 'address', '')), ''),
    trim(p ->> 'contact_name'), (select email from profiles where id = v_uid), trim(p ->> 'phone'),
    nullif(trim(coalesce(p ->> 'vat_id', '')), ''),
    v_buy, v_sell,
    case when v_buy then 'applied'::approval_status end,
    case when v_sell then 'applied'::approval_status end,
    v_code, case when v_sell then nullif(left(v_desc, 1000), '') end,
    case when (v_sell and v_cats ? 'ivd') or (v_buy and v_buy_cats ? 'ivd')
      then nullif(left(trim(coalesce(p ->> 'eudamed_srn', '')), 40), '') end,
    case when v_sell and v_cats ? 'ivd' then now() end)
  returning id into v_company;

  for v_site in select * from jsonb_array_elements(v_sites) loop
    insert into company_sites (company_id, country, address)
    values (v_company, trim(v_site ->> 'country'), nullif(trim(coalesce(v_site ->> 'address', '')), ''))
    returning id into v_site_id;
    v_site_ids := v_site_ids || v_site_id;
  end loop;

  if v_buy then
    insert into company_categories (company_id, role, category)
    select distinct v_company, 'buy', c::product_category from jsonb_array_elements_text(v_buy_cats) c;
  end if;
  if v_sell then
    insert into company_categories (company_id, role, category)
    select distinct v_company, 'sell', c::product_category from jsonb_array_elements_text(v_cats) c;
  end if;

  insert into consents (company_id, user_id, kind, version, confirm_token)
  select v_company, v_uid, k, v_version, case when k = 'newsletter' then gen_random_uuid() end
  from unnest(array['terms', 'confidentiality', 'commission', 'newsletter']) k
  where (k in ('terms', 'confidentiality'))
     or (k = 'commission' and v_sell)
     or (k = 'newsletter' and coalesce((p -> 'consents' ->> 'newsletter')::boolean, false));

  update profiles set company_id = v_company, full_name = coalesce(full_name, trim(p ->> 'contact_name'))
  where id = v_uid;

  return jsonb_build_object('company_id', v_company, 'site_ids', to_jsonb(v_site_ids));
end $$;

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
  v_srn text := nullif(left(trim(coalesce(p ->> 'importer_srn', '')), 40), '');
  v_import boolean;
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
  -- IVD from outside the EEA delivered into the EEA: the importer's EUDAMED SRN is required (03.12.2026)
  v_import := l.category = 'ivd' and is_eea_country(v_delivery)
    and not is_eea_country((select country from companies where id = l.seller_company_id));
  if v_import and v_srn is null then raise exception 'importer srn required'; end if;
  if not v_import then v_srn := null; end if;
  if v_srn is not null then
    update companies set eudamed_srn = v_srn where id = v_buyer and eudamed_srn is null;
  end if;
  v_offer := listing_for_buyer(l, v_buyer);
  insert into market_orders (listing_id, buyer_company_id, seller_company_id, created_by, category, product, unit_price,
    offer_price, price_proposed, quantity, delivery_country, final_destination, needed_by, required_documents, comment, importer_srn)
  values (l.id, v_buyer, l.seller_company_id, auth.uid(), l.category, v_offer - 'seller_country' - 'for_your_request' - 'direct_confirm',
    coalesce(round(v_proposal, 2), l.price), l.price, v_proposal is not null,
    v_qty, left(v_delivery, 100), left(v_final, 100), v_needed, v_docs, left(nullif(trim(p ->> 'comment'), ''), 2000), v_srn)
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
    'importer_srn', case when (select s from side) = 'buyer' or (select yes from open_deal) then o.importer_srn end,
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
