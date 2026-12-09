# Plano — Bem Me Quer Festas e Eventos

## O que aprendi do Instagram (@eventosbemmequer13)
Sem login só aparece o perfil e a grade inicial; legendas e preços não ficam visíveis.
- Bio: "+ de 10 anos de experiência · Locação de Brinquedos | Buffet | Doces e Bolos · Parque Mambucaba", link `wa.me/5524999034081`. 3.611 seguidores.
- Destaques (viram as categorias e seções do site): Plataforma 360, Buffet, Produção, Carretinha, Doces finos, Bolos, Clientes (vira depoimentos), Delivery, Futebol sabão, Eventos.
- Posts recentes: doces e brownies, bolos, salgados e hambúrguer, iluminação/ambientação, brinquedos de montar.
- As fotos NÃO foram baixadas: são dela e o download exige o OK de vocês. O site nasce com placeholders e o painel tem upload.

## Arquitetura
Vite + React + TS + Tailwind + React Router (SPA, PWA). Supabase: Postgres + Auth + Storage + RLS. Regras sensíveis (disponibilidade, criar pré-reserva, ver pedido por token) em funções SQL `security definer`, nunca por acesso direto às tabelas.

```
src/
  app/            rotas, layout, providers
  features/
    catalog/      cards, filtros, detalhe, pacotes
    cart/         carrinho + formulário de pré-reserva
    booking/      página /pedido/:token
    admin/        início, pedidos, agenda, catálogo, financeiro, config
    pix/          BR Code EMV + QR
    contract/     PDF no navegador
    messages/     modelos wa.me
  lib/            supabase, formatação, datas, ics
  styles/         tokens do tema (variáveis CSS)
supabase/migrations, supabase/seed.sql
```

## Tabelas
categories, items, packages, package_items, delivery_zones, customers, bookings, booking_items, blocked_dates, booking_events, message_templates, settings, testimonials (como na especificação).
Anti-reserva-dupla: a RPC `create_booking` trava (advisory lock por item+data), soma o já reservado/bloqueado e compara com o estoque dentro da mesma transação.

## Telas
Público: Home, Catálogo, Item, Pacotes, Carrinho/Pré-reserva, `/pedido/:token`.
Admin (mobile, barra inferior): Início, Pedidos, Agenda, Catálogo, Mais (Financeiro, Lembretes, Config).

## Ordem de entrega
1. Estrutura, design system e tema (flor laranja/amarelo/coral, creme, tom escuro; títulos com fonte de personalidade).
2. Banco, RLS e seed (dados "exemplo").
3. Catálogo público, carrinho e pré-reserva.
4. Painel: pedidos, agenda, catálogo.
5. Pix, contrato PDF, mensagens, lembretes, checklist, .ics.
6. PWA e push.
7. Testes (Vitest + Playwright), responsividade 360/390, README, `docs/PROPOSTA.md`.

Build rodado e relatado ao fim de cada fase.
