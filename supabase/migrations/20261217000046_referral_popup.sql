-- Referral pop-up for approved buyers (decision Jan 17.12.2026): not at the first sign-in after the buyer access is
-- active, but at the second one, once per user. The first sign-in as approved buyer arms it, the second shows it.
alter table public.profiles
  add column referral_popup_armed_at timestamptz,
  add column referral_popup_shown_at timestamptz;

-- Called once after every sign-in on the login page. Returns true when the pop-up should be shown now.
create or replace function public.referral_popup_on_login() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_p profiles%rowtype;
begin
  if v_uid is null then return false; end if;
  select * into v_p from profiles where id = v_uid;
  if v_p.id is null or v_p.role <> 'customer' or v_p.referral_popup_shown_at is not null then return false; end if;
  if not exists (select 1 from companies c where c.id = v_p.company_id and c.status = 'approved'
                 and c.wants_buy and c.buy_status = 'approved') then
    return false;
  end if;
  if v_p.referral_popup_armed_at is null then
    update profiles set referral_popup_armed_at = now() where id = v_uid;
    return false;
  end if;
  update profiles set referral_popup_shown_at = now() where id = v_uid;
  return true;
end $$;
revoke execute on function public.referral_popup_on_login() from public, anon;
grant execute on function public.referral_popup_on_login() to authenticated;
