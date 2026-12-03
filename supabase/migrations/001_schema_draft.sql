-- PROPOSED Supabase schema. Not applied or connected to the local demo.
-- All currency fields use integer paise, not floating point.
create extension if not exists pgcrypto;
create table public.profiles (id uuid primary key references auth.users(id) on delete cascade, name text, created_at timestamptz not null default now());
create table public.addresses (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id) on delete cascade, address text not null, label text);
create table public.categories (id uuid primary key default gen_random_uuid(), name text unique not null);
create table public.supermarket_sections (id uuid primary key default gen_random_uuid(), name text not null, color text, x real not null, z real not null);
create table public.supermarket_aisles (id uuid primary key default gen_random_uuid(), section_id uuid not null references public.supermarket_sections, number integer unique not null, label text);
create table public.supermarket_shelves (id uuid primary key default gen_random_uuid(), aisle_id uuid not null references public.supermarket_aisles, number integer not null, x real not null, y real not null, z real not null, unique(aisle_id,number));
create table public.products (id uuid primary key default gen_random_uuid(), sku text unique not null, category_id uuid references public.categories, name text not null, brand text, unit text not null, description text, mrp integer not null check(mrp>=0), price integer not null check(price>=0 and price<=mrp), image_url text, active boolean not null default true);
create table public.product_variants (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products, sku text unique not null, unit text not null, price integer not null check(price>=0));
create table public.product_models (id uuid primary key default gen_random_uuid(), product_id uuid not null references public.products, model_url text not null, texture_url text);
create table public.shelf_products (shelf_id uuid references public.supermarket_shelves, product_id uuid references public.products, x real not null default 0, y real not null default 0, z real not null default 0, primary key(shelf_id,product_id));
create table public.inventory (product_id uuid primary key references public.products, stock integer not null check(stock>=0), updated_at timestamptz default now());
create table public.carts (id uuid primary key default gen_random_uuid(), user_id uuid unique not null references auth.users(id) on delete cascade);
create table public.cart_items (cart_id uuid references public.carts on delete cascade, product_id uuid references public.products, quantity integer not null check(quantity>0), primary key(cart_id,product_id));
create table public.delivery_slots (id uuid primary key default gen_random_uuid(), starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at), capacity integer not null check(capacity>=0));
create table public.orders (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id), checkout_key text not null, status text not null default 'placed' check(status in ('placed','confirmed','preparing','ready','out_for_delivery','delivered','cancelled')), fulfillment text not null check(fulfillment in ('delivery','pickup')), address_snapshot text, slot_id uuid references public.delivery_slots, subtotal integer not null check(subtotal>=0), delivery_fee integer not null check(delivery_fee>=0), total integer not null check(total=subtotal+delivery_fee), created_at timestamptz not null default now(), unique(user_id,checkout_key));
create table public.order_items (id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders, product_id uuid not null references public.products, name text not null, price integer not null check(price>=0), quantity integer not null check(quantity>0));
create table public.payments (id uuid primary key default gen_random_uuid(), order_id uuid not null references public.orders, provider text not null, provider_order_id text unique, provider_payment_id text unique, amount integer not null check(amount>=0), status text not null default 'pending');
create table public.coupons (id uuid primary key default gen_random_uuid(), code text unique not null, discount_percent integer not null check(discount_percent between 1 and 100), active boolean default false);
create table public.product_reviews (id uuid primary key default gen_random_uuid(), product_id uuid references public.products, user_id uuid references auth.users(id), rating integer check(rating between 1 and 5), comment text, unique(product_id,user_id));
create table public.wishlists (id uuid primary key default gen_random_uuid(), user_id uuid unique not null references auth.users(id) on delete cascade);
create table public.wishlist_items (wishlist_id uuid references public.wishlists on delete cascade, product_id uuid references public.products, primary key(wishlist_id,product_id));
create table public.promotions (id uuid primary key default gen_random_uuid(), title text not null, image_url text, active boolean default false);
create table public.store_settings (key text primary key, value jsonb not null);
create index products_category_idx on public.products(category_id);
create index orders_user_idx on public.orders(user_id,created_at desc);
create index order_items_order_idx on public.order_items(order_id);
-- Default deny for every table; explicitly allow only reads/owner operations below.
do $$ declare t text; begin foreach t in array array['profiles','addresses','categories','supermarket_sections','supermarket_aisles','supermarket_shelves','products','product_variants','product_models','shelf_products','inventory','carts','cart_items','delivery_slots','orders','order_items','payments','coupons','product_reviews','wishlists','wishlist_items','promotions','store_settings'] loop execute format('alter table public.%I enable row level security',t); end loop; end $$;
create policy products_read on public.products for select using(active);
create policy categories_read on public.categories for select using(true);
create policy sections_read on public.supermarket_sections for select using(true);
create policy aisles_read on public.supermarket_aisles for select using(true);
create policy shelves_read on public.supermarket_shelves for select using(true);
create policy shelf_products_read on public.shelf_products for select using(exists(select 1 from public.products p where p.id=product_id and p.active));
create policy models_read on public.product_models for select using(exists(select 1 from public.products p where p.id=product_id and p.active));
create policy stock_read on public.inventory for select using(exists(select 1 from public.products p where p.id=product_id and p.active));
create policy profile_own_read on public.profiles for select to authenticated using(id=auth.uid());
create policy address_own on public.addresses for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy carts_own on public.carts for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy cart_items_own on public.cart_items for all to authenticated using(exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid())) with check(exists(select 1 from public.carts c where c.id=cart_id and c.user_id=auth.uid()));
create policy order_own_read on public.orders for select to authenticated using(user_id=auth.uid());
create policy items_own_read on public.order_items for select to authenticated using(exists(select 1 from public.orders o where o.id=order_id and o.user_id=auth.uid()));
create policy wishlist_own on public.wishlists for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy wishlist_item_own on public.wishlist_items for all to authenticated using(exists(select 1 from public.wishlists w where w.id=wishlist_id and w.user_id=auth.uid())) with check(exists(select 1 from public.wishlists w where w.id=wishlist_id and w.user_id=auth.uid()));
create policy promotions_read on public.promotions for select using(active);
-- Order writes, admin authorization, reservation/locking, payment verification,
-- profile provisioning, slot capacity, storage policies and service integration
-- must be implemented and tested before this draft is used in production.
