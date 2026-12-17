-- Referral programme "Refer a partner" (decision Jan 17.12.2026, SPEC.md "Empfehlungsprogramm").
-- Every approved company has a personal referral code. A new company that registers with it is linked to the
-- referrer. After the first completed transaction of the referred company (accepted order as buyer or seller) and
-- once Bionostix has received the commission for it, the referrer gets a reward by tier (up to EUR 5,000, net).
-- Bionostix settles it by credit note (Gutschrift), paid by bank transfer or offset against a commission invoice.

alter table public.companies
  add column referral_code text unique,
  add column referred_by uuid references public.companies(id) on delete set null,
  add column referred_at timestamptz,
  add column payout_account_holder text,
  add column payout_iban text,
  add column payout_bic text,
  add column payout_details_at timestamptz;

alter table public.companies add constraint companies_not_self_referred check (referred_by is null or referred_by <> id);

-- One reward per referred company, created by Bionostix when the commission for the first transaction was received.
-- Credit note data is a snapshot: it never changes once the number is assigned.
create table public.referral_rewards (
  referred_company_id uuid primary key references public.companies(id) on delete cascade,
  referrer_company_id uuid not null references public.companies(id) on delete cascade,
  order_id uuid references public.market_orders(id) on delete set null,
  order_number text not null,
  order_value numeric(14,2) not null,
  reward_eur numeric(12,2) not null check (reward_eur > 0),
  commission_received_at timestamptz not null default now(),
  credit_note_number text unique,
  credit_note_date date,
  vat_mode text check (vat_mode in ('de_vat', 'reverse_charge')),
  vat_eur numeric(12,2),
  total_eur numeric(12,2),
  supplier jsonb,                -- referrer's name, address, VAT ID and bank details at the time of the credit note
  payout_method text check (payout_method in ('transfer', 'offset')),
  paid_out_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.referral_rewards enable row level security;
create policy referral_rewards_admin on public.referral_rewards for all using (public.is_admin()) with check (public.is_admin());

-- Document numbers like the existing Word invoices: date + running number of the day, with a letter per kind
-- (P = portal invoice, G = credit note / Gutschrift), e.g. 15022027-G1. Decision Jan 17.12.2026.
create table public.document_numbers (
  day date not null,
  kind text not null check (kind in ('P', 'G')),
  last_no integer not null default 0,
  primary key (day, kind)
);
alter table public.document_numbers enable row level security;
create policy document_numbers_admin on public.document_numbers for select using (public.is_admin());

create or replace function public.next_document_number(p_kind text, p_day date default current_date) returns text
language plpgsql security definer set search_path = public as $$
declare v_no integer;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  insert into document_numbers (day, kind, last_no) values (p_day, p_kind, 1)
  on conflict (day, kind) do update set last_no = document_numbers.last_no + 1
  returning last_no into v_no;
  return to_char(p_day, 'DDMMYYYY') || '-' || p_kind || v_no;
end $$;
revoke execute on function public.next_document_number(text, date) from public, anon;
grant execute on function public.next_document_number(text, date) to authenticated;

-- Reward tiers (net EUR) by the net value of the first completed transaction. Shown in the referral terms.
create or replace function public.referral_reward_for(p_value numeric) returns numeric
language sql immutable set search_path = public as $$
  select case
    when p_value >= 250000 then 5000
    when p_value >= 100000 then 2000
    when p_value >= 50000 then 1000
    when p_value >= 25000 then 500
    when p_value >= 10000 then 200
    when p_value >= 1000 then 20
    else 0 end::numeric;
$$;

-- First completed transaction of a company (as buyer or seller): the earliest accepted order that was not withdrawn
create or replace function public.first_transaction(p_company uuid)
returns table (order_id uuid, order_number text, order_value numeric, accepted_at timestamptz)
language sql stable security definer set search_path = public as $$
  select o.id, o.number, round(o.quantity * o.unit_price, 2), o.accepted_at
  from market_orders o
  where (o.buyer_company_id = p_company or o.seller_company_id = p_company)
    and o.accepted_at is not null and o.status in ('accepted', 'paid', 'shipped', 'completed')
  order by o.accepted_at, o.number
  limit 1;
$$;
revoke execute on function public.first_transaction(uuid) from public, anon, authenticated;

-- Name of the company behind a referral code, for "You were invited by ..." on the sign-up page (also without login).
-- Only codes of approved companies are valid.
create or replace function public.get_referrer_name(p_code text) returns text
language sql stable security definer set search_path = public as $$
  select name from companies
  where referral_code = upper(trim(p_code)) and status = 'approved'
  limit 1;
$$;
revoke execute on function public.get_referrer_name(text) from public;
grant execute on function public.get_referrer_name(text) to anon, authenticated;

-- Links the caller's company to a referrer, once, while the application is still under review.
-- p_code null: use the code saved with a registration that waited for the email confirmation.
-- Returns the referrer's name, or null if nothing was linked (no or invalid code, own code, already linked, approved).
create or replace function public.claim_my_referral(p_code text default null) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_company uuid;
  v_code text := upper(trim(coalesce(p_code, '')));
  v_referrer companies%rowtype;
begin
  if v_uid is null then raise exception 'not signed in'; end if;
  select company_id into v_company from profiles where id = v_uid;
  if v_company is null then return null; end if;
  if v_code = '' then
    -- saved next to the application at sign-up; claim_pending_application removes only the application itself
    select upper(trim(coalesce(raw_user_meta_data ->> 'referral_code', ''))) into v_code
    from auth.users where id = v_uid;
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'referral_code' where id = v_uid;
  end if;
  if v_code = '' then return null; end if;
  if exists (select 1 from companies where id = v_company
             and (referred_by is not null or status <> 'applied'
                  or buy_status = 'approved' or sell_status = 'approved')) then
    return null;
  end if;
  select * into v_referrer from companies where referral_code = v_code and status = 'approved';
  if v_referrer.id is null or v_referrer.id = v_company then return null; end if;
  update companies set referred_by = v_referrer.id, referred_at = now() where id = v_company;
  return v_referrer.name;
end $$;
revoke execute on function public.claim_my_referral(text) from public, anon;
grant execute on function public.claim_my_referral(text) to authenticated;

-- "Refer a partner" page: own code (created on first use), companies referred and their status.
-- The referrer sees the reward amount only once it is ready for payout (commission received), never the order value.
create or replace function public.get_my_referrals() returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_company companies%rowtype;
  v_code text;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  select c.* into v_company from companies c join profiles p on p.company_id = c.id where p.id = auth.uid();
  if v_company.id is null or v_company.status <> 'approved' then return null; end if;
  v_code := v_company.referral_code;
  if v_code is null then
    loop
      v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
                 from generate_series(1, 8));
      exit when not exists (select 1 from companies where referral_code = v_code);
    end loop;
    update companies set referral_code = v_code where id = v_company.id;
  end if;
  return jsonb_build_object(
    'code', v_code,
    'payout_details', case when v_company.payout_iban is null then null else jsonb_build_object(
      'account_holder', v_company.payout_account_holder,
      'iban_last4', right(v_company.payout_iban, 4),
      'bic', v_company.payout_bic) end,
    'referrals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'company', r.name,
        'registered_at', r.referred_at,
        'approved', r.status = 'approved',
        'first_transaction', exists (select 1 from first_transaction(r.id)),
        'reward_eur', w.reward_eur,
        'credit_note_number', w.credit_note_number,
        'paid_out_at', w.paid_out_at
      ) order by r.referred_at desc)
      from companies r
      left join referral_rewards w on w.referred_company_id = r.id
      where r.referred_by = v_company.id), '[]'::jsonb));
