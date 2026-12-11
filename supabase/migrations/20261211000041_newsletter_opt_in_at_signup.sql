-- Newsletter double opt-in at sign-up (decision 11.12.2026): the confirmation email goes out together with the
-- "confirm your email address" email, before the account is confirmed. Confirming and unsubscribing work with the
-- secret token from the email, without signing in.

-- When the early confirmation email was sent (by the server with the service role key)
alter table public.consents add column if not exists confirmation_sent_at timestamptz;

-- The application is claimed after the email confirmation and inserts a newsletter consent again: if one from the
-- sign-up exists, attach it to the company instead of creating a second one.
create or replace function public.merge_newsletter_consent() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'newsletter' then
    update consents set company_id = coalesce(new.company_id, company_id)
    where user_id = new.user_id and kind = 'newsletter' and company_id is null and withdrawn_at is null;
    if found then return null; end if;
  end if;
  return new;
end $$;
revoke execute on function public.merge_newsletter_consent() from public, anon, authenticated;
drop trigger if exists consents_merge_newsletter on public.consents;
create trigger consents_merge_newsletter before insert on public.consents
  for each row execute function public.merge_newsletter_consent();

-- Fallback after the claim (early email not sent, e.g. without the service role key): only tokens not mailed yet
create or replace function public.get_newsletter_token() returns uuid
language sql stable security definer set search_path = public as $$
  select confirm_token from consents
  where user_id = auth.uid() and kind = 'newsletter' and confirmed_at is null and withdrawn_at is null
    and confirmation_sent_at is null
  order by accepted_at desc limit 1;
$$;

-- Link in the confirmation email. The token is a random UUID known only to the recipient.
create or replace function public.confirm_newsletter_token(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_found boolean;
begin
  if p_token is null then return false; end if;
  update consents set confirmed_at = now()
  where confirm_token = p_token and kind = 'newsletter' and confirmed_at is null and withdrawn_at is null;
  get diagnostics v_found = row_count;
  return v_found or exists (select 1 from consents where confirm_token = p_token and kind = 'newsletter'
    and confirmed_at is not null and withdrawn_at is null);
end $$;

-- Unsubscribe link (in the confirmation email and every newsletter)
create or replace function public.unsubscribe_newsletter(p_token uuid) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_found boolean;
begin
  if p_token is null then return false; end if;
  update consents set withdrawn_at = now()
  where confirm_token = p_token and kind = 'newsletter' and withdrawn_at is null;
  get diagnostics v_found = row_count;
  return v_found or exists (select 1 from consents where confirm_token = p_token and kind = 'newsletter'
    and withdrawn_at is not null);
end $$;

revoke execute on function public.confirm_newsletter_token(uuid), public.unsubscribe_newsletter(uuid) from public;
grant execute on function public.confirm_newsletter_token(uuid), public.unsubscribe_newsletter(uuid) to anon, authenticated;
