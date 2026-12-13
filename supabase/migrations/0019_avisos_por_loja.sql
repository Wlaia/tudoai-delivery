-- Avisos no celular separados por loja (complementa a 0016).
-- Rode esta migration ANTES de publicar a função notify-booking e o site novos.

-- O mesmo aparelho pode receber avisos de mais de uma loja.
alter table push_subscriptions drop constraint if exists push_subscriptions_endpoint_key;
alter table push_subscriptions drop constraint if exists push_subscriptions_store_endpoint_key;
alter table push_subscriptions add constraint push_subscriptions_store_endpoint_key unique (store_id, endpoint);

drop function if exists notif_ligada(text);
drop function if exists notif_num(text, int);

create or replace function notif_ligada(p_store uuid, k text) returns boolean language sql stable set search_path = public as $$
  select coalesce((select value from settings where store_id = p_store and key = 'notif_' || k), 'on') <> 'off'
$$;
create or replace function notif_num(p_store uuid, k text, padrao int) returns int language sql stable set search_path = public as $$
  select coalesce((select value::int from settings where store_id = p_store and key = 'notif_' || k and value ~ '^[0-9]{1,3}$'), padrao)
$$;

-- Caminho do pedido no painel da loja certa
create or replace function url_pedido_admin(p_store uuid, p_booking uuid) returns text language sql stable set search_path = public as $$
  select case when slug = 'tudoai' then '' else '/l/' || slug end || '/admin/pedidos/' || p_booking
  from stores where id = p_store
$$;

drop function if exists notificacoes_do_dia(date);
create function notificacoes_do_dia(p_hoje date)
returns table (booking_id uuid, kind text, title text, body text, url text, store_id uuid)
language sql stable set search_path = public as $$
  with b as (
    select bk.*, split_part(c.name, ' ', 1) as nome,
      (bk.created_at at time zone 'America/Sao_Paulo')::date as criado,
      (select (max(e.created_at) at time zone 'America/Sao_Paulo')::date from booking_events e
        where e.booking_id = bk.id and e.to_status = 'aguardando_sinal') as aceito,
      bk.total - case when bk.deposit_paid then bk.deposit_amount else 0 end as falta
    from bookings bk
    join customers c on c.id = bk.customer_id
    join stores s on s.id = bk.store_id and s.active
  ), a as (
    select id, store_id, 'sem_resposta' as kind, 'Pedido sem resposta' as title,
      nome || ' ainda espera resposta (festa em ' || to_char(event_date, 'DD/MM') || ')' as body from b
      where status = 'pendente' and criado <= p_hoje - notif_num(store_id, 'sem_resposta_dias', 1) and event_date >= p_hoje
    union all
    select id, store_id, 'sinal', 'Cobrar o sinal', nome || ' ainda não pagou o sinal (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'aguardando_sinal' and not deposit_paid and deposit_amount < total and aceito <= p_hoje - notif_num(store_id, 'sinal_dias', 2) and event_date >= p_hoje
    union all
    select id, store_id, 'saldo', 'Cobrar o saldo', 'Falta R$ ' || translate(to_char(falta, 'FM999,990.00'), ',.', '.,') || ' de ' || nome || ' (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'confirmado' and not balance_paid and falta > 0 and event_date - p_hoje between 0 and notif_num(store_id, 'saldo_dias', 1)
    union all
    select id, store_id, 'saldo', 'Cobrar o valor total', nome || ' precisa pagar tudo (festa em ' || to_char(event_date, 'DD/MM') || ')' from b
      where status = 'aguardando_sinal' and not deposit_paid and total > 0 and deposit_amount >= total and event_date - p_hoje between 0 and 1
    union all
    select id, store_id, 'vespera', 'Festa amanhã', nome || ' às ' || to_char(event_time, 'HH24:MI') || ' · ' || address from b
      where status = 'confirmado' and event_date = p_hoje + 1
    union all
    select id, store_id, 'pos', 'Agradecer a festa', 'Agradeça ' || nome || ' e peça um depoimento' from b
      where status in ('confirmado', 'realizado')
        and event_date between p_hoje - notif_num(store_id, 'pos_dias', 1) - 3 and p_hoje - notif_num(store_id, 'pos_dias', 1)
  )
  select a.id, a.kind, a.title, a.body, url_pedido_admin(a.store_id, a.id), a.store_id from a
  where notif_ligada(a.store_id, a.kind)
    and not exists (select 1 from notification_log l where l.booking_id = a.id and l.kind = a.kind)
$$;

-- Roda de hora em hora; cada loja recebe a partir do horário que escolheu, até as 22h (Brasília).
-- p_agora só existe para os testes: o agendamento chama sem argumento.
drop function if exists enviar_notificacoes();
create or replace function enviar_notificacoes(p_agora timestamp default null) returns int
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; r record; n int := 0;
  agora timestamp := coalesce(p_agora, now() at time zone 'America/Sao_Paulo');
begin
  if extract(hour from agora) >= 22 then return 0; end if;
  select value into v_url from push_config where key = 'function_url';
  select value into v_secret from push_config where key = 'push_secret';
  if v_url is null or v_secret is null then return 0; end if;
  for r in select * from notificacoes_do_dia(agora::date) d
            where extract(hour from agora) >= notif_num(d.store_id, 'hora', 9) loop
    perform net.http_post(
      url := v_url,
      headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
      body := jsonb_build_object('store_id', r.store_id, 'title', r.title, 'body', r.body, 'url', r.url));
    insert into notification_log (booking_id, kind) values (r.booking_id, r.kind);
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function notify_new_booking() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text; v_name text;
begin
  if not notif_ligada(new.store_id, 'nova') then return new; end if;
  select value into v_url from push_config where key = 'function_url';
  select value into v_secret from push_config where key = 'push_secret';
  if v_url is null or v_secret is null then return new; end if;
  select name into v_name from customers where id = new.customer_id;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-push-secret', v_secret),
    body := jsonb_build_object('store_id', new.store_id, 'booking_id', new.id, 'name', coalesce(v_name, ''),
      'date', new.event_date, 'url', url_pedido_admin(new.store_id, new.id))
  );
  return new;
exception when others then
  return new; -- um aviso que falha nunca pode impedir o pedido
end $$;

revoke execute on function notif_ligada(uuid, text), notif_num(uuid, text, int), url_pedido_admin(uuid, uuid),
  notificacoes_do_dia(date), enviar_notificacoes(timestamp), notify_new_booking()
  from public, anon, authenticated;
