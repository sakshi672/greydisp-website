-- GREYDISP database schema (PostgreSQL 15+; runs on Supabase Postgres and on PGlite for local dev).
-- Idempotent: safe to run repeatedly. Money is stored as integer paise. Rates as basis points (1800 = 18.00%).

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  name text not null default '',
  phone text,
  role text not null default 'customer' check (role in ('customer', 'admin')),
  created_at timestamptz not null default now()
);

create table if not exists addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  full_name text not null,
  phone text not null,
  house text not null,
  street text not null,
  locality text not null default '',
  city text not null,
  state text not null,
  pin text not null,
  country text not null default 'India',
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists media (
  id uuid primary key default gen_random_uuid(),
  filename text not null,
  content_type text not null,
  data bytea not null,
  created_at timestamptz not null default now()
);

create table if not exists products (
  id text primary key,
  name text not null,
  short_description text not null default '',
  description text not null default '',
  price_paise integer not null check (price_paise >= 0),
  currency text not null default 'INR',
  hsn_code text,
  stock integer not null default 0 check (stock >= 0),
  low_stock_threshold integer check (low_stock_threshold is null or low_stock_threshold >= 0),
  is_active boolean not null default true,
  manual_out_of_stock boolean not null default false,
  specs jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists product_images (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products(id) on delete cascade,
  media_id uuid not null references media(id) on delete cascade,
  alt text not null default '',
  sort integer not null default 0
);

create table if not exists settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists shipping_rules (
  id uuid primary key default gen_random_uuid(),
  match_type text not null check (match_type in ('state', 'pin_prefix')),
  match_value text not null,
  amount_paise integer not null check (amount_paise >= 0),
  created_at timestamptz not null default now()
);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  access_token text not null,
  user_id uuid references users(id) on delete set null,
  full_name text not null,
  email text not null,
  phone text not null,
  ship_house text not null,
  ship_street text not null,
  ship_locality text not null default '',
  ship_city text not null,
  ship_state text not null,
  ship_pin text not null,
  ship_country text not null,
  subtotal_paise integer not null,
  shipping_paise integer not null,
  gst_rate_bps integer not null,
  gst_on_shipping boolean not null default false,
  gst_paise integer not null,
  cgst_paise integer not null default 0,
  sgst_paise integer not null default 0,
  igst_paise integer not null default 0,
  total_paise integer not null,
  currency text not null default 'INR',
  status text not null default 'pending_payment' check (status in (
    'pending_payment', 'abandoned', 'payment_failed', 'payment_confirmed', 'processing',
    'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'refunded')),
  payment_status text not null default 'unpaid' check (payment_status in (
    'unpaid', 'pending', 'paid', 'failed', 'refund_pending', 'refunded')),
  payment_provider text not null,
  provider_order_id text,
  needs_attention text,
  invoice_number text unique,
  carrier text,
  tracking_number text,
  tracking_url text,
  admin_note text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists orders_user_idx on orders(user_id);
create index if not exists orders_created_idx on orders(created_at desc);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id text not null references products(id),
  name text not null,
  unit_price_paise integer not null,
  quantity integer not null check (quantity > 0),
  line_total_paise integer not null
);

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id text not null references products(id),
  quantity integer not null check (quantity > 0),
  state text not null default 'active' check (state in ('active', 'converted', 'released')),
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
create index if not exists reservations_active_idx on reservations(product_id) where state = 'active';

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null,
  provider_payment_id text not null,
  status text not null,
  amount_paise integer not null,
  raw jsonb,
  created_at timestamptz not null default now(),
  unique (provider, provider_payment_id)
);

create table if not exists refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  provider text not null,
  provider_refund_id text,
  amount_paise integer not null,
  status text not null,
  restocked boolean not null default false,
  raw jsonb,
  created_at timestamptz not null default now()
);

create table if not exists order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  status text not null,
  note text,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on order_events(order_id, created_at);

create table if not exists inventory_log (
  id uuid primary key default gen_random_uuid(),
  product_id text not null references products(id),
  delta integer not null,
  stock_after integer not null,
  reason text not null,
  actor_id uuid references users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists pages (
  slug text primary key,
  title text not null,
  body text not null,
  updated_at timestamptz not null default now()
);

create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

create table if not exists email_outbox (
  id uuid primary key default gen_random_uuid(),
  to_email text not null,
  subject text not null,
  body text not null,
  status text not null,
  error text,
  created_at timestamptz not null default now()
);

create sequence if not exists invoice_seq start 1;

-- Supabase exposes the public schema through its Data API (anon/authenticated keys).
-- The app connects directly as the database owner, which bypasses RLS, so enabling RLS with
-- no policies keeps every table closed to the Data API without affecting the site.
do $$
declare t text;
begin
  foreach t in array array['users','addresses','media','products','product_images','settings','shipping_rules',
    'orders','order_items','reservations','payments','refunds','order_events','inventory_log','pages',
    'contact_messages','email_outbox']
  loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;
