-- Setores de preparo / impressão por loja (ex.: Cozinha, Bar, Estação de Açaí)

create table if not exists print_sectors (
  id           uuid primary key default gen_random_uuid(),
  store_id     uuid not null references stores(id) on delete cascade,
  name         text not null,
  sort_order   int not null default 0,
  print_prices boolean not null default false,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (store_id, name)
);

create index if not exists print_sectors_store_id_idx on print_sectors (store_id);

alter table print_sectors enable row level security;

drop policy if exists "admin total" on print_sectors;
create policy "admin total" on print_sectors for all
  using (is_store_admin(store_id))
  with check (is_store_admin(store_id));

alter table items add column if not exists sector_id uuid references print_sectors(id) on delete set null;
alter table packages add column if not exists sector_id uuid references print_sectors(id) on delete set null;
alter table booking_items add column if not exists sector_name text not null default '';

create or replace function trg_booking_items_sector_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  v_name text;
begin
  if coalesce(new.sector_name, '') <> '' then
    return new;
  end if;

  if new.item_id is not null then
    select ps.name into v_name
    from items i
    join print_sectors ps on ps.id = i.sector_id
    where i.id = new.item_id and ps.active;
  elsif new.package_id is not null then
    select ps.name into v_name
    from packages p
    join print_sectors ps on ps.id = p.sector_id
    where p.id = new.package_id and ps.active;
  end if;

  if v_name is not null then
    new.sector_name := v_name;
  end if;
  return new;
end $$;

drop trigger if exists booking_items_sector_snapshot on booking_items;
create trigger booking_items_sector_snapshot
  before insert on booking_items
  for each row execute function trg_booking_items_sector_snapshot();
