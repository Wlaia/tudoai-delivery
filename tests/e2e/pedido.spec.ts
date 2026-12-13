import { expect, test, type Page } from '@playwright/test'

// a loja recusa pedido fora do horário: os testes rodam sempre ao meio-dia de hoje
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00-03:00`)))

/** A página não pode ter rolagem horizontal (cortaria conteúdo no celular). */
const semRolagemLateral = async (page: Page) => {
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra, 'rolagem horizontal').toBeLessThanOrEqual(0)
}

test('telas principais cabem na largura do celular', async ({ page }) => {
  for (const rota of ['/', '/catalogo', '/pacotes', '/carrinho']) {
    await page.goto(rota)
    await expect(page.locator('main')).toBeVisible()
    await semRolagemLateral(page)
  }
})

test('cliente escolhe itens e envia a pedido', async ({ page }) => {
  // ViaCEP simulado: o teste não depende da internet
  await page.route('https://viacep.com.br/**', (r) => r.fulfill({ json: { logradouro: 'Rua da Horta', bairro: 'Parque Mambucaba', localidade: 'Angra dos Reis', uf: 'RJ' } }))
  await page.goto('/')
  // menu hambúrguer → catálogo
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await page.getByRole('link', { name: 'Catálogo', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible()

  // filtro por categoria pelo chip
  await page.getByRole('button', { name: 'Brinquedos' }).click()
  await expect(page.getByText('Plataforma 360', { exact: false }).first()).toBeVisible()

  // item → adicionar ao pedido
  await page.getByText('Plataforma 360', { exact: false }).first().click()
  await page.getByRole('button', { name: 'Adicionar ao pedido' }).click()
  await expect(page.getByText('Adicionado!')).toBeVisible()
  await page.getByRole('link', { name: 'Ver meu pedido' }).click()
  await semRolagemLateral(page)

  // validação: enviar vazio mostra os erros e não segue
  await page.getByRole('button', { name: 'Enviar pedido' }).click()
  await expect(page.getByText('Informe seu nome.')).toBeVisible()

  // preenche e envia
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 30)
  const data = amanha.toISOString().slice(0, 10)
  await page.getByLabel('Seu nome').fill('Maria Teste')
  await page.getByLabel('WhatsApp').fill('24999990000')
  await page.getByLabel('Data da entrega').fill(data)
  await page.getByLabel('CEP (preenche o endereço sozinho)').fill('23954000')
  await expect(page.getByText('Taxa de entrega:')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel('Endereço (rua, bairro e cidade)')).toHaveValue(/Rua da Horta/)
  await page.getByLabel('Número', { exact: true }).fill('10')
  await page.getByLabel('Ponto de referência / complemento (opcional)').fill('casa azul')
  await page.getByRole('button', { name: 'Enviar pedido' }).click()

  await expect(page).toHaveURL(/\/pedido\//)
  await expect(page.getByText('Olá, Maria!')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Copiar link do pedido' })).toBeVisible()
  await expect(page.getByRole('link', { name: /Enviar meu pedido para a loja/ })).toBeVisible()
  await semRolagemLateral(page)

  // Fechou a página? O pedido fica salvo no aparelho e o aviso leva de volta a ele.
  await page.goto('/catalogo')
  await page.getByRole('link', { name: /Acompanhar meu pedido/ }).click()
  await expect(page).toHaveURL(/\/pedido\//)
  await expect(page.getByText('Olá, Maria!')).toBeVisible()
})

test('painel exige login', async ({ page }) => {
  await page.goto('/admin')
  await expect(page.locator('body')).toContainText(/Supabase|Entrar|configurad/i)
})

test('buffet: o preço acompanha o número de pessoas', async ({ page }) => {
  await page.goto('/item/i4')
  const adicionar = page.getByRole('button', { name: 'Adicionar ao pedido' })
  await page.getByLabel('Quantas pessoas?').fill('10')
  await expect(adicionar).toBeDisabled()
  await page.getByLabel('Quantas pessoas?').fill('80')
  await expect(page.getByText('R$ 7.800,00').first()).toBeVisible()
  await semRolagemLateral(page)
  await adicionar.click()
  await page.getByRole('link', { name: 'Ver meu pedido' }).click()
  await expect(page.getByText('80 pessoas', { exact: true })).toBeVisible()
  await expect(page.getByLabel('Número de pessoas (opcional)')).toHaveValue('80')
})

test('salgados: sabores obrigatórios, e cada combinação é uma linha', async ({ page }) => {
  await page.goto('/item/i7')
  const adicionar = page.getByRole('button', { name: 'Adicionar ao pedido' })
  await expect(adicionar).toBeDisabled()
  await page.getByLabel('Coxinha').check()
  await page.getByLabel('Kibe').check()
  await adicionar.click()
  await page.getByLabel('Kibe').uncheck()
  await adicionar.click()
  await semRolagemLateral(page)
  await page.getByRole('link', { name: 'Ver meu pedido' }).click()
  await expect(page.getByText('Sabores: Coxinha, Kibe')).toBeVisible()
  await expect(page.getByText('Sabores: Coxinha', { exact: true })).toBeVisible()
})

test('carrinho antigo, sem escolhas, pede para refazer o item', async ({ page }) => {
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(e.message))
  await page.addInitScript(() => localStorage.setItem('bmq-carrinho', JSON.stringify([{ kind: 'item', id: 'i7', name: 'Salgados', price: 100, qty: 1 }])))
  await page.goto('/carrinho')
  await expect(page.getByText('Remova o item e adicione de novo', { exact: false })).toBeVisible()
  await page.getByRole('button', { name: 'Remover Salgados' }).click()
  await expect(page.getByText('Seu pedido está vazio.', { exact: false })).toBeVisible()
  expect(erros).toEqual([])
})

test('o aviso de divisão por igual só aparece onde a quantidade é dividida', async ({ page }) => {
  await page.goto('/item/i7')
  await expect(page.getByText('dividida por igual', { exact: false })).toBeVisible()
  await page.goto('/item/i6')
  await expect(page.getByText('Recheio', { exact: false }).first()).toBeVisible()
  await expect(page.getByText('dividida por igual', { exact: false })).toHaveCount(0)
})

test('bolo: o topo soma R$ 35 ao tamanho', async ({ page }) => {
  await page.goto('/item/i6')
  await page.getByRole('button', { name: /2 kg/ }).click()
  await page.getByLabel('Chocolate').check()
  await page.getByLabel('Ninho').check()
  await page.getByLabel(/Topo de bolo/).check()
  await expect(page.getByText('R$ 205,00')).toBeVisible()
  await semRolagemLateral(page)
})

test('capa da categoria aparece na página inicial', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: 'Doces e Bolos' }).locator('img')).toHaveAttribute('src', '/fotos/brigadeiros.jpg')
  await semRolagemLateral(page)
})

test('itens em destaque aparecem na página inicial', async ({ page }) => {
  await page.goto('/')
  const destaques = page.getByRole('region', { name: 'Destaques' })
  await expect(destaques.locator('article')).toHaveCount(2)
  await destaques.getByRole('link', { name: /Plataforma 360/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: /Plataforma 360/ })).toBeVisible()
})

test('galeria mostra só fotos de verdade', async ({ page }) => {
  await page.goto('/')
  const galeria = page.getByRole('region', { name: 'Galeria' })
  await expect(galeria.locator('img')).toHaveCount(4)
  await expect(galeria.getByText('🎈')).toHaveCount(0)
  await semRolagemLateral(page)
})

test('acompanhamento do pedido mostra a barra de progresso', async ({ page }) => {
  await page.goto('/')
  const pedido = (status: string) => ({ token: 't1', status, event_date: '2026-12-25', event_time: '18:00', address: 'Rua A', total: 350, delivery_fee: 0, deposit_amount: 105, deposit_paid: false, decline_reason: null, customer_name: 'Teste', items: [] })
  const barra = page.getByRole('progressbar', { name: 'Etapas do pedido' })
  for (const [status, texto] of [['aguardando_sinal', 'Passo 2 de 4: Sinal'], ['confirmado', 'Passo 3 de 4: Confirmado']]) {
    await page.evaluate((v) => localStorage.setItem('demo-booking-t1', JSON.stringify(v)), pedido(status))
    await page.goto('/pedido/t1')
    await expect(barra).toHaveAttribute('aria-valuetext', texto)
    await semRolagemLateral(page)
  }
})

test('festa para logo pede o valor total', async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.setItem('demo-booking-t2', JSON.stringify({ token: 't2', status: 'aguardando_sinal', event_date: '2026-12-25', event_time: '18:00', address: 'Rua A', total: 350, delivery_fee: 0, deposit_amount: 350, deposit_paid: false, decline_reason: null, customer_name: 'Teste', items: [] })))
  await page.goto('/pedido/t2')
  await expect(page.getByRole('heading', { name: /Pagar o valor total: R\$\s350,00/ })).toBeVisible()
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuetext', 'Passo 2 de 4: Pagamento')
  await expect(page.getByText(/sinal/i)).toHaveCount(0)
})

test('carrinho: data de amanhã mostra o valor total, não o sinal', async ({ page }) => {
  await page.goto('/catalogo')
  await page.getByText('Plataforma 360', { exact: false }).first().click()
  await page.getByRole('button', { name: 'Adicionar ao pedido' }).click()
  await page.getByRole('link', { name: 'Ver meu pedido' }).click()
  const emDias = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
  const resumo = page.locator('form dl')
  await page.getByLabel('Data da entrega').fill(emDias(30))
  await expect(resumo).toContainText('Sinal (')
  await page.getByLabel('Data da entrega').fill(emDias(1))
  await expect(resumo).toContainText('Pagamento total após a aceitação')
  await expect(resumo).not.toContainText('Sinal')
  await expect(page.getByText('o sinal for pago')).toHaveCount(0)
})
