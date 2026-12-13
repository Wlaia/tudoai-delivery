-- Avisos automáticos pelo WhatsApp da loja. Fica desligado até a loja ligar (settings.whatsapp_auto).
-- O banco só enfileira; quem envia é a função de borda whatsapp-enviar. Pode rodar mais de uma vez.
create extension if not exists pg_net with schema extensions;

create table if not exists whatsapp_outbox (
  id         uuid primary key default gen_random_uuid(),
  store_id   uuid not null references stores(id) on delete cascade,
  booking_id uuid not null references bookings(id) on delete cascade,
  kind       text not null check (kind in ('pedido_recebido','em_preparo','saiu_entrega','entregue','recusado','cancelado','motoboy')),
  phone      text not null,
  status     text not null default 'pendente' check (status in ('pendente','enviando','enviada','erro','ignorada')),
  attempts   int not null default 0,
  last_error text,
  locked_at  timestamptz, -- última tentativa
  created_at timestamptz not null default now(),
  sent_at    timestamptz,
  unique (booking_id, kind, phone) -- voltar e avançar o status não repete
);
create index if not exists whatsapp_outbox_abertas on whatsapp_outbox (created_at) where status in ('pendente','enviando');
create index if not exists whatsapp_outbox_loja on whatsapp_outbox (store_id, created_at);
alter table whatsapp_outbox enable row level security;
drop policy if exists "admin lê" on whatsapp_outbox;
create policy "admin lê" on whatsapp_outbox for select using (is_store_admin(store_id));
revoke all on whatsapp_outbox from anon, authenticated;
grant select on whatsapp_outbox to authenticated;
grant all on whatsapp_outbox to service_role;

-- Cutuca a função de envio (endereço e segredo em push_config, sem acesso pela API).
create or replace function whatsapp_cutucar() returns void
language plpgsql security definer set search_path = public, extensions as $$
declare v_url text; v_secret text;
begin
  select value into v_url from push_config where key = 'whatsapp_url';
  select value into v_secret from push_config where key = 'whatsapp_secret';
  if v_url is null or v_secret is null then return; end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-whatsapp-secret', v_secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000 -- o padrão (5 s) cortaria a função no meio do lote
  );
end $$;

create or replace function whatsapp_enfileirar(p_store uuid, p_booking uuid, p_kind text, p_telefone text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_fone text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g'); n int;
begin
  if v_fone !~ '^(55)?[1-9][0-9]9?[0-9]{8}$' then return false; end if;
  if not (v_fone like '55%' and length(v_fone) >= 12) then v_fone := '55' || v_fone; end if;
  if coalesce((select value from settings where store_id = p_store and key = 'whatsapp_auto'), 'off') <> 'on' then return false; end if;
  if coalesce((select value from settings where store_id = p_store and key = 'wa_' || p_kind), 'on') = 'off' then return false; end if;
  -- qualquer pessoa cria pedido com o telefone de outra: não deixa a loja virar máquina de spam
  -- pedidos simultâneos não se enxergam: quem não pegar a trava desiste (sem esperar, para não travar o pedido)
  if p_kind = 'pedido_recebido' and not pg_try_advisory_xact_lock(hashtextextended(p_store::text || ':' || v_fone, 0)) then return false; end if;
  if p_kind = 'pedido_recebido' and exists (select 1 from whatsapp_outbox where store_id = p_store and phone = v_fone
      and kind = 'pedido_recebido' and created_at > now() - interval '10 minutes') then return false; end if;
  if (select count(*) from whatsapp_outbox where store_id = p_store and created_at > now() - interval '24 hours') >= 200 then return false; end if;
  insert into whatsapp_outbox (store_id, booking_id, kind, phone) values (p_store, p_booking, p_kind, v_fone)
    on conflict (booking_id, kind, phone) do nothing;
  get diagnostics n = row_count;
  return n > 0;
end $$;

create or replace function whatsapp_do_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_kind text; v_novo boolean := false;
begin
  if tg_op = 'INSERT' then
    v_kind := 'pedido_recebido';
  elsif new.status is distinct from old.status then
    v_kind := case new.status::text
      when 'aguardando_sinal' then 'em_preparo' when 'confirmado' then 'saiu_entrega'
      when 'realizado' then 'entregue' when 'recusado' then 'recusado' when 'cancelado' then 'cancelado' end;
  end if;

  if v_kind in ('recusado', 'cancelado') then
    update whatsapp_outbox set status = 'ignorada' where booking_id = new.id and status = 'pendente';
  end if;
  if v_kind is not null then
    v_novo := whatsapp_enfileirar(new.store_id, new.id, v_kind, (select whatsapp from customers where id = new.customer_id));
  end if;

  if tg_op = 'UPDATE' and new.courier_id is distinct from old.courier_id then
    update whatsapp_outbox set status = 'ignorada' where booking_id = new.id and kind = 'motoboy' and status = 'pendente';
    if new.courier_id is not null then
      v_novo := whatsapp_enfileirar(new.store_id, new.id, 'motoboy', (select whatsapp from couriers where id = new.courier_id)) or v_novo;
    end if;
  end if;

  if v_novo then perform whatsapp_cutucar(); end if;
  return new;
exception when others then
  return new; -- um aviso que falha nunca pode impedir o pedido
end $$;

drop trigger if exists bookings_whatsapp on bookings;
create trigger bookings_whatsapp after insert or update of status, courier_id on bookings
for each row execute function whatsapp_do_pedido();

-- Entrega a vez a uma execução só (gatilho e agendamento podem rodar juntos).
-- Lote pequeno: 5 envios, mesmo lentos, terminam bem antes dos 5 min em que a reserva vence.
create or replace function whatsapp_reservar(p_limite int default 5) returns setof whatsapp_outbox
language plpgsql security definer set search_path = public as $$
begin
  -- depois de 2h o aviso já não faz sentido
  update whatsapp_outbox set status = 'ignorada'
   where status in ('pendente','enviando') and created_at < now() - interval '2 hours';
  return query
    update whatsapp_outbox o set status = 'enviando', locked_at = now(), attempts = o.attempts + 1
     where o.id in (
       select w.id from whatsapp_outbox w
        where (w.status = 'pendente' and (w.locked_at is null or w.locked_at < now() - w.attempts * interval '5 minutes'))
           or (w.status = 'enviando' and w.locked_at < now() - interval '5 minutes')
        order by w.created_at limit p_limite for update skip locked)
    returning o.*;
end $$;

create or replace function whatsapp_concluir(p_id uuid, p_ok boolean, p_erro text default null, p_definitivo boolean default false) returns void
language sql security definer set search_path = public as $$
  update whatsapp_outbox set
    status = case when p_ok then 'enviada' when p_definitivo or attempts >= 5 then 'erro' else 'pendente' end,
    sent_at = case when p_ok then now() end,
    last_error = case when not p_ok then left(p_erro, 300) end
   where id = p_id and status = 'enviando'
$$;

revoke execute on function whatsapp_cutucar(), whatsapp_enfileirar(uuid, uuid, text, text), whatsapp_do_pedido(),
  whatsapp_reservar(int), whatsapp_concluir(uuid, boolean, text, boolean) from public, anon, authenticated;
grant execute on function whatsapp_reservar(int), whatsapp_concluir(uuid, boolean, text, boolean) to service_role;

do $$ begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('tudoai-whatsapp', '* * * * *',
      $c$select public.whatsapp_cutucar() where exists (select 1 from public.whatsapp_outbox where status in ('pendente','enviando'))$c$);
  end if;
end $$;
