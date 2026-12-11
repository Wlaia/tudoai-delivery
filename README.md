# TudoAi Delivery

App de delivery geral: catálogo, carrinho, entrega ou retirada, endereço de entrega, taxa de entrega por bairro e pedido via WhatsApp — com painel da loja (pensado para o celular) e pagamento por Pix.

Adaptado a partir do projeto Bem Me Quer Festas e Eventos (catálogo + pré-reserva de festas). O repositório original não foi alterado: este é um projeto independente, com a mesma base técnica.

- **Cliente:** vê o catálogo, monta o pedido, escolhe **entrega** (informa o endereço; a taxa é calculada pelo bairro) ou **retirada no local** (sem taxa), escolhe data e horário e envia o **pedido**. Acompanha tudo numa página própria (`/pedido/<código>`) e paga por Pix (QR + copia e cola) depois que a loja aceita.
- **Loja:** painel em `/admin` (pensado para o celular): aceita/recusa pedidos, controla a agenda, catálogo, financeiro, lembretes, mensagens de WhatsApp prontas e recebe aviso no celular a cada pedido novo.
- **Instalável** na tela inicial (PWA).

Stack: Vite + React + TypeScript + Tailwind + React Router · Supabase (Postgres, Auth, Storage, RLS, Edge Functions) · Vitest + Playwright.

## Entrega ou retirada

- No checkout (`Meu pedido`), o cliente escolhe **Entrega** ou **Retirada no local**.
- **Entrega:** pede CEP (preenche o endereço sozinho), bairro/região e número; a **taxa de entrega** é a taxa da zona (bairro) cadastrada em `delivery_zones` e aparece no resumo do pedido, na página do pedido e na mensagem do WhatsApp.
- **Retirada:** não pede endereço nem CEP e a taxa é R$ 0. O pedido fica registrado como “Retirada no local”.
- Data e horário continuam agendados: a loja confirma a disponibilidade na data escolhida.

## Rodar localmente

```
npm install
npm run dev  # http://localhost:5173
```

Sem as variáveis do Supabase o site abre em **modo demonstração** (dados de exemplo no navegador; o painel pede o Supabase).

```
npm test         # testes (regras, Pix, preços e banco com RLS via PGlite)
npm run test:e2e  # Playwright
npm run build     # checagem de tipos + build de produção em dist/
```

## Criar o Supabase (uma vez) — crie um projeto NOVO para o TudoAi

1. Crie um projeto em https://supabase.com (o plano gratuito basta).
2. No **SQL Editor**, rode **na ordem numérica** todas as migrations de `supabase/migrations/` (`0001_schema` → `0015_sinal_buffet`).
3. Rode `supabase/seed.sql` (itens “exemplo”, pacotes, bairros, modelos de mensagem).
4. Em **Authentication → Users**, crie o usuário da loja (e-mail e senha). Depois, no SQL Editor:

```sql
insert into admins (user_id) select id from auth.users where email = 'EMAIL-DA-LOJA';
```

5. Copie `.env.example` para `.env.local` e preencha: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings → API; a chave publishable/anon é pública, pode ficar no site) e `VITE_VAPID_PUBLIC_KEY` (chave pública do aviso no celular, abaixo). Nunca coloque a chave `service_role` no site nem no repositório.

> **Não reutilize o Supabase do Bem Me Quer.** O `.env.production` deste repositório vem com placeholders — preencha com as chaves do **novo** projeto. Se usar as chaves do outro app, os pedidos do TudoAi iriam para o banco dele.
>
> Troque também o **WhatsApp da loja** em `supabase/seed.sql` (configurações da loja) pelo número do TudoAi. O número que vem no código é só um placeholder.
>
> Troque o domínio placeholder `tudoai.com.br` em `index.html`, `public/robots.txt` e `public/sitemap.xml` pelo domínio real, e deixe o `og:image` do `index.html` com o endereço completo (ex.: `https://seudominio.com.br/og.jpg`), para a prévia no WhatsApp.

## Aviso no celular (Web Push)

Quando entra um pedido, o banco chama a função `supabase/functions/notify-booking`, que envia a notificação.

1. Gere as chaves: `npx web-push generate-vapid-keys`. A pública vai em `VITE_VAPID_PUBLIC_KEY`; a privada nunca sai dos segredos da função.
2. Em **Edge Functions → Secrets** crie: `PUSH_SECRET` (texto longo e aleatório), `VAPID_PUBLIC`, `VAPID_PRIVATE` e `VAPID_SUBJECT` (um endereço `https://` ou `mailto:` de contato).
3. Publique a função `notify-booking` (conteúdo de `supabase/functions/notify-booking/index.ts`) e desligue “Verify JWT” — ela se protege com `PUSH_SECRET`.
4. No SQL Editor, informe ao banco onde a função está:

```sql
insert into push_config values ('function_url', 'https://SEU-PROJETO.supabase.co/functions/v1/notify-booking');
```

5. Com o site publicado, a loja abre **Mais → Configurações → Ativar avisos neste aparelho** e aceita a permissão. No iPhone é preciso antes instalar o site na tela inicial (iOS 16.4 ou mais novo).

## Publicar o site (Vercel, Netlify ou Coolify)

1. Suba o repositório e conecte na Vercel/Netlify (ou use o `Dockerfile` + `nginx.conf` no Coolify). Comando de build: `npm run build`; pasta: `dist`.
2. Cadastre as variáveis `VITE_*` no painel da hospedagem (as do **novo** projeto Supabase).
3. A navegação do site é por rotas no navegador: `vercel.json` e `public/_redirects` já mandam qualquer endereço para o `index.html`.

## Como o sistema se protege

- RLS em todas as tabelas. O público só lê o catálogo ativo; pedidos, clientes e financeiro só a loja (`is_admin()`).
- O cliente cria e consulta pedidos só por funções seguras (`create_booking`, `get_booking_by_token`, `availability_for_date`), nunca direto nas tabelas. O código do pedido é longo e aleatório.
- Sem pedido duplicado: a criação trava por item e data e confere o estoque na mesma transação.
- A chave Pix só aparece para o cliente depois que o pedido é aceito.
- Funções internas do banco têm o `EXECUTE` retirado de `anon`/`authenticated` (migração `0006`).
- Campo-isca anti-robô no formulário; HTML sem conteúdo digitado pelo cliente injetado.

## Estrutura

```
src/app            rotas e layout
src/features       catalog, cart, booking (público) · admin (painel da loja)
src/lib            regras, Pix, preços, mensagens, Supabase
supabase           migrations, seed, functions
```

## O que ainda é do modelo de festas

- O catálogo de exemplo (itens, pacotes e bairros) ainda é o do modelo: troque em `/admin` ou no `seed.sql`.
- Regras herdadas do modelo (sinal, preço por pessoa, disponibilidade por data) continuam funcionando e são configuráveis nas configurações da loja; ajuste os percentuais se não fizerem sentido para o seu delivery.

## Documentos

- `docs/PROPOSTA.md`: resumo para apresentar o projeto.
- `docs/SUPOSICOES.md`: decisões tomadas por falta de informação real.
- `docs/FASE2.md`: o que fica para depois.
