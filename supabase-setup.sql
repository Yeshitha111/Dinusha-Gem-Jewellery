-- Run this in Supabase Dashboard → SQL Editor → New query.
-- Create the products table.
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name_en text not null,
  name_si text not null,
  category text not null check (category in ('gems','gold','silver','gem-jewellery')),
  price numeric(12,2),
  description_en text default '',
  description_si text default '',
  image_url text default '',
  created_at timestamptz not null default now()
);

alter table public.products enable row level security;

-- Anyone can view products on the public catalogue.
create policy "Public can view products"
on public.products for select
to anon, authenticated
using (true);

-- Signed-in dashboard users can manage products.
-- IMPORTANT: Disable public sign-ups in Supabase Auth; create only the owner's account manually.
create policy "Signed-in admin can insert products"
on public.products for insert to authenticated with check (true);
create policy "Signed-in admin can update products"
on public.products for update to authenticated using (true) with check (true);
create policy "Signed-in admin can delete products"
on public.products for delete to authenticated using (true);

-- Create a public image bucket. Dashboard login is required for uploads.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy "Public can view product images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'product-images');

create policy "Signed-in admin can upload product images"
on storage.objects for insert to authenticated
with check (bucket_id = 'product-images');

create policy "Signed-in admin can update product images"
on storage.objects for update to authenticated
using (bucket_id = 'product-images') with check (bucket_id = 'product-images');

create policy "Signed-in admin can delete product images"
on storage.objects for delete to authenticated
using (bucket_id = 'product-images');


-- Store contact settings: public can read the WhatsApp number; only signed-in admin can change it.
create table if not exists public.store_settings (
  id integer primary key check (id = 1),
  whatsapp_number text not null,
  updated_at timestamptz not null default now()
);
alter table public.store_settings enable row level security;

create policy "Public can read store contact settings"
on public.store_settings for select to anon, authenticated
using (true);

create policy "Signed-in admin can insert store settings"
on public.store_settings for insert to authenticated
with check (true);

create policy "Signed-in admin can update store settings"
on public.store_settings for update to authenticated
using (true) with check (true);

-- Initial business WhatsApp number (admin can change it later from the dashboard).
insert into public.store_settings (id, whatsapp_number)
values (1, '94779324482')
on conflict (id) do nothing;