end $$;
revoke execute on function public.get_my_referrals() from public, anon;
grant execute on function public.get_my_referrals() to authenticated;

-- Bank details for the payout of referral rewards (own company only)
create or replace function public.save_payout_details(p_holder text, p_iban text, p_bic text) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_iban text := upper(regexp_replace(coalesce(p_iban, ''), '\s', '', 'g'));
  v_bic text := upper(regexp_replace(coalesce(p_bic, ''), '\s', '', 'g'));
  v_company uuid := public.my_company_id();
begin
  if auth.uid() is null or v_company is null then raise exception 'not signed in'; end if;
  if not public.my_company_active() then raise exception 'company not approved'; end if;
  if length(trim(coalesce(p_holder, ''))) = 0 then raise exception 'account holder is required'; end if;
  if v_iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{10,30}$' then raise exception 'invalid IBAN'; end if;
  if v_bic <> '' and v_bic !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$' then raise exception 'invalid BIC'; end if;
  update companies set payout_account_holder = left(trim(p_holder), 140), payout_iban = v_iban,
    payout_bic = nullif(v_bic, ''), payout_details_at = now()
  where id = v_company;
end $$;
revoke execute on function public.save_payout_details(text, text, text) from public, anon;
grant execute on function public.save_payout_details(text, text, text) to authenticated;

