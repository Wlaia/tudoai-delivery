-- Bem Me Quer Festas e Eventos — esquema base

create type booking_status as enum
  ('pendente','aguardando_sinal','confirmado','realizado','recusado','cancelado');

create table categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  sort_order int not null default 0,
  active boolean not null default true
);

create table items (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id),
  name text not null,
  short_description text not null default '',
  description text not null default '',
  includes text[] not null default '{}',
  price numeric(10,2) not null check (price >= 0),
  price_from boolean not null default false,        -- exibir "a partir de"
  stock int not null default 1 check (stock >= 0),  -- unidades alugáveis no mesmo dia
  photos text[] not null default '{}',              -- caminhos no Storage
  active boolean not null default true,
  sort_order int not null default 0,
  is_example boolean not null default false,
  created_at timestamptz not null default now()
);

create table packages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text not null default '',
  price numeric(10,2) not null check (price >= 0),
  photo text,
  featured boolean not null default false,
  active boolean not null default true,
  sort_order int not null default 0,
  is_example boolean not null default false
);

create table package_items (
  package_id uuid not null references packages(id) on delete cascade,
  item_id uuid not null references items(id),
  qty int not null default 1 check (qty > 0),
  primary key (package_id, item_id)
);

create table delivery_zones (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null,
  fee numeric(10,2) not null default 0 check (fee >= 0),
  active boolean not null default true
);

create table customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  created_at timestamptz not null default now()
);

create table bookings (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,
  customer_id uuid not null references customers(id),
  event_date date not null,
  event_time time not null,
  address text not null,
  zone_id uuid references delivery_zones(id),
  guests int check (guests > 0),
  notes text not null default '',
  internal_notes text not null default '',
  status booking_status not null default 'pendente',
  decline_reason text,
  items_total numeric(10,2) not null default 0,
  delivery_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  deposit_amount numeric(10,2) not null default 0,
  deposit_paid boolean not null default false,
  deposit_paid_at timestamptz,
  created_at timestamptz not null default now()
);
create index on bookings (event_date, status);

-- Cada linha é um item avulso OU um pacote (exatamente um dos dois).
create table booking_items (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  item_id uuid references items(id),
  package_id uuid references packages(id),
  name text not null,
  qty int not null check (qty > 0),
  unit_price numeric(10,2) not null,
  check ((item_id is null) <> (package_id is null))
);

-- item_id nulo = data inteira bloqueada
create table blocked_dates (
  id uuid primary key default gen_random_uuid(),
  day date not null,
  item_id uuid references items(id),
  reason text not null default ''
);

create table booking_events (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings(id) on delete cascade,
  from_status booking_status,
  to_status booking_status not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table message_templates (
  key text primary key,   -- confirmacao, pedido_sinal, lembrete, agradecimento
  title text not null,
  body text not null      -- variáveis: {nome} {data} {total} ...
);

create table settings (
  key text primary key,
  value text not null,
  is_public boolean not null default false
);

create table testimonials (
  id uuid primary key default gen_random_uuid(),
  author text not null,
  body text not null,
  photo text,
  approved boolean not null default false,
  created_at timestamptz not null default now()
);

-- Quem é a proprietária (usuário do Supabase Auth)
create table admins (user_id uuid primary key);
