-- Avisos (Web Push) de pré-reserva nova para o celular da proprietária.
create extension if not exists pg_net with schema extensions;

create table push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  endpoint   text not null unique,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
alter table push_subscriptions enable row level security;
create policy "admin total" on push_subscriptions for all using (is_admin()) with check (is_admin());
grant select, insert, update, delete on push_subscriptions to authenticated;

-- Segredo e endereço da função: ficam numa tabela sem nenhuma permissão pela API.
create table push_config (key text primary key, value text not null);
alter table push_config enable row level security;
revoke all on push_config from anon, authenticated;

create function notify_new_booking() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; v_name text;
begin
  select value into v_url from push_config where key = 'function_url';
  select value into v_secret from push_config where key = 'push_secret';
  if v_url is null or v_secret is null then return new; end if;
  select name into v_name from customers where id = new.customer_id;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('booking_id', new.id, 'name', coalesce(v_name, ''), 'date', new.event_date)
  );
  return new;
exception when others then
  return new; -- um aviso que falha nunca pode impedir o pedido
end $$;

create trigger bookings_notify after insert on bookings
for each row execute function notify_new_booking();

revoke execute on function notify_new_booking() from public, anon, authenticated;
