# Regras por produto — Plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada produto pode ter tabela de preços (pessoas ou tamanho), mínimo e grupos de escolha, e o visitante vê o valor na hora.

**Architecture:** As regras ficam em colunas novas de `items`. Uma biblioteca pura (`src/lib/opcoes.ts`) calcula, valida e descreve a seleção no navegador; a função `create_booking` repete as mesmas regras no banco, que é quem manda no preço.

**Tech Stack:** React 19, TypeScript, Vite 8, Tailwind 3, Supabase Postgres, Vitest, PGlite, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-10-opcoes-de-produto-design.md`

## Global Constraints
- Interface e mensagens em português do Brasil.
- Produto sem regra continua como hoje; pedidos antigos não mudam.
- O banco recalcula o preço; valor vindo do navegador é ignorado.
- Quantidade por linha: máximo 50 (como hoje). No modo "pessoas", sempre 1.
- Teto de escolhas = min(máx. do grupo × (quantidade, se "por unidade"), nº de opções). Mínimo não multiplica.
- Pacotes: preço fixo, sem escolhas.
- Branch `opcoes-de-produto`, commits locais. Sem push, sem migração em produção e sem deploy sem o ok do usuário.
- Verificação de tipos: `npm run build`. Playwright: `npm run test:e2e -- --workers=1 --timeout=90000`.

## Review Focus
- Preço digitado como "4.900,00" no painel vale 4900, nunca 4,9 (Tarefa 1).
- Carrinho salvo antes da mudança (sem escolhas) abre sem quebrar e pede para refazer o item (Tarefa 3).
- Dona muda tabela ou sabores com o item já no carrinho: o carrinho mostra o preço novo ou avisa (Tarefa 3).
- Nomes repetidos de grupo, opção ou tamanho são recusados no cadastro (Tarefa 1).
- Número de pessoas vazio, quebrado (80,5) ou fora da faixa não gera preço (Tarefa 1).

---

### Tarefa 1: Biblioteca de regras

**Files:** Create `src/lib/opcoes.ts`, `tests/unit/opcoes.test.ts`; Modify `src/types.ts`

**Interfaces (Produces):**
```ts
export type PriceMode = 'fixo' | 'pessoas' | 'tamanho'
export interface PriceRow { label: string; people: number | null; price: number }
export interface ChoiceGroup { name: string; min: number; max: number; per_unit: boolean; options: string[] }
export interface Selection { people?: number; size?: string; choices?: Record<string, string[]> }
// Item ganha: price_mode, price_table: PriceRow[], min_people: number | null,
//             unit_label: string, min_qty: number, choice_groups: ChoiceGroup[]
// em src/lib/opcoes.ts
precoUnitario(item: Item, sel: Selection): number | null
tetoEscolhas(g: ChoiceGroup, qty: number): number
validarSelecao(item: Item, sel: Selection, qty: number): string | null  // mensagem para o visitante
descreverSelecao(item: Item, sel: Selection): string
chaveLinha(kind: 'item' | 'package', id: string, sel?: Selection): string
parsePreco(texto: string): number | null
validarRegras(item: Partial<Item>): string | null  // mensagem para a dona
```
`descreverSelecao`: partes unidas por " · ": `80 pessoas` ou `Tamanho: 2 kg`, depois `Sabores: Coxinha, Kibe`; grupos e opções na ordem do cadastro. A Tarefa 2 produz o mesmo texto no banco.

- [ ] **Step 1: Escrever os testes** (item de buffet com a tabela da cliente, `min_people: 30`)
```ts
expect(precoUnitario(buffet, { people: 30 })).toBe(4900)
expect(precoUnitario(buffet, { people: 31 })).toBe(5800)
expect(precoUnitario(buffet, { people: 80 })).toBe(7800)
expect(precoUnitario(buffet, { people: 250 })).toBe(14400)
for (const p of [29, 251, 80.5, undefined]) expect(precoUnitario(buffet, { people: p })).toBeNull()
expect(tetoEscolhas(sabores /* max 4, per_unit, 8+ opções */, 2)).toBe(8)
expect(tetoEscolhas(cincoSabores, 2)).toBe(5)
expect(validarSelecao(salgados, { choices: {} }, 1)).toMatch(/Sabores/)
expect(validarSelecao(salgados, { choices: { Sabores: ['Inexistente'] } }, 1)).not.toBeNull()
expect(parsePreco('4.900,00')).toBe(4900)
expect(parsePreco('4900.50')).toBe(4900.5)
expect(parsePreco('abc')).toBeNull()
expect(descreverSelecao(salgados, { choices: { Sabores: ['Kibe', 'Coxinha'] } })).toBe('Sabores: Coxinha, Kibe')
expect(validarRegras({ price_mode: 'tamanho', price_table: [] })).not.toBeNull()
expect(validarRegras(grupoComOpcaoRepetida)).not.toBeNull()
```
- [ ] **Step 2:** `npx vitest run tests/unit/opcoes.test.ts` → FAIL
- [ ] **Step 3:** Implementar os tipos e as funções.
- [ ] **Step 4:** Rodar de novo → PASS
- [ ] **Step 5:** Commit `feat: regras de preço e escolha por produto`

### Tarefa 2: Banco

**Files:** Create `supabase/migrations/0008_opcoes.sql`; Modify `tests/db/banco.test.ts`, `src/lib/api.ts` (`loadCatalog`, `createBooking`, `ERROS`)

**Interfaces:**
- Consumes: `Selection`.
- Produces: colunas `items.price_mode text default 'fixo'`, `price_table jsonb default '[]'`, `min_people int`, `unit_label text default ''`, `min_qty int default 1`, `choice_groups jsonb default '[]'`, `booking_items.details text not null default ''`. `p_items` aceita `{item_id, qty, people?, size?, choices?}`. Erros: `pessoas_invalidas`, `tamanho_invalido`, `escolha_invalida`, `quantidade_minima`. `get_booking_by_token` devolve `details` em cada item.

- [ ] **Step 1: Testes** (incluir 0008 na lista de migrações; cadastrar as regras como admin)
```ts
// buffet, people 80 -> total 7800, details '80 pessoas'
// buffet, people 251 -> rejects /pessoas_invalidas/
// salgados qty 2 (stock 5), 2 sabores -> total = 2 * price, details 'Sabores: Coxinha, Kibe'
// salgados sem choices -> rejects /escolha_invalida/ ; 5 sabores com qty 1 -> idem
// bolo size inexistente -> rejects /tamanho_invalido/
// item enviado com "price": 1 no JSON -> total continua o do cadastro
// item sem regra -> mesmos totais de hoje
```
- [ ] **Step 2:** `npx vitest run tests/db` → FAIL (pouca memória derruba o PGlite; fechar programas se travar)
- [ ] **Step 3:** Escrever a migração: colunas com `check`, `create or replace` de `create_booking` (copiar a de 0002 e validar antes do insert em `booking_items`) e de `get_booking_by_token` (copiar a de 0005, que tem os campos do Pix). Manter os `revoke` de 0006. Atualizar `api.ts` para enviar a seleção e traduzir os erros; `escolha_invalida` diz "Remova o item e adicione de novo para escolher as opções." O modo demonstração guarda `details`.
- [ ] **Step 4:** Rodar → PASS
- [ ] **Step 5:** Commit `feat: banco confere regras e preço do produto`

### Tarefa 3: Vitrine e carrinho

**Files:** Create `src/features/catalog/EscolhaOpcoes.tsx`; Modify `ItemDetalhe.tsx`, `ItemCard.tsx`, `src/features/cart/CartContext.tsx`, `Carrinho.tsx`, `src/types.ts`, `src/lib/demoData.ts` (i4 buffet, i6 bolo, i7 salgados com regras); Test `tests/e2e/pedido.spec.ts`

**Interfaces:**
- Consumes: Tarefa 1.
- Produces: `CartLine` ganha `key: string; sel?: Selection; details?: string`; `setQty(key, qty)` e `remove(key)`. `EscolhaOpcoes({ item, onAdd(sel, qty) })`.

- [ ] **Step 1: Testes e2e:** buffet com 80 mostra "R$ 7.800,00" e vai ao carrinho com "80 pessoas"; 10 pessoas desabilita "Adicionar"; salgados sem sabor não adiciona; dois conjuntos de sabores viram duas linhas; `bmq-carrinho` no formato antigo abre sem erro no console.
- [ ] **Step 2:** Rodar → FAIL
- [ ] **Step 3:** Implementar. Campo de pessoas, botões de tamanho, caixas de escolha com contador "2 de 4" (as demais travam no teto), aviso "A quantidade é dividida por igual entre os sabores escolhidos". Card e detalhe mostram "a partir de". O carrinho recalcula o preço e valida cada linha contra o catálogo atual (não confia no salvo); linha inválida bloqueia o envio com o aviso. Quantidade respeita `min_qty` e não desce abaixo do que as escolhas exigem. Pessoas preenche "Número de convidados" se vazio.
- [ ] **Step 4:** Rodar → PASS
- [ ] **Step 5:** Commit `feat: cliente monta o pedido com opções`

### Tarefa 4: Cadastro no painel

**Files:** Create `src/features/admin/RegrasItem.tsx`; Modify `CatalogoAdmin.tsx`

**Interfaces:** Consumes `validarRegras`, `parsePreco`. Produces `RegrasItem({ valor: Partial<Item>, onChange(patch: Partial<Item>) })`.

- [ ] **Step 1:** Implementar: "Como é o preço" (Único / Por pessoas / Por tamanho), linhas da tabela, mínimo de pessoas, unidade, quantidade mínima, grupos (nome, mínimo, máximo, "máximo vale por unidade", opções uma por linha). Preços em campo de texto lidos por `parsePreco`. Ao salvar com tabela: `price` = menor linha, `price_from` = true, linhas de pessoas ordenadas. Estoque ganha a ajuda "Para salgados e doces: quantos centos consegue fazer no mesmo dia".
- [ ] **Step 2:** `npm run build` → sem erro. Conferir a 360 px com o Supabase simulado (Playwright), sem rolagem horizontal: cadastrar o buffet da cliente e reabrir mostrando os mesmos valores.
- [ ] **Step 3:** Commit `feat: dona configura regras do produto`

### Tarefa 5: Escolhas no pedido, WhatsApp e contrato

**Files:** Modify `adminApi.ts` (`SEL` e tipo ganham `details`), `PedidoAdmin.tsx`, `Pedido.tsx`, `Carrinho.tsx` (link de WhatsApp do erro), `src/features/contract/contract.ts`, `src/lib/checklist.ts`, `docs/FASE2.md`; Test `tests/unit/fase5.test.ts`

**Interfaces:** Consumes `details`.

- [ ] **Step 1: Teste:** `linhasContrato` com `details: '80 pessoas'` gera `1 x Buffet (80 pessoas) - R$ 7.800,00`; sem `details`, a linha fica como hoje. O checklist mantém separadas linhas do mesmo item com escolhas diferentes.
- [ ] **Step 2:** Rodar → FAIL
- [ ] **Step 3:** Mostrar `details` abaixo do nome em todas as telas, mensagens, contrato e agenda; documentar a migração 0008 em `docs/FASE2.md`.
- [ ] **Step 4:** `npm test && npm run build && npm run test:e2e -- --workers=1 --timeout=90000` → PASS
- [ ] **Step 5:** Commit `feat: escolhas aparecem no pedido e no contrato`

## Publicação (só com o ok do usuário)
1. Rodar `0008_opcoes.sql` no Supabase (o site atual continua funcionando com ela).
2. Merge em `master`, push e clique de redeploy no painel.laas.cloud.
3. Cadastrar as regras reais (buffet, salgados, bolo) com a cliente.
