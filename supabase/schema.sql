-- Supabase SQL Setup for Dainik Shodhkarya E-Paper
-- Optimized per Supabase Postgres Best Practices

-- 1. Create editions table
create table if not exists public.editions (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(trim(title)) > 0),
  publish_date date not null unique,
  file_url text not null check (file_url ~ '^https://'),
  summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Covering index for O(log N) / Index-Only Scans on:
--   1) /reader?date=YYYY-MM-DD (WHERE publish_date = $1)
--   2) /admin keyset pagination (ORDER BY publish_date DESC LIMIT 50 / WHERE publish_date < $1)
create index if not exists editions_publish_date_desc_idx
on public.editions (publish_date desc)
include (id, title, file_url, summary, created_at);

-- Keep updated_at automatically fresh on atomic upserts
create or replace function public.set_editions_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_editions_updated_at on public.editions;
create trigger trg_editions_updated_at
before update on public.editions
for each row
execute function public.set_editions_updated_at();

-- Explicit Data API privileges
grant usage on schema public to anon, authenticated;
grant select on public.editions to anon, authenticated;
grant insert, update, delete on public.editions to authenticated;

-- Enable RLS
alter table public.editions enable row level security;

-- Public read access for editions
create policy "Public read access for editions"
on public.editions for select
to anon, authenticated
using (true);

-- Authenticated non-anonymous admin write access (auth.jwt() wrapped in SELECT for InitPlan caching)
create policy "Admin insert access for editions"
on public.editions for insert
to authenticated
with check ((select (auth.jwt()->>'is_anonymous')::boolean) is not true);

create policy "Admin update access for editions"
on public.editions for update
to authenticated
using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true)
with check ((select (auth.jwt()->>'is_anonymous')::boolean) is not true);

create policy "Admin delete access for editions"
on public.editions for delete
to authenticated
using ((select (auth.jwt()->>'is_anonymous')::boolean) is not true);

-- 2. Create public 'epapers' storage bucket (PDF only, 50 MB max)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('epapers', 'epapers', true, 52428800, array['application/pdf'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

-- Storage RLS: restrict SELECT/INSERT/UPDATE/DELETE on storage.objects to authenticated non-anonymous admins
-- (Public PDF reads work directly via the public bucket URL without allowing anonymous bucket listing)
create policy "Admin select access for epapers"
on storage.objects for select
to authenticated
using (
  bucket_id = 'epapers'
  and (select (auth.jwt()->>'is_anonymous')::boolean) is not true
);

create policy "Admin upload access for epapers"
on storage.objects for insert
to authenticated
with check (
  bucket_id = 'epapers'
  and name like 'editions/%.pdf'
  and (select (auth.jwt()->>'is_anonymous')::boolean) is not true
);

create policy "Admin update access for epapers"
on storage.objects for update
to authenticated
using (
  bucket_id = 'epapers'
  and name like 'editions/%.pdf'
  and (select (auth.jwt()->>'is_anonymous')::boolean) is not true
)
with check (
  bucket_id = 'epapers'
  and name like 'editions/%.pdf'
  and (select (auth.jwt()->>'is_anonymous')::boolean) is not true
);

create policy "Admin delete access for epapers"
on storage.objects for delete
to authenticated
using (
  bucket_id = 'epapers'
  and (select (auth.jwt()->>'is_anonymous')::boolean) is not true
);
