# Bem Me Quer Festas e Eventos

Site público (catálogo + pré-reserva) e painel da proprietária (celular) para uma empresa de festas em Angra dos Reis.

- **Cliente:** vê o catálogo, monta o pedido, escolhe data e local e envia uma **pré-reserva**. Acompanha tudo numa página própria (`/pedido/<código>`), paga o sinal por Pix (QR + copia e cola) e recebe o contrato em PDF.
- **Proprietária:** painel em `/admin` (pensado para o celular): aceita/recusa pedidos, controla a agenda, catálogo, financeiro, lembretes, mensagens de WhatsApp prontas e recebe **aviso no celular** a cada pré-reserva nova.
- **Instalável** na tela inicial (PWA) e com tema festivo (modelo A).

Stack: Vite + React + TypeScript + Tailwind + React Router · Supabase (Postgres, Auth, Storage, RLS, Edge Functions) · Vitest + Playwright.

## Rodar localmente

```bash
npm install
npm run dev          # http://localhost:5173
```

Sem as variáveis do Supabase o site abre em **modo demonstração** (dados de exemplo no navegador; o painel pede o Supabase).

```bash
npm test             # 33 testes (regras, Pix, preços e banco com RLS via PGlite)
npm run test:e2e     # Playwright em 360x640 e 390x844 (usa o Chrome instalado)
npm run build        # checagem de tipos + build de produção em dist/
```

## Criar o Supabase (uma vez)

1. Crie um projeto em <https://supabase.com> (o plano gratuito basta).
2. No **SQL Editor**, rode **na ordem** o conteúdo de `supabase/migrations/`:
   `0001_schema` → `0002_funcoes` → `0003_rls` → `0004_storage` → `0005_pix` → `0006_endurecer_funcoes` → `0007_push`.
3. Rode `supabase/seed.sql` (itens "exemplo", pacotes, bairros, modelos de mensagem). Os preços de exemplo são R$ 100 e podem ser editados no painel.
4. Em **Authentication → Users**, crie o usuário da proprietária (e-mail e senha). Depois, no SQL Editor:
   ```sql
   insert into admins (user_id) select id from auth.users where email = 'EMAIL-DA-PROPRIETARIA';
   ```
5. Copie `.env.example` para `.env.local` e preencha:
   - `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (Project Settings → API; a chave *publishable/anon* é pública, pode ficar no site).
   - `VITE_VAPID_PUBLIC_KEY` (chave pública do aviso no celular, abaixo).

> Nunca coloque a chave `service_role` no site nem no repositório.

## Aviso no celular (Web Push)

Quando entra uma pré-reserva, o banco chama a função `supabase/functions/notify-booking`, que envia a notificação.

1. Gere as chaves: `npx web-push generate-vapid-keys`. A **pública** vai em `VITE_VAPID_PUBLIC_KEY`; a **privada** nunca sai dos segredos da função.
2. Em **Edge Functions → Secrets** crie: `PUSH_SECRET` (texto longo e aleatório), `VAPID_PUBLIC`, `VAPID_PRIVATE` e `VAPID_SUBJECT` (um endereço `https://` ou `mailto:` de contato).
3. Publique a função `notify-booking` (conteúdo de `supabase/functions/notify-booking/index.ts`) e **desligue "Verify JWT"** — ela se protege com `PUSH_SECRET`.
4. No SQL Editor, informe ao banco onde a função está:
   ```sql
   insert into push_config values
     ('function_url', 'https://SEU-PROJETO.supabase.co/functions/v1/notify-booking'),
     ('push_secret',  'O-MESMO-VALOR-DE-PUSH_SECRET');
   ```
5. Com o site publicado, a proprietária abre **Mais → Configurações → Ativar avisos neste aparelho** e aceita a permissão. No iPhone é preciso antes **instalar o site na tela inicial** (iOS 16.4 ou mais novo).

## Publicar o site (Vercel ou Netlify)

1. Suba o repositório e conecte na Vercel/Netlify. Comando de build: `npm run build`; pasta: `dist`.
2. Cadastre as três variáveis `VITE_*` no painel da hospedagem.
3. A navegação do site é por rotas no navegador: `vercel.json` e `public/_redirects` já mandam qualquer endereço para o `index.html`.
4. Troque `SEU-DOMINIO` em `public/robots.txt` e `public/sitemap.xml` e deixe o `og:image` do `index.html` com o endereço completo (ex.: `https://seudominio.com.br/og.jpg`), para a prévia no WhatsApp.

## Como o sistema se protege

- **RLS em todas as tabelas.** O público só lê o catálogo ativo; pedidos, clientes e financeiro só a proprietária (`is_admin()`).
- O cliente cria e consulta pedidos **só** por funções seguras (`create_booking`, `get_booking_by_token`, `availability_for_date`), nunca direto nas tabelas. O código do pedido é longo e aleatório.
- **Sem reserva dupla:** a criação do pedido trava por item e data e confere o estoque na mesma transação; o aceite confere de novo.
- A chave Pix só aparece para o cliente depois que o pedido é aceito.
- Funções internas do banco têm o `EXECUTE` retirado de `anon`/`authenticated` (migração `0006`).
- Campo-isca anti-robô no formulário; HTML sem conteúdo digitado pelo cliente injetado.

## Estrutura

```
src/app            rotas e layout
src/features       catalog, cart, booking (público) · admin (painel) · contract (PDF)
src/lib            regras (preço, Pix, calendário, mensagens, lembretes, .ics, finanças)
supabase/          migrations, seed e a função notify-booking
tests/             unit, db (PGlite com RLS) e e2e (Playwright)
docs/              PLANO, PROPOSTA, SUPOSICOES e FASE2
```

## Documentos

- [`docs/PROPOSTA.md`](docs/PROPOSTA.md): resumo para apresentar o projeto.
- [`docs/SUPOSICOES.md`](docs/SUPOSICOES.md): decisões tomadas por falta de informação real.
- [`docs/FASE2.md`](docs/FASE2.md): o que fica para depois.
