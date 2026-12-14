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
2. No **SQL Editor**, rode **na ordem numérica** todas as migrations de `supabase/migrations/` (`0001_schema` → `0024_descontos`).
3. Rode `supabase/seed.sql` (itens “exemplo”, pacotes, bairros, modelos de mensagem).
4. Em **Authentication → Users**, crie o usuário da loja (e-mail e senha). Depois, no SQL Editor:

```sql
insert into store_members (store_id, user_id, role)
select s.id, u.id, 'owner' from stores s, auth.users u
where s.slug = 'tudoai' and u.email = 'EMAIL-DA-LOJA';
```

5. Copie `.env.example` para `.env.local` e preencha: `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings → API; a chave publishable/anon é pública, pode ficar no site) e `VITE_VAPID_PUBLIC_KEY` (chave pública do aviso no celular, abaixo). Nunca coloque a chave `service_role` no site nem no repositório.

> **Não reutilize o Supabase do Bem Me Quer.** O `.env.production` deste repositório vem com placeholders — preencha com as chaves do **novo** projeto. Se usar as chaves do outro app, os pedidos do TudoAi iriam para o banco dele.
>
> Troque também o **WhatsApp da loja** em `supabase/seed.sql` (configurações da loja) pelo número do TudoAi. O número que vem no código é só um placeholder.
>
> Troque o domínio placeholder `tudoai.com.br` em `index.html`, `public/robots.txt` e `public/sitemap.xml` pelo domínio real, e deixe o `og:image` do `index.html` com o endereço completo (ex.: `https://seudominio.com.br/og.jpg`), para a prévia no WhatsApp.

## Várias lojas

Cada loja tem catálogo, pedidos, configurações e avisos próprios, em `/l/<slug>` (painel em `/l/<slug>/admin`). A loja `tudoai` é a padrão, na raiz do site.

Para cadastrar uma loja: crie o usuário do dono em **Authentication → Users**, edite o bloco de configuração de `supabase/novo_cliente.sql` e rode o arquivo no SQL Editor.

## Descontos

Ligue em **Mais → Configurações → Usar descontos**. Cupons ficam em **Mais → Cupons**; a promoção é definida no cadastro de cada item. O cupom desconta só os itens. Pedido mínimo e entrega grátis contam o valor antes do cupom. Quem calcula o preço é o banco (`0024_descontos.sql`).

## Motoboys

Ligue em **Mais → Configurações → Usar motoboys**. Cadastre em **Mais → Motoboys**. Ao tocar em "Saiu para entrega", escolha quem leva: a taxa do bairro entra na conta dele, mesmo quando o cliente ganhou entrega grátis. "Marcar como pago" baixa as entregas mostradas. Pedidos de retirada, cancelados e recusados não entram.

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

### Atualizando um projeto que já está no ar

Siga esta ordem para os avisos por loja: 1) rode `0019_avisos_por_loja.sql`, `0020_limite_pin.sql`, `0021_pin_forte_e_sessao.sql`, `0022_horario_de_funcionamento.sql`, `0023_motoboy.sql` e `0024_descontos.sql`, nessa ordem; 2) publique de novo a função `notify-booking`; 3) publique o site. Entre o passo 1 e o 2 a função antiga ainda avisa os aparelhos de todas as lojas, então faça os dois em seguida. Publique o site logo em seguida: até lá, o site antigo não entende a resposta de PIN errado. Quem estava com a conta conectada precisa entrar de novo.

## WhatsApp automático

