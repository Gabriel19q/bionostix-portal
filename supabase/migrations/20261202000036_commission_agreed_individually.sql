-- Commission agreed individually (decision 02.12.2026, variant B, replaces the standard rate at registration):
-- * Registration: the seller accepts the seller terms; no rate is shown.
-- * Bionostix talks to the seller and enters the agreed rate when approving the seller (companies.commission_pct).
-- * At the first sign-in the seller confirms this rate. Only then can listings be published. A changed rate must be
--   confirmed again. Each confirmation is stored in consents (kind 'commission_rate', version = the rate).
alter table public.companies add column commission_confirmed_pct numeric(5,2);
alter table public.companies add column commission_confirmed_at timestamptz;
alter table public.consents drop constraint consents_kind_check;
alter table public.consents add constraint consents_kind_check
  check (kind in ('terms', 'confidentiality', 'commission', 'newsletter', 'commission_rate'));

-- No rate at registration any more
drop trigger consent_add_commission_rate on public.consents;
revoke execute on function public.get_standard_commission() from anon, authenticated;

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
      -- Individually agreed rate, set by Bionostix at approval; the seller confirms it before publishing (02.12.2026)
      'commission_pct', case when c.wants_sell and c.sell_status = 'approved' then c.commission_pct end,
      'commission_confirmed', case when c.wants_sell and c.sell_status = 'approved' then
        c.commission_pct is not null and c.commission_confirmed_pct = c.commission_pct end,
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

create or replace function public.confirm_my_commission(p_pct numeric) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_company uuid := my_seller_company();
  v_pct numeric;
begin
  if v_company is null then raise exception 'not an approved seller'; end if;
  select commission_pct into v_pct from companies where id = v_company;
  if v_pct is null then raise exception 'commission not set yet'; end if;
  if p_pct is distinct from v_pct then raise exception 'commission has changed'; end if;
  update companies set commission_confirmed_pct = v_pct, commission_confirmed_at = now() where id = v_company;
  insert into consents (company_id, user_id, kind, version) values (v_company, auth.uid(), 'commission_rate', v_pct::text || ' %');
end $$;
revoke execute on function public.confirm_my_commission(numeric) from public, anon;
grant execute on function public.confirm_my_commission(numeric) to authenticated;

-- Publishing needs the confirmed commission (admin-prepared drafts do not)
create or replace function public.save_listings(p jsonb) returns integer
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from companies c where c.id = my_seller_company()
                 and c.commission_pct is not null and c.commission_confirmed_pct = c.commission_pct) then
    raise exception 'commission not confirmed';
  end if;
  return save_listings_for(my_seller_company(), p, 'active');
end $$;
revoke execute on function public.save_listings(jsonb) from public, anon;
grant execute on function public.save_listings(jsonb) to authenticated;
