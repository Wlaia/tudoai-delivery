-- Dados de EXEMPLO. Preços e itens NÃO são reais: edite tudo pelo painel.

-- Tudo aqui é da loja padrão: o valor fica como padrão só enquanto este arquivo roda.
do $$
declare t text; v uuid;
begin
  if to_regclass('public.stores') is null then return; end if; -- banco ainda sem multiloja
  select id into v from stores where slug = 'tudoai';
  foreach t in array array['categories','items','packages','delivery_zones','message_templates','settings','testimonials'] loop
    execute format('alter table %I alter column store_id set default %L', t, v);
  end loop;
end $$;

insert into categories (slug, name, sort_order) values
  ('brinquedos','Brinquedos',1), ('buffet','Buffet',2), ('doces-bolos','Doces e Bolos',3),
  ('salgados','Salgados',4), ('producao','Produção',5);

insert into items (category_id, name, short_description, description, includes, price, price_from, stock, is_example, sort_order, photos)
select c.id, v.name, v.short, 'Item exemplo — edite a descrição pelo painel.', v.includes, v.price, v.pf, v.stock, true, v.ord, case when v.foto = '' then array[]::text[] else array['/fotos/' || v.foto || '.jpg'] end
from (values
  ('brinquedos','Plataforma 360 (exemplo)','Diversão para todas as idades', array['Montagem','Monitor'], 100.00, false, 1, 1, ''),
  ('brinquedos','Carretinha (exemplo)','Carretinha de brinquedos', array['Montagem'], 100.00, false, 1, 2, ''),
  ('brinquedos','Futebol de sabão (exemplo)','Campo de sabão para a turma', array['Montagem','Sabão'], 100.00, false, 1, 3, ''),
  ('buffet','Buffet infantil (exemplo)','Buffet completo por convidado', array['Equipe uniformizada'], 100.00, true, 5, 1, ''),
  ('doces-bolos','Mesa de doces finos (exemplo)','Doces finos variados', array['Cento de doces'], 100.00, true, 5, 1, 'doces-mario'),
  ('doces-bolos','Bolo decorado (exemplo)','Bolo sob encomenda', array[]::text[], 100.00, true, 5, 2, 'bolo-hello22'),
  ('salgados','Salgados (exemplo)','Cento de salgados', array['Cento'], 100.00, true, 5, 1, ''),
  ('producao','Produção de evento (exemplo)','Ambientação e decoração', array['Decoração'], 100.00, true, 2, 1, 'mesa-rosa'),
  ('doces-bolos','Brigadeiros gourmet (exemplo)','Brigadeiros e docinhos por cento', array['Cento'], 100.00, true, 5, 3, 'brigadeiros'),
  ('doces-bolos','Bolo de morango (exemplo)','Bolo com morangos e brigadeiros', array[]::text[], 100.00, true, 5, 4, 'bolo-morango'),
  ('producao','Festa na piscina (exemplo)','Decoração iluminada para a área externa', array['Decoração'], 100.00, true, 2, 2, 'festa-piscina')
) as v(cat, name, short, includes, price, pf, stock, ord, foto)
join categories c on c.slug = v.cat;

insert into packages (name, description, price, featured, is_example, sort_order) values
  ('Festa Completa (exemplo)', 'Brinquedos + buffet + doces. Pacote de exemplo.', 100.00, true, true, 1),
  ('Só brinquedos (exemplo)', 'Plataforma 360 + carretinha. Pacote de exemplo.', 100.00, true, true, 2),
  ('Mesa de doces (exemplo)', 'Doces finos + bolo. Pacote de exemplo.', 100.00, false, true, 3);

insert into package_items (package_id, item_id, qty)
select p.id, i.id, 1 from packages p join items i on
  (p.name like 'Festa Completa%' and i.name in ('Plataforma 360 (exemplo)','Buffet infantil (exemplo)','Mesa de doces finos (exemplo)'))
  or (p.name like 'Só brinquedos%' and i.name in ('Plataforma 360 (exemplo)','Carretinha (exemplo)'))
  or (p.name like 'Mesa de doces%' and i.name in ('Mesa de doces finos (exemplo)','Bolo decorado (exemplo)'));

insert into delivery_zones (name, city, fee) values
  ('Centro','Angra dos Reis',4.99),
  ('Parque Mambucaba','Angra dos Reis',6.99),
  ('Frade','Angra dos Reis',7.99),
  ('Japuíba','Angra dos Reis',9.99),
  ('Outro','Angra dos Reis',12.99);

insert into message_templates (key, title, body) values
  ('confirmacao','Confirmação','Olá, {nome}! Seu pedido para {data} foi aceito. Total: {total}.'),
  ('pedido_sinal','Pedido de sinal','Olá, {nome}! Para garantir {data}, pague o sinal de {sinal}. Pix: {pix}.'),
  ('lembrete','Lembrete','Oi, {nome}! Lembrando da sua festa em {data}. Tudo certo?'),
  ('agradecimento','Agradecimento','Obrigada, {nome}! Foi um prazer fazer parte da sua festa. Nos conte como foi e mande uma foto!');

insert into settings (key, value, is_public) values
  ('company_name','TudoAi Delivery', true),
  ('whatsapp','5524992777262', true),
  ('instagram','tudoai', true),
  ('address','Parque Mambucaba, Perequê, Angra dos Reis (RJ)', true),
  ('deposit_percent','30', true),
  ('pix_key','', false),
  ('pix_name','TudoAi Delivery', false),
  ('pix_city','Angra dos Reis', false),
  ('cancel_rules','Regras de cancelamento: (edite este texto).', true),
  ('hours','Todos os dias, 10h às 23h',true);

insert into testimonials (author, body, approved) values
  ('Cliente exemplo', 'Depoimento de exemplo — substitua pelos reais.', true);

-- Desfaz o padrão: daqui em diante store_id é sempre obrigatório.
do $$
declare t text; v uuid;
begin
  if to_regclass('public.stores') is null then return; end if; -- banco ainda sem multiloja
  select id into v from stores where slug = 'tudoai';
  foreach t in array array['categories','items','packages','delivery_zones','message_templates','settings','testimonials'] loop
    execute format('alter table %I alter column store_id drop default', t);
  end loop;
end $$;
