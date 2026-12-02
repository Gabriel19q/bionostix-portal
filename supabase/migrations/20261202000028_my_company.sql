-- "My company" for customers (decision 02.12.2026): see company data, change the address themselves (country stays),
-- see colleagues, and the Bionostix contact person (per company, otherwise the default contact).
alter table public.companies add column contact_rep jsonb;  -- {name, email, phone}, set by admins

create or replace function public.get_my_account() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when c.id is null then null else jsonb_build_object(
    'company', jsonb_build_object(
      'id', c.id, 'name', c.name, 'address', c.address, 'vat_id', c.vat_id,
      'contact_name', c.contact_name, 'contact_email', c.contact_email, 'contact_phone', c.contact_phone,
      'status', c.status, 'wants_buy', c.wants_buy, 'wants_sell', c.wants_sell,
      'buy_status', c.buy_status, 'sell_status', c.sell_status,
      'seller_code', case when c.wants_sell then c.seller_code end,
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

-- Customers change their own address (one site per company: both are kept in step). The country is not changed here.
create or replace function public.update_my_company_address(p_address text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := my_company_id();
  v_address text := left(nullif(trim(p_address), ''), 500);
begin
  if v_company is null then raise exception 'no company'; end if;
  if v_address is null then raise exception 'address missing'; end if;
  update companies set address = v_address, updated_at = now() where id = v_company;
  update company_sites set address = v_address where company_id = v_company;
end $$;

-- Colleagues of the own company (name and email only)
create or replace function public.get_my_company_users() returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('full_name', p.full_name, 'email', p.email, 'me', p.id = auth.uid())
    order by p.full_name nulls last, p.email), '[]'::jsonb)
  from profiles p where my_company_id() is not null and p.company_id = my_company_id();
$$;

revoke execute on function public.update_my_company_address(text), public.get_my_company_users() from public, anon;
grant execute on function public.update_my_company_address(text), public.get_my_company_users() to authenticated;
