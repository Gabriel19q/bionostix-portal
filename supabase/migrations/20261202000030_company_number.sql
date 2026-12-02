-- Company number for every company (decision 02.12.2026): shown as "#48213" instead of "S-48213", and buyers get one too.
-- It is kept in the existing unique column seller_code. Buyers see it only for sellers (anonymous seller number);
-- sellers do not see the buyer's number. Existing sellers keep their digits (S-48213 -> #48213).
create or replace function public.new_company_no() returns text
language plpgsql volatile security definer set search_path = public as $$
declare v text;
begin
  loop
    v := '#' || (10000 + floor(random() * 90000))::int;
    exit when not exists (select 1 from companies where seller_code = v);
  end loop;
  return v;
end $$;

-- Every new or changed company gets a number in the new format (also when older functions still set "S-12345")
create or replace function public.company_no_trigger() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.seller_code is null or new.seller_code !~ '^#[0-9]{5}$' then
    if new.seller_code ~ '^S-[0-9]{5}$'
       and not exists (select 1 from companies where seller_code = '#' || substr(new.seller_code, 3) and id <> new.id) then
      new.seller_code := '#' || substr(new.seller_code, 3);
    else
      new.seller_code := new_company_no();
    end if;
  end if;
  return new;
end $$;

revoke execute on function public.new_company_no(), public.company_no_trigger() from public, anon, authenticated;

update companies set seller_code = '#' || substr(seller_code, 3) where seller_code ~ '^S-[0-9]{5}$';
do $$
declare r record;
begin
  for r in select id from companies where seller_code is null or seller_code !~ '^#[0-9]{5}$' loop
    update companies set seller_code = new_company_no() where id = r.id;
  end loop;
end $$;

create trigger companies_company_no before insert or update of seller_code on companies
  for each row execute function public.company_no_trigger();

-- get_my_account: adds company_no (own number, for buyers and sellers)
create or replace function public.get_my_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when c.id is null then null else jsonb_build_object(
    'company', jsonb_build_object(
      'id', c.id, 'name', c.name, 'address', c.address, 'vat_id', c.vat_id,
      'contact_name', c.contact_name, 'contact_email', c.contact_email, 'contact_phone', c.contact_phone,
      'status', c.status, 'wants_buy', c.wants_buy, 'wants_sell', c.wants_sell,
      'buy_status', c.buy_status, 'sell_status', c.sell_status,
      'seller_code', case when c.wants_sell then c.seller_code end,
      'company_no', c.seller_code,
      'seller_description', case when c.wants_sell then c.seller_description end,
      'commission_pct', case when c.wants_sell and c.sell_status = 'approved' then coalesce(c.commission_pct,
        (select (value #>> '{}')::numeric from app_settings where key = 'standard_commission_pct')) end,
      'eudamed_srn', c.eudamed_srn, 'country', c.country, 'member_since', coalesce(c.verified_on, c.created_at::date),
      'contact_rep', coalesce(c.contact_rep, (select value from app_settings where key = 'default_contact_rep'))),
    'sites', coalesce((select jsonb_agg(jsonb_build_object(
        'id', s.id, 'country', s.country, 'address', s.address,
        'status', s.status, 'licence_valid_until', s.licence_valid_until) order by s.created_at)
      from company_sites s where s.company_id = c.id), '[]'::jsonb),
    'categories', coalesce((select jsonb_agg(jsonb_build_object(
        'role', k.role, 'category', k.category, 'status', k.status) order by k.role, k.category)
      from company_categories k where k.company_id = c.id), '[]'::jsonb),
    'documents', coalesce((select jsonb_agg(jsonb_build_object(
        'id', d.id, 'file_name', d.file_name, 'kind', d.kind, 'site_id', d.site_id,
        'category', d.category, 'created_at', d.created_at, 'storage_path', d.storage_path) order by d.created_at)
      from documents d where d.company_id = c.id), '[]'::jsonb),
    'newsletter', (select case when n.confirmed_at is not null then 'confirmed' else 'pending' end
      from consents n where n.user_id = auth.uid() and n.kind = 'newsletter' and n.withdrawn_at is null
      order by n.accepted_at desc limit 1)
  ) end
  from profiles p left join companies c on c.id = p.company_id
  where p.id = auth.uid();
$$;