-- Credit note of the own company (for the PDF download on "Refer a partner")
create or replace function public.get_my_credit_note(p_number text) returns jsonb
language sql stable security definer set search_path = public as $$
  -- without the order value: the referrer must not learn the value of the referred company's transaction
  select to_jsonb(w) - 'referred_company_id' - 'referrer_company_id' - 'order_id' - 'order_value'
    || jsonb_build_object('referred_company', r.name)
  from referral_rewards w join companies r on r.id = w.referred_company_id
  where w.credit_note_number = p_number and w.referrer_company_id = public.my_company_id();
$$;
revoke execute on function public.get_my_credit_note(text) from public, anon;
grant execute on function public.get_my_credit_note(text) to authenticated;

-- Admin overview: every referred company, its referrer, first transaction and reward
create or replace function public.admin_list_referrals() returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'referred_id', r.id, 'referred', r.name, 'referred_country', r.country, 'referred_status', r.status,
      'referred_at', r.referred_at,
      'referrer_id', f.id, 'referrer', f.name, 'referrer_country', f.country, 'referrer_vat_id', f.vat_id,
      'referrer_is_seller', f.wants_sell and f.sell_status = 'approved',
      'payout_details', f.payout_iban is not null,
      'first_order', (select jsonb_build_object('id', t.order_id, 'number', t.order_number, 'value', t.order_value,
                        'accepted_at', t.accepted_at, 'reward', referral_reward_for(t.order_value))
                      from first_transaction(r.id) t),
      'reward', to_jsonb(w) - 'supplier'
    ) order by r.referred_at desc)
    from companies r
    join companies f on f.id = r.referred_by
    left join referral_rewards w on w.referred_company_id = r.id), '[]'::jsonb);
end $$;
revoke execute on function public.admin_list_referrals() from public, anon;
grant execute on function public.admin_list_referrals() to authenticated;

