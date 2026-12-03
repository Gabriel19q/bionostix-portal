-- Separate buyer and seller terms (decided 03.12.2026):
-- * Buyers accept the buyer terms (incl. subscription) at registration (new consent kind 'buyer_terms').
-- * Sellers no longer accept the seller terms at registration: Bionostix agrees the commission with each seller, enters
--   it at approval, and the seller accepts the seller terms together with the commission at the first sign-in after
--   approval (accept_seller_terms; consent kinds 'commission' = seller terms and 'commission_rate' = the rate).
--   confirm_my_commission is no longer callable by customers.

alter table public.consents drop constraint consents_kind_check;
alter table public.consents add constraint consents_kind_check
  check (kind in ('terms', 'confidentiality', 'commission', 'newsletter', 'commission_rate', 'buyer_terms'));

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
  if v_buy and coalesce((p -> 'consents' ->> 'buyer_terms')::boolean, false) is not true then
    raise exception 'buyers must accept the buyer terms';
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
  from unnest(array['terms', 'confidentiality', 'buyer_terms', 'newsletter']) k
  where (k in ('terms', 'confidentiality'))
     or (k = 'buyer_terms' and v_buy)
     or (k = 'newsletter' and coalesce((p -> 'consents' ->> 'newsletter')::boolean, false));

  update profiles set company_id = v_company, full_name = coalesce(full_name, trim(p ->> 'contact_name'))
  where id = v_uid;

  return jsonb_build_object('company_id', v_company, 'site_ids', to_jsonb(v_site_ids));
end $$;

create or replace function public.accept_seller_terms(p_pct numeric, p_version text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := my_seller_company();
  v_pct numeric;
  v_version text := left(trim(coalesce(p_version, '')), 50);
begin
  if v_company is null then raise exception 'not an approved seller'; end if;
  if v_version = '' then raise exception 'version of the seller terms is missing'; end if;
  select commission_pct into v_pct from companies where id = v_company;
  if v_pct is null then raise exception 'commission not set yet'; end if;
  if p_pct is distinct from v_pct then raise exception 'commission has changed'; end if;
  update companies set commission_confirmed_pct = v_pct, commission_confirmed_at = now() where id = v_company;
  insert into consents (company_id, user_id, kind, version) values
    (v_company, auth.uid(), 'commission', v_version),
    (v_company, auth.uid(), 'commission_rate', v_pct::text || ' %');
end $$;
revoke execute on function public.accept_seller_terms(numeric, text) from public, anon;
grant execute on function public.accept_seller_terms(numeric, text) to authenticated;

revoke execute on function public.confirm_my_commission(numeric) from authenticated;
