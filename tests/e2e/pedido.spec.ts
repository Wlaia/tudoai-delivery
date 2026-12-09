import { expect, test, type Page } from '@playwright/test'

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

test('cliente escolhe itens e envia a pré-reserva', async ({ page }) => {
  // ViaCEP simulado: o teste não depende da internet
  await page.route('https://viacep.com.br/**', (r) => r.fulfill({ json: { logradouro: 'Rua da Horta', bairro: 'Parque Mambucaba', localidade: 'Angra dos Reis', uf: 'RJ' } }))
  await page.goto('/')
  // menu hambúrguer → catálogo
  await page.getByRole('button', { name: 'Abrir menu' }).click()
  await page.getByRole('link', { name: 'Catálogo' }).click()
  await expect(page.getByRole('heading', { name: 'Catálogo' })).toBeVisible()

  // filtro por categoria pelo menu
  await page.getByRole('button', { name: /Categorias/ }).click()
  await page.getByRole('menuitem', { name: 'Brinquedos' }).click()
  await expect(page.getByText('Plataforma 360', { exact: false }).first()).toBeVisible()

  // item → adicionar ao pedido
  await page.getByText('Plataforma 360', { exact: false }).first().click()
  await page.getByRole('button', { name: 'Adicionar ao pedido' }).click()
  await expect(page.getByText('Adicionado!')).toBeVisible()
  await page.getByRole('link', { name: 'Ver meu pedido' }).click()
  await semRolagemLateral(page)

  // validação: enviar vazio mostra os erros e não segue
  await page.getByRole('button', { name: 'Enviar pré-reserva' }).click()
  await expect(page.getByText('Informe seu nome.')).toBeVisible()

  // preenche e envia
  const amanha = new Date(); amanha.setDate(amanha.getDate() + 30)
  const data = amanha.toISOString().slice(0, 10)
  await page.getByLabel('Seu nome').fill('Maria Teste')
  await page.getByLabel('WhatsApp').fill('24999990000')
  await page.getByLabel('Data do evento').fill(data)
  await page.getByLabel('CEP (preenche o endereço sozinho)').fill('23954000')
  await expect(page.getByText('Taxa de deslocamento:')).toBeVisible({ timeout: 10_000 })
  await expect(page.getByLabel('Endereço (rua, bairro e cidade)')).toHaveValue(/Rua da Horta/)
  await page.getByLabel('Número', { exact: true }).fill('10')
  await page.getByLabel('Ponto de referência / complemento (opcional)').fill('casa azul')
  await page.getByRole('button', { name: 'Enviar pré-reserva' }).click()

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
