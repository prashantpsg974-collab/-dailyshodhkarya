-- Supabase SQL Setup for Dainik Shodhkarya E-Paper
-- Run this in your Supabase SQL Editor

-- 1. Create editions table
create table if not exists public.editions (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  publish_date date not null unique,
  file_url text not null,
  summary text,
  created_at timestamptz not null default now()
);

-- Enable RLS
alter table public.editions enable row level security;

-- Public read access for editions
create policy "Public read access for editions"
on public.editions for select
using (true);

-- Authenticated admin insert/update/delete access
create policy "Admin insert access for editions"
on public.editions for insert
with check (auth.role() = 'authenticated');

create policy "Admin update access for editions"
on public.editions for update
using (auth.role() = 'authenticated')
with check (auth.role() = 'authenticated');

create policy "Admin delete access for editions"
on public.editions for delete
using (auth.role() = 'authenticated');

-- 2. Create public 'epapers' storage bucket
insert into storage.buckets (id, name, public)
values ('epapers', 'epapers', true)
on conflict (id) do nothing;

-- Allow anyone to read/download PDFs from the 'epapers' bucket
create policy "Public read access for epapers"
on storage.objects for select
using (bucket_id = 'epapers');

-- Allow only logged-in admin to upload/update/delete PDFs
create policy "Admin upload access for epapers"
on storage.objects for insert
with check (bucket_id = 'epapers' and auth.role() = 'authenticated');

create policy "Admin update access for epapers"
on storage.objects for update
using (bucket_id = 'epapers' and auth.role() = 'authenticated')
with check (bucket_id = 'epapers' and auth.role() = 'authenticated');

create policy "Admin delete access for epapers"
on storage.objects for delete
using (bucket_id = 'epapers' and auth.role() = 'authenticated');
