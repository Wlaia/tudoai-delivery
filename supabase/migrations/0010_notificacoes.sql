-- Notificações programadas no celular da proprietária (usa o Web Push do 0007).
alter table bookings add column if not exists balance_paid boolean not null default false;
alter table bookings add column if not exists balance_paid_at timestamptz;

-- Cada aviso sai uma vez só por pedido.
create table if not exists notification_log (
  booking_id uuid not null references bookings(id) on delete cascade,
  kind text not null,
  sent_at timestamptz not null default now(),
  primary key (booking_id, kind)
);
alter table notification_log enable row level security; -- sem policy: só o banco usa

create or replace function notif_ligada(k text) returns boolean language sql stable set search_path = public as $$
  select coalesce((select value from settings where key = 'notif_' || k), 'on') <> 'off'
$$;
create or replace function notif_num(k text, padrao int) returns int language sql stable set search_path = public as $$
  select coalesce((select value::int from settings where key = 'notif_' || k and value ~ '^[0-9]{1,3}$'), padrao)
$$;

create or replace function notificacoes_do_dia(p_hoje date)
returns table (booking_id uuid, kind text, title text, body text, url text)
language sql stable set search_path = public as $$
  with b as (
    select bk.*, split_part(c.name, ' ', 1) as nome,
      (bk.created_at at time zone 'America/Sao_Paulo')::date as criado,
      (select (max(e.created_at) at time zone 'America/Sao_Paulo')::date from booking_events e
        where e.booking_id = bk.id and e.to_status = 'aguardando_sinal') as aceito,
      bk.total - case when bk.deposit_paid then bk.deposit_amount else 0 end as falta
    from bookings bk join customers c on c.id = bk.customer_id
  ), a as (
    select id, 'sem_resposta' as kind, 'Pedido sem resposta' as title,
      nome || ' ainda espera resposta (festa em ' || to_char(event_date, 'DD/MM') || ')' as body from b
      where status = 'pendente' and criado <= p_hoje - notif_num('sem_resposta_dias', 1) and event_date >= p_hoje
    union all
    select id, 'sinal', 'Cobrar o sinal', nome || ' ainda não pagou o sinal (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'aguardando_sinal' and not deposit_paid and aceito <= p_hoje - notif_num('sinal_dias', 2) and event_date >= p_hoje
    union all
    select id, 'saldo', 'Cobrar o saldo', 'Falta R$ ' || translate(to_char(falta, 'FM999,990.00'), ',.', '.,') || ' de ' || nome || ' (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'confirmado' and not balance_paid and falta > 0 and event_date - p_hoje between 0 and notif_num('saldo_dias', 1)
    union all
    select id, 'vespera', 'Festa amanhã', nome || ' às ' || to_char(event_time, 'HH24:MI') || ' · ' || address from b
      where status = 'confirmado' and event_date = p_hoje + 1
    union all
    select id, 'pos', 'Agradecer a festa', 'Agradeça ' || nome || ' e peça um depoimento' from b
      where status in ('confirmado', 'realizado')
        and event_date between p_hoje - notif_num('pos_dias', 1) - 3 and p_hoje - notif_num('pos_dias', 1)
  )
  select a.id, a.kind, a.title, a.body, '/admin/pedidos/' || a.id from a
  where notif_ligada(a.kind)
    and not exists (select 1 from notification_log l where l.booking_id = a.id and l.kind = a.kind)
$$;

-- Roda de hora em hora; só envia entre o horário escolhido e as 22h (Brasília).
create or replace function enviar_notificacoes() returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; r record; n int := 0;
  agora timestamp := now() at time zone 'America/Sao_Paulo';
begin
  if extract(hour from agora) < notif_num('hora', 9) or extract(hour from agora) >= 22 then return 0; end if;
  select value into v_url from push_config where key = 'function_url';
  select value into v_secret from push_config where key = 'push_secret';
  if v_url is null or v_secret is null then return 0; end if;
  for r in select * from notificacoes_do_dia(agora::date) loop
    perform net.http_post(
      url := v_url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
      body := jsonb_build_object('title', r.title, 'body', r.body, 'url', r.url));
    insert into notification_log (booking_id, kind) values (r.booking_id, r.kind);
    n := n + 1;
  end loop;
  return n;
end $$;

-- O aviso de pré-reserva nova também passa a respeitar o liga/desliga.
create or replace function notify_new_booking() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; v_name text;
begin
  if not notif_ligada('nova') then return new; end if;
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

revoke execute on function notif_ligada(text), notif_num(text, int), notificacoes_do_dia(date), enviar_notificacoes(), notify_new_booking()
  from public, anon, authenticated;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('bmq-avisos', '5 * * * *', 'select public.enviar_notificacoes()');
  end if;
end $$;