-- Admin: the commission for the first transaction was received -> the reward is ready for payout
create or replace function public.admin_referral_commission_received(p_referred uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_referrer uuid;
  v_first record;
  v_reward numeric;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  select referred_by into v_referrer from companies where id = p_referred;
  if v_referrer is null then raise exception 'company was not referred'; end if;
  if exists (select 1 from referral_rewards where referred_company_id = p_referred) then
    raise exception 'reward already recorded';
  end if;
  select * into v_first from first_transaction(p_referred);
  if v_first.order_id is null then raise exception 'no completed transaction yet'; end if;
  v_reward := referral_reward_for(v_first.order_value);
  if v_reward <= 0 then raise exception 'order value below the first reward tier'; end if;
  insert into referral_rewards (referred_company_id, referrer_company_id, order_id, order_number, order_value, reward_eur)
  values (p_referred, v_referrer, v_first.order_id, v_first.order_number, v_first.order_value, v_reward);
  return jsonb_build_object('referrer_id', v_referrer, 'reward_eur', v_reward);
end $$;
revoke execute on function public.admin_referral_commission_received(uuid) from public, anon;
grant execute on function public.admin_referral_commission_received(uuid) to authenticated;

-- Admin: issue the credit note (Gutschrift). VAT: referrer in Germany -> 19 % on top; otherwise reverse charge
-- (Bionostix owes the VAT, § 13b UStG). To be confirmed by the tax adviser before the first payout.
create or replace function public.admin_create_referral_credit_note(p_referred uuid, p_method text) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_w referral_rewards%rowtype;
  v_f companies%rowtype;
  v_number text;
  v_de boolean;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if p_method not in ('transfer', 'offset') then raise exception 'unknown payout method'; end if;
  select * into v_w from referral_rewards where referred_company_id = p_referred for update;
  if v_w.referred_company_id is null then raise exception 'reward not ready yet'; end if;
  if v_w.credit_note_number is not null then raise exception 'credit note already issued'; end if;
  select * into v_f from companies where id = v_w.referrer_company_id;
  if p_method = 'transfer' and v_f.payout_iban is null then raise exception 'bank details of the referrer are missing'; end if;
  if p_method = 'offset' and not (v_f.wants_sell and v_f.sell_status = 'approved') then
    raise exception 'offset only for sellers';
  end if;
  v_de := v_f.country = 'Germany';
  v_number := public.next_document_number('G');
  update referral_rewards set
    credit_note_number = v_number, credit_note_date = current_date,
    vat_mode = case when v_de then 'de_vat' else 'reverse_charge' end,
    vat_eur = case when v_de then round(v_w.reward_eur * 0.19, 2) else 0 end,
    total_eur = case when v_de then round(v_w.reward_eur * 1.19, 2) else v_w.reward_eur end,
    payout_method = p_method,
    supplier = jsonb_build_object('name', v_f.name, 'address', v_f.address, 'country', v_f.country,
      'vat_id', v_f.vat_id, 'account_holder', v_f.payout_account_holder, 'iban', v_f.payout_iban, 'bic', v_f.payout_bic)
  where referred_company_id = p_referred;
  return v_number;
end $$;
revoke execute on function public.admin_create_referral_credit_note(uuid, text) from public, anon;
grant execute on function public.admin_create_referral_credit_note(uuid, text) to authenticated;

-- Admin: mark the reward as paid out (bank transfer done or offset in a commission invoice)
create or replace function public.admin_referral_paid_out(p_referred uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  update referral_rewards set paid_out_at = now()
  where referred_company_id = p_referred and credit_note_number is not null and paid_out_at is null;
  if not found then raise exception 'issue the credit note first'; end if;
end $$;
revoke execute on function public.admin_referral_paid_out(uuid) from public, anon;
grant execute on function public.admin_referral_paid_out(uuid) to authenticated;

-- Admin: correct the referrer of a company (e.g. the code was forgotten at registration), before a reward exists
create or replace function public.admin_set_referrer(p_company uuid, p_code text) returns text
language plpgsql security definer set search_path = public as $$
declare v_referrer companies%rowtype;
begin
  if not public.is_admin() then raise exception 'admins only'; end if;
  if exists (select 1 from referral_rewards where referred_company_id = p_company) then
    raise exception 'reward already recorded';
  end if;
  if coalesce(trim(p_code), '') = '' then
    update companies set referred_by = null, referred_at = null where id = p_company;
    return null;
  end if;
  select * into v_referrer from companies where referral_code = upper(trim(p_code));
  if v_referrer.id is null then raise exception 'unknown referral code'; end if;
  if v_referrer.id = p_company then raise exception 'a company cannot refer itself'; end if;
  update companies set referred_by = v_referrer.id, referred_at = coalesce(referred_at, now()) where id = p_company;
  return v_referrer.name;
end $$;
revoke execute on function public.admin_set_referrer(uuid, text) from public, anon;
grant execute on function public.admin_set_referrer(uuid, text) to authenticated;
