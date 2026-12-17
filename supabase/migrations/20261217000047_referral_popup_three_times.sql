-- Referral pop-up up to three times (decision Jan 17.12.2026): at the 2nd, 3rd and 4th sign-in after the buyer access is
-- active. It stops earlier once the user opens "Refer a partner" from it.
alter table public.profiles add column referral_popup_count integer not null default 0;

create or replace function public.referral_popup_on_login() returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_p profiles%rowtype;
begin
  if v_uid is null then return false; end if;
  select * into v_p from profiles where id = v_uid;
  -- referral_popup_shown_at: finished (shown three times, or "Refer a partner" opened from the pop-up)
  if v_p.id is null or v_p.role <> 'customer' or v_p.referral_popup_shown_at is not null then return false; end if;
  if not exists (select 1 from companies c where c.id = v_p.company_id and c.status = 'approved'
                 and c.wants_buy and c.buy_status = 'approved') then
    return false;
  end if;
  if v_p.referral_popup_armed_at is null then
    update profiles set referral_popup_armed_at = now() where id = v_uid;
    return false;
  end if;
  update profiles set referral_popup_count = referral_popup_count + 1,
    referral_popup_shown_at = case when referral_popup_count + 1 >= 3 then now() end
  where id = v_uid;
  return true;
end $$;

-- The user opened "Refer a partner" from the pop-up: do not show it again
create or replace function public.referral_popup_done() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  update profiles set referral_popup_shown_at = coalesce(referral_popup_shown_at, now()) where id = auth.uid();
end $$;
revoke execute on function public.referral_popup_done() from public, anon;
grant execute on function public.referral_popup_done() to authenticated;
