-- Onboarding de novo cliente (lanchonete, bar, depósito, pizzaria, açaí)
-- Rode no SQL Editor do Supabase trocando apenas os dados do bloco "CONFIGURAÇÃO DO NOVO CLIENTE".
-- Antes de rodar, crie o usuário do dono em Authentication -> Users (ou informe um e-mail já existente).

do $$
declare
  -- === CONFIGURAÇÃO DO NOVO CLIENTE ===
  v_slug       text := 'lanchonete-exemplo';          -- URL: /l/lanchonete-exemplo
  v_name       text := 'Lanchonete Exemplo';
  v_segment    text := 'hamburguer';                  -- 'acai' | 'hamburguer' | 'pizza' | 'bar' | 'deposito' | 'lanchonete' | 'geral'
  v_whatsapp   text := '5524999999999';
  v_address    text := 'Centro, Angra dos Reis (RJ)';
  v_eta        text := '30–50 min';
  v_owner_email text := 'dono@exemplo.com';           -- e-mail cadastrado em Authentication -> Users
  v_domain     text := null;                          -- opcional: 'lanchonete.snappage.com.br'
  -- ====================================

  v_store uuid;
  v_user  uuid;
begin
  insert into stores (slug, name, segment, custom_domain, active, same_day_order, min_order, free_delivery_from)
  values (v_slug, v_name, v_segment, v_domain, true, true, 20, 80)
  returning id into v_store;

  select id into v_user from auth.users where email = v_owner_email limit 1;
  if v_user is not null then
    insert into store_members (store_id, user_id, role) values (v_store, v_user, 'owner')
    on conflict (store_id, user_id) do nothing;
  end if;

  insert into settings (store_id, key, value, is_public) values
    (v_store, 'company_name', v_name, true),
    (v_store, 'whatsapp', v_whatsapp, true),
    (v_store, 'instagram', v_slug, true),
    (v_store, 'address', v_address, true),
    (v_store, 'delivery_eta', v_eta, true),
    (v_store, 'deposit_percent', '100', true),
    (v_store, 'pix_key', '', false),
    (v_store, 'pix_name', v_name, false),
    (v_store, 'pix_city', 'Angra dos Reis', false),
    (v_store, 'hours', 'Todos os dias, 10h às 23h', true),
    (v_store, 'opens_at', '10:00', true),
    (v_store, 'closes_at', '23:00', true);

  insert into delivery_zones (store_id, name, city, fee) values
    (v_store, 'Centro', 'Angra dos Reis', 5.00),
    (v_store, 'Outro bairro', 'Angra dos Reis', 10.00);

  insert into categories (store_id, slug, name, sort_order) values
    (v_store, 'lanches', 'Lanches', 1),
    (v_store, 'bebidas', 'Bebidas', 2);

  insert into message_templates (store_id, key, title, body) values
    (v_store, 'confirmacao', 'Confirmação', 'Olá, {nome}! Seu pedido foi aceito e está em produção. Total: {total}.'),
    (v_store, 'agradecimento', 'Agradecimento', 'Obrigado, {nome}! Esperamos que tenha gostado do pedido!');
end $$;
