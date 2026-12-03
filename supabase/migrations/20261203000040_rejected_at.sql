-- Rejected applicants are deleted 6 months after the rejection (privacy policy, section 13; decision 03.12.2026).
-- rejected_at records when a company was rejected; the portal (admin page, server side with the service role key)
-- deletes companies rejected more than 6 months ago that have no orders or requests: their files, user accounts and data.
alter table public.companies add column rejected_at timestamptz;
update public.companies set rejected_at = now() where status = 'rejected';

create or replace function public.set_rejected_at() returns trigger
language plpgsql set search_path = public as $$
begin
  if new.status = 'rejected' and (tg_op = 'INSERT' or old.status is distinct from 'rejected') then
    new.rejected_at := now();
  elsif new.status <> 'rejected' then
    new.rejected_at := null;
  end if;
  return new;
end $$;
revoke execute on function public.set_rejected_at() from public, anon, authenticated;

create trigger companies_rejected_at before insert or update of status on public.companies
  for each row execute function public.set_rejected_at();
