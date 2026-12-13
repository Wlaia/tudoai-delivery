-- O cliente começa a conversa: só quem escreve "Quero acompanhar meu pedido" recebe avisos, no número de onde escreveu.
-- Menos risco de o WhatsApp bloquear o número da loja. Pode rodar mais de uma vez.
alter table bookings add column if not exists whats_chat_at timestamptz;
alter table bookings add column if not exists whats_phone text;
alter table bookings add column if not exists accepted_at timestamptz; -- para a previsão de entrega

alter table whatsapp_outbox drop constraint if exists whatsapp_outbox_kind_check;
alter table whatsapp_outbox add constraint whatsapp_outbox_kind_check
  check (kind in ('pedido_recebido','acompanhar','em_preparo','saiu_entrega','entregue','recusado','cancelado','motoboy'));

-- o site precisa saber se o botão "Acompanhar no WhatsApp" deve aparecer
update settings set is_public = true where key = 'whatsapp_auto';

create or replace function whatsapp_do_pedido() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_kind text; v_novo boolean := false;
begin
  if tg_op = 'UPDATE' and new.status is distinct from old.status then
    v_kind := case new.status::text
      when 'aguardando_sinal' then 'em_preparo' when 'confirmado' then 'saiu_entrega'
      when 'realizado' then 'entregue' when 'recusado' then 'recusado' when 'cancelado' then 'cancelado' end;
    if v_kind = 'em_preparo' then update bookings set accepted_at = now() where id = new.id; end if;
  end if;

  if v_kind in ('recusado', 'cancelado') then
    update whatsapp_outbox set status = 'ignorada' where booking_id = new.id and status = 'pendente';
  end if;
  if v_kind is not null and new.whats_chat_at is not null then
    v_novo := whatsapp_enfileirar(new.store_id, new.id, v_kind, new.whats_phone);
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

-- Chamada pela função whatsapp-receber. O código é o número do pedido (6 primeiros caracteres do token) e só vale
-- para o telefone do pedido (8 últimos dígitos: o WhatsApp às vezes omite o nono) e pedidos recentes.
create or replace function whatsapp_acompanhar(p_store uuid, p_codigo text, p_telefone text) returns boolean
language plpgsql security definer set search_path = public as $$
declare v_fone text := regexp_replace(coalesce(p_telefone, ''), '\D', '', 'g'); v_pedido uuid; n int;
begin
  if length(v_fone) < 10 then return false; end if;
  if coalesce((select value from settings where store_id = p_store and key = 'whatsapp_auto'), 'off') <> 'on' then return false; end if;
  select b.id into v_pedido from bookings b join customers c on c.id = b.customer_id
   where b.store_id = p_store and upper(left(b.token, 6)) = upper(p_codigo) and b.created_at > now() - interval '2 days'
     and right(regexp_replace(c.whatsapp, '\D', '', 'g'), 8) = right(v_fone, 8)
   order by b.created_at desc limit 1;
  if v_pedido is null then return false; end if;
  update bookings set whats_chat_at = now(), whats_phone = v_fone where id = v_pedido;
  if (select count(*) from whatsapp_outbox where store_id = p_store and created_at > now() - interval '24 hours') >= 200 then return false; end if;
  -- escrever de novo pede o resumo de novo, no máximo um por minuto
  insert into whatsapp_outbox (store_id, booking_id, kind, phone) values (p_store, v_pedido, 'acompanhar', v_fone)
    on conflict (booking_id, kind, phone) do update
      set status = 'pendente', attempts = 0, locked_at = null, last_error = null, sent_at = null, created_at = now()
      where whatsapp_outbox.created_at < now() - interval '1 minute';
  get diagnostics n = row_count;
  if n > 0 then perform whatsapp_cutucar(); end if;
  return n > 0;
end $$;

revoke execute on function whatsapp_do_pedido(), whatsapp_acompanhar(uuid, text, text) from public, anon, authenticated;
grant execute on function whatsapp_acompanhar(uuid, text, text) to service_role;
