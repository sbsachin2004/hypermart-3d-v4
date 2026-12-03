-- HyperMart 3D v4.0 Production Supabase Schema Migration
-- Extends 001_schema_draft.sql with RBAC, Storage buckets, Preferences, Ads, Assets, and Atomic Checkout.
-- Currency fields use integer INR / paise consistently (product prices in integer INR matching catalog; Razorpay amounts in paise).

alter table public.profiles
  add column if not exists role text not null default 'customer' check (role in ('customer', 'admin')),
  add column if not exists preferences jsonb not null default '{}'::jsonb;

create table if not exists public.advertisements (
  id uuid primary key default gen_random_uuid(),
  slot text not null unique,
  title text not null,
  subtitle text,
  highlight text,
  image_url text,
  storage_path text,
  active boolean not null default true,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.product_assets (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  template_key text not null,
  model_url text not null,
  texture_url text,
  storage_path text,
  license text not null default 'CC0 1.0',
  unique(product_id)
);

alter table public.advertisements enable row level security;
alter table public.product_assets enable row level security;

create policy ads_public_read on public.advertisements for select using (active);
create policy product_assets_read on public.product_assets for select using (
  exists(select 1 from public.products p where p.id = product_id and p.active)
);

create policy profile_own_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid() and role = (select role from public.profiles where id = auth.uid()));

-- Admin helper function
create or replace function public.is_admin() returns boolean
language sql stable security definer as $$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$$;

create policy admin_products_all on public.products for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_inventory_all on public.inventory for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_orders_all on public.orders for all to authenticated using (public.is_admin()) with check (public.is_admin());
create policy admin_ads_all on public.advertisements for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- Supabase Storage buckets for 3D product assets and digital storefront advertisements
insert into storage.buckets (id, name, public)
values ('hypermart-assets', 'hypermart-assets', true)
on conflict (id) do nothing;

create policy storage_public_read on storage.objects for select
  using (bucket_id = 'hypermart-assets');
create policy storage_admin_write on storage.objects for all to authenticated
  using (bucket_id = 'hypermart-assets' and public.is_admin())
  with check (bucket_id = 'hypermart-assets' and public.is_admin());

-- Atomic checkout stock reservation & order creation RPC
create or replace function public.place_order_atomic(
  p_user_id uuid,
  p_checkout_key text,
  p_fulfillment text,
  p_address text,
  p_items jsonb,
  p_delivery_fee integer
) returns uuid
language plpgsql security definer as $$
declare
  v_existing uuid;
  v_order_id uuid;
  v_item jsonb;
  v_prod record;
  v_qty integer;
  v_subtotal integer := 0;
begin
  select id into v_existing from public.orders where user_id = p_user_id and checkout_key = p_checkout_key;
  if v_existing is not null then
    return v_existing;
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select p.id, p.name, p.price, i.stock into v_prod
    from public.products p
    join public.inventory i on i.product_id = p.id
    where p.sku = (v_item->>'sku') and p.active = true
    for update of i;

    if not found or v_prod.stock < v_qty then
      raise exception 'Insufficient stock for %', coalesce(v_item->>'sku', 'item');
    end if;

    update public.inventory set stock = stock - v_qty, updated_at = now() where product_id = v_prod.id;
    v_subtotal := v_subtotal + v_prod.price * v_qty;
  end loop;

  insert into public.orders(user_id, checkout_key, status, fulfillment, address_snapshot, subtotal, delivery_fee, total)
  values (p_user_id, p_checkout_key, 'placed', p_fulfillment, p_address, v_subtotal, p_delivery_fee, v_subtotal + p_delivery_fee)
  returning id into v_order_id;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := (v_item->>'quantity')::integer;
    select p.id, p.name, p.price into v_prod from public.products p where p.sku = (v_item->>'sku');
    insert into public.order_items(order_id, product_id, name, price, quantity)
    values (v_order_id, v_prod.id, v_prod.name, v_prod.price, v_qty);
  end loop;

  return v_order_id;
end;
$$;
