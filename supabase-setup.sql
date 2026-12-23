-- DINUSHA GEM & JEWELLERY — DATABASE SETUP / SAFE UPGRADE
-- Run this script in Supabase Dashboard → SQL Editor.
-- It creates the new tables and adds columns to the existing catalogue without deleting products.

create extension if not exists pgcrypto;

-- Products: preserve the original product table and its existing records.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_si text not null default '',
  category text not null,
  price numeric(12,2),
  description_en text not null default '',
  description_si text not null default '',
  image_url text not null default '',
  created_at timestamptz not null default now()
);

-- The original project restricted category to four hard-coded values. Remove that
-- check so categories can be created and managed from the owner dashboard.
do $$
declare item record;
begin
  for item in
    select conname
    from pg_constraint
    where conrelid = 'public.products'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%category%'
  loop
    execute format('alter table public.products drop constraint %I', item.conname);
  end loop;
end $$;

alter table public.products add column if not exists status text not null default 'available';
alter table public.products add column if not exists featured boolean not null default false;

-- Dynamic collection categories. The stable slug is stored on each product.
create table if not exists public.categories (
  slug text primary key,
  name text not null unique,
  description text not null default '',
  image_url text not null default '',
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (slug, name, description, sort_order) values
  ('gems', 'Natural Gems', 'Discover the character and colour of natural gemstones.', 1),
  ('gold', 'Gold Jewellery', 'Timeless gold jewellery and refined details.', 2),
  ('silver', 'Silver Jewellery', 'Elegant silver pieces for every moment.', 3),
  ('gem-jewellery', 'Gemstone Jewellery', 'Jewellery featuring beautiful gemstones.', 4)
on conflict (slug) do nothing;

-- Ensure every product points to a valid dynamic category. The default categories
-- above preserve the original category values. Deleting a category with products
-- is blocked until those products are moved to another category.
do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass and conname = 'products_category_fkey'
  ) then
    alter table public.products
      add constraint products_category_fkey
      foreign key (category) references public.categories(slug)
      on update cascade on delete restrict;
  end if;
end $$;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.products'::regclass and conname = 'products_status_check'
  ) then
    alter table public.products add constraint products_status_check
      check (status in ('available', 'sold_out', 'reserved', 'hidden'));
  end if;
end $$;

-- Store settings: add all owner-editable contact and homepage content fields.
create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  whatsapp_number text not null default '94779324482',
  updated_at timestamptz not null default now()
);

alter table public.store_settings add column if not exists business_name text not null default 'Dinusha Gem & Jewellery';
alter table public.store_settings add column if not exists phone_number text not null default '';
alter table public.store_settings add column if not exists email text not null default '';
alter table public.store_settings add column if not exists address text not null default '';
alter table public.store_settings add column if not exists opening_hours text not null default '';
alter table public.store_settings add column if not exists facebook_url text not null default '';
alter table public.store_settings add column if not exists instagram_url text not null default '';
alter table public.store_settings add column if not exists tiktok_url text not null default '';
alter table public.store_settings add column if not exists hero_title text not null default 'Beauty, formed by nature.';
alter table public.store_settings add column if not exists hero_description text not null default 'Discover the character, colour and quiet brilliance of carefully selected gems and jewellery.';
alter table public.store_settings add column if not exists about_title text not null default 'Chosen with care. Shared with meaning.';
alter table public.store_settings add column if not exists about_description text not null default 'At Dinusha Gem & Jewellery, we believe every gem has its own story. We are here to help you explore our collection and find a piece that feels truly yours.';

insert into public.store_settings (id, whatsapp_number)
values (1, '94779324482')
on conflict (id) do nothing;

