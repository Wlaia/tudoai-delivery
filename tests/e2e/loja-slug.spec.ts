import { expect, test } from '@playwright/test'

test('dentro de /l/<loja> os links do item e do pedido não saem da loja', async ({ page }) => {
  await page.goto('/l/bar-teste/item/i7')
  await expect(page.getByRole('link', { name: '← Catálogo' })).toHaveAttribute('href', '/l/bar-teste/catalogo')

  await page.goto('/l/bar-teste/item/nao-existe')
  await expect(page.getByRole('link', { name: 'Ver catálogo' })).toHaveAttribute('href', '/l/bar-teste/catalogo')

  await page.goto('/l/bar-teste/pedido/nao-existe')
  await expect(page.getByRole('link', { name: 'volte ao início' })).toHaveAttribute('href', '/l/bar-teste')
})

test('depois de adicionar, "Ver meu pedido" continua na loja', async ({ page }) => {
  await page.goto('/l/bar-teste/item/i7')
  await page.getByRole('button', { name: /Média/ }).click()
  await page.getByRole('button', { name: /Adicionar/ }).click()
  await expect(page.getByRole('link', { name: 'Ver meu pedido' })).toHaveAttribute('href', '/l/bar-teste/carrinho')
})
