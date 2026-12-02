-- Commission at registration (decision 02.12.2026): whoever ticks "I want to sell" accepts the seller terms together
-- with the standard commission rate, shown right at the checkbox. The rate itself is set by Bionostix in the admin area
-- (app_settings.standard_commission_pct) and is not part of the public terms.
-- Shown on the registration page before sign-up, so also callable without login. It returns only the standard rate,
-- never an individual rate of a seller.
create or replace function public.get_standard_commission() returns numeric
language sql stable security definer set search_path = public as $$
  select (value #>> '{}')::numeric from app_settings where key = 'standard_commission_pct';
$$;
revoke execute on function public.get_standard_commission() from public;
grant execute on function public.get_standard_commission() to anon, authenticated;

-- Proof of consent: the accepted commission rate is stored with the seller-terms acceptance
create or replace function public.consent_add_commission_rate() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'commission' then
    new.version := coalesce(new.version, '') || ' · commission ' ||
      coalesce((select (value #>> '{}') from app_settings where key = 'standard_commission_pct'), 'not set') || ' %';
  end if;
  return new;
end $$;
revoke execute on function public.consent_add_commission_rate() from public, anon, authenticated;
create trigger consent_add_commission_rate before insert on public.consents
  for each row execute function public.consent_add_commission_rate();
