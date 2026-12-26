-- Dr. Hina Murtaza portfolio: Supabase SQL setup
-- Run this in Supabase Dashboard > SQL Editor.
-- Create the doctor login first in Authentication > Users, then copy that user's UUID.
-- Replace YOUR_AUTH_USER_UUID below before running the final INSERT.

create extension if not exists pgcrypto;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.content_items (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('update','case','blog','gallery')),
  title text not null,
  excerpt text default '',
  body text default '',
  image_url text,
  is_published boolean not null default false,
  author_id uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.patient_reviews (
  id uuid primary key default gen_random_uuid(),
  display_name text not null check (char_length(display_name) between 1 and 80),
  rating integer not null check (rating between 1 and 5),
  message text not null check (char_length(message) between 1 and 1000),
  is_approved boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
alter table public.content_items enable row level security;
alter table public.patient_reviews enable row level security;

-- Only the signed-in user whose UUID is explicitly in admin_users is an admin.
create or replace function public.is_portfolio_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_portfolio_admin() from public;
grant execute on function public.is_portfolio_admin() to authenticated;

drop policy if exists "Admin can read own admin record" on public.admin_users;
create policy "Admin can read own admin record" on public.admin_users
for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "Public can read published content" on public.content_items;
create policy "Public can read published content" on public.content_items
for select to anon, authenticated using (is_published = true or public.is_portfolio_admin());

drop policy if exists "Admin can insert content" on public.content_items;
create policy "Admin can insert content" on public.content_items
for insert to authenticated with check (public.is_portfolio_admin() and author_id = (select auth.uid()));

drop policy if exists "Admin can update content" on public.content_items;
create policy "Admin can update content" on public.content_items
for update to authenticated using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete content" on public.content_items;
create policy "Admin can delete content" on public.content_items
for delete to authenticated using (public.is_portfolio_admin());

drop policy if exists "Public can submit pending reviews" on public.patient_reviews;
create policy "Public can submit pending reviews" on public.patient_reviews
for insert to anon, authenticated with check (is_approved = false);

drop policy if exists "Public can read approved reviews" on public.patient_reviews;
create policy "Public can read approved reviews" on public.patient_reviews
for select to anon, authenticated using (is_approved = true or public.is_portfolio_admin());

drop policy if exists "Admin can update reviews" on public.patient_reviews;
create policy "Admin can update reviews" on public.patient_reviews
for update to authenticated using (public.is_portfolio_admin()) with check (public.is_portfolio_admin());

drop policy if exists "Admin can delete reviews" on public.patient_reviews;
create policy "Admin can delete reviews" on public.patient_reviews
for delete to authenticated using (public.is_portfolio_admin());

-- Create a public bucket for approved portfolio images.
-- Do NOT upload identifiable patient images, reports, scans or confidential records.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('portfolio-media', 'portfolio-media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "Anyone can view portfolio media" on storage.objects;
create policy "Anyone can view portfolio media" on storage.objects
for select to anon, authenticated using (bucket_id = 'portfolio-media');

drop policy if exists "Only portfolio admin can upload media" on storage.objects;
create policy "Only portfolio admin can upload media" on storage.objects
for insert to authenticated with check (bucket_id = 'portfolio-media' and public.is_portfolio_admin());

drop policy if exists "Only portfolio admin can update media" on storage.objects;
create policy "Only portfolio admin can update media" on storage.objects
for update to authenticated using (bucket_id = 'portfolio-media' and public.is_portfolio_admin())
with check (bucket_id = 'portfolio-media' and public.is_portfolio_admin());

drop policy if exists "Only portfolio admin can delete media" on storage.objects;
create policy "Only portfolio admin can delete media" on storage.objects
for delete to authenticated using (bucket_id = 'portfolio-media' and public.is_portfolio_admin());

-- After creating Dr Hina's Auth user, replace the placeholder UUID and run:
-- insert into public.admin_users (user_id) values ('YOUR_AUTH_USER_UUID');


-- AUTHORISE THE DOCTOR ADMIN ACCOUNT
-- Run this after creating the doctor in Supabase Authentication > Users.
-- This inserts the exact Auth UUID for the matching email; no UUID copy/paste is needed.
insert into public.admin_users (user_id)
select id
from auth.users
where lower(email) = lower('drhinajanjua@gmail.com')
on conflict (user_id) do nothing;

-- Verify the doctor is authorised. The result should show is_admin = true.
select
  u.email,
  u.id as auth_user_id,
  (a.user_id is not null) as is_admin
from auth.users u
left join public.admin_users a on a.user_id = u.id
where lower(u.email) = lower('drhinajanjua@gmail.com');