-- Customer reviews: public visitors can submit pending reviews; only the owner
-- can approve, edit or delete them. Only approved reviews are public.
create table if not exists public.customer_reviews (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  rating integer not null check (rating between 1 and 5),
  review_text text not null,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Homepage image slots: hero, about, promotional panels and optional DG logo.
create table if not exists public.site_media (
  slot text primary key check (slot in ('hero', 'about', 'promo_1', 'promo_2', 'promo_3', 'logo')),
  image_url text not null,
  updated_at timestamptz not null default now()
);

-- Row-level security for all public tables.
alter table public.products enable row level security;
alter table public.categories enable row level security;
alter table public.store_settings enable row level security;
alter table public.customer_reviews enable row level security;
alter table public.site_media enable row level security;

-- Products: everyone can read, signed-in owner can manage.
drop policy if exists "Public can view products" on public.products;
drop policy if exists "Signed-in admin can insert products" on public.products;
drop policy if exists "Signed-in admin can update products" on public.products;
drop policy if exists "Signed-in admin can delete products" on public.products;
create policy "Public can view products" on public.products for select to anon, authenticated using (true);
create policy "Owner can insert products" on public.products for insert to authenticated with check (true);
create policy "Owner can update products" on public.products for update to authenticated using (true) with check (true);
create policy "Owner can delete products" on public.products for delete to authenticated using (true);

-- Categories: public read, owner management.
drop policy if exists "Public can view categories" on public.categories;
drop policy if exists "Owner can manage categories" on public.categories;
create policy "Public can view categories" on public.categories for select to anon, authenticated using (true);
create policy "Owner can manage categories" on public.categories for all to authenticated using (true) with check (true);

-- Store settings: public read, owner update.
drop policy if exists "Public can read store contact settings" on public.store_settings;
drop policy if exists "Signed-in admin can insert store settings" on public.store_settings;
drop policy if exists "Signed-in admin can update store settings" on public.store_settings;
drop policy if exists "Owner can read store settings" on public.store_settings;
drop policy if exists "Owner can manage store settings" on public.store_settings;
create policy "Public can read store contact settings" on public.store_settings for select to anon, authenticated using (true);
create policy "Owner can manage store settings" on public.store_settings for all to authenticated using (true) with check (true);

-- Reviews: anonymous submissions must be pending. Anonymous visitors can only
-- read approved reviews. Authenticated owner can moderate and manage all reviews.
drop policy if exists "Public can submit pending reviews" on public.customer_reviews;
drop policy if exists "Public can read approved reviews" on public.customer_reviews;
drop policy if exists "Owner can manage customer reviews" on public.customer_reviews;
create policy "Public can submit pending reviews" on public.customer_reviews for insert to anon with check (approved = false);
create policy "Public can read approved reviews" on public.customer_reviews for select to anon, authenticated using (approved = true);
create policy "Owner can manage customer reviews" on public.customer_reviews for all to authenticated using (true) with check (true);

-- Website media: public read, owner upload/remove.
drop policy if exists "Public can view site media" on public.site_media;
drop policy if exists "Owner can manage site media" on public.site_media;
create policy "Public can view site media" on public.site_media for select to anon, authenticated using (true);
create policy "Owner can manage site media" on public.site_media for all to authenticated using (true) with check (true);

-- Explicit table grants (RLS still decides which rows/actions are allowed).
grant select on public.products, public.categories, public.store_settings, public.site_media to anon, authenticated;
grant insert on public.customer_reviews to anon, authenticated;
grant select, insert, update, delete on public.products, public.categories, public.store_settings, public.site_media, public.customer_reviews to authenticated;
grant usage on schema public to anon, authenticated;

-- Shared public image bucket. Only authenticated users can upload or delete files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public = true, file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg','image/png','image/webp'];

drop policy if exists "Public can view product images" on storage.objects;
drop policy if exists "Signed-in admin can upload product images" on storage.objects;
drop policy if exists "Signed-in admin can update product images" on storage.objects;
drop policy if exists "Signed-in admin can delete product images" on storage.objects;
drop policy if exists "Owner can upload store images" on storage.objects;
drop policy if exists "Owner can update store images" on storage.objects;
drop policy if exists "Owner can delete store images" on storage.objects;
create policy "Public can view product images" on storage.objects for select to anon, authenticated using (bucket_id = 'product-images');
create policy "Owner can upload store images" on storage.objects for insert to authenticated with check (bucket_id = 'product-images');
create policy "Owner can update store images" on storage.objects for update to authenticated using (bucket_id = 'product-images') with check (bucket_id = 'product-images');
create policy "Owner can delete store images" on storage.objects for delete to authenticated using (bucket_id = 'product-images');

-- IMPORTANT SECURITY SETUP (complete in Supabase Dashboard):
-- Authentication → Providers / Sign-in: Email enabled.
-- Authentication → Settings: disable public sign-ups.
-- Authentication → Users: manually create ONE owner account. Do not create staff/public accounts.