A loja conecta o próprio número em **Mais → Configurações → WhatsApp automático** (QR Code) e, na página do pedido, o cliente toca em **Acompanhar meu pedido no WhatsApp**: a mensagem dele chega pelo webhook (`whatsapp-receber`), o sistema responde com o resumo e passa a avisar cada etapa. Quem não escrever não recebe nada. O motoboy escolhido também é avisado. Vem desligado. Usa a [Evolution API](https://doc.evolution-api.com), que não é oficial: o WhatsApp pode bloquear o número. Os textos se editam em **Modelos de mensagem** ("Automática: ..."). Nenhuma mensagem padrão leva link; no aceite vai o resumo do pedido (`{resumo}`) e o número (`{pedido}`, o mesmo do painel). Quem quiser o link de acompanhamento pode escrever `{link}` no texto.

Como funciona: o banco grava o aviso em `whatsapp_outbox` e chama a função `whatsapp-enviar`; um agendamento repete a chamada enquanto houver pendência. São até 5 tentativas, e o que passa de 2 horas sem sair é descartado. Limites contra abuso: 1 resposta por pedido a cada minuto e 200 mensagens por loja por dia.

Para ligar em um projeto:

1. Rode `0025_whatsapp.sql` e `0027_whatsapp_acompanhar.sql` (precisa das extensões `pg_net` e `pg_cron`).
2. Segredos das funções: `EVOLUTION_API_URL`, `EVOLUTION_API_KEY`, `WHATSAPP_SECRET` (texto longo e aleatório) e `SITE_URL` (ex.: `https://tudoai.snappage.com.br`).
3. Publique `whatsapp-enviar`, `whatsapp-receber` e `whatsapp-conexao`, junto com a pasta `functions/_shared`. A `whatsapp-enviar` e a `whatsapp-receber` ficam **sem** "Verify JWT" (se protegem com `WHATSAPP_SECRET`); a `whatsapp-conexao` confere o login e o dono da loja por conta própria. No Supabase próprio (Docker), o "Verify JWT" vale para todas as funções (`FUNCTIONS_VERIFY_JWT`): deixe `false`.
4. No SQL Editor:

```sql
insert into push_config values
  ('whatsapp_url', 'https://SEU-PROJETO.supabase.co/functions/v1/whatsapp-enviar'),
  ('whatsapp_secret', 'O-MESMO-WHATSAPP_SECRET')
on conflict (key) do update set value = excluded.value;
```

5. Publique o site.

Para ver o que não saiu: `select * from whatsapp_outbox where status <> 'enviada' order by created_at desc;`

## Publicar o site (Vercel, Netlify ou Coolify)

1. Suba o repositório e conecte na Vercel/Netlify (ou use o `Dockerfile` + `nginx.conf` no Coolify). Comando de build: `npm run build`; pasta: `dist`.
2. Cadastre as variáveis `VITE_*` no painel da hospedagem (as do **novo** projeto Supabase).
3. A navegação do site é por rotas no navegador: `vercel.json` e `public/_redirects` já mandam qualquer endereço para o `index.html`.

## Como publicar uma mudança (PR e versão)

1. Crie um branch a partir do `main` atualizado: `git switch -c feat/nome-curto` (ou `fix/...`). Um assunto por PR.
2. Suba a versão: `npm version minor --no-git-tag-version` para recurso novo, `patch` para correção. Ela aparece no rodapé do painel.
3. Rode `npm test` e `npm run build`.
4. Commit, push e `gh pr create`.
5. Se o PR trouxer migration, aplique no Supabase de produção **antes** do merge. A migration precisa funcionar com o site que já está no ar.
6. Faça o merge com **Squash and merge**, publique o site e confira a versão no rodapé do painel.

## Como o sistema se protege

- RLS em todas as tabelas. O público só lê o catálogo ativo; pedidos, clientes e financeiro só a loja (`is_admin()`).
- O cliente cria e consulta pedidos só por funções seguras (`create_booking`, `get_booking_by_token`, `availability_for_date`), nunca direto nas tabelas. O código do pedido é longo e aleatório.
- Sem pedido duplicado: a criação trava por item e data e confere o estoque na mesma transação.
- A chave Pix só aparece para o cliente depois que o pedido é aceito.
- Funções internas do banco têm o `EXECUTE` retirado de `anon`/`authenticated` (migração `0006`).
- Loja fechada não recebe pedido (conferido no banco, horário de Brasília). O horário de cada loja fica em **Mais → Configurações**; o padrão é 10h às 23h.
- Cada loja envia a própria logo em **Mais → Configurações → Informações da loja**; ela aparece no cabeçalho do site junto do nome.
- PIN novo tem 6 números e recusa os óbvios. O aparelho guarda só uma chave de sessão (90 dias sem uso vencem), nunca o PIN.
- PIN do cliente com limite: a cada 5 erros a conta bloqueia (15 minutos, depois 1 hora, depois 24 horas). Para liberar um cliente antes, no SQL Editor: `update customers set pin_fails = 0, pin_locked_until = null where whatsapp = 'DDD+NUMERO';`
- Limite de pedidos do público: 8 a cada 10 minutos e 20 por dia por WhatsApp, 100 a cada 10 minutos por loja, 60 linhas por pedido e 20 envios por minuto por aparelho (nginx). A loja logada não é limitada.
- Uma loja não bloqueia data nem usa produto, categoria, bairro ou cliente de outra. `slug`, domínio e `active` da loja só mudam pelo SQL Editor.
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
