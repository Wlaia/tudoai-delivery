import { expect, test } from '@playwright/test'

// a loja recusa pedido fora do horário: os testes rodam sempre ao meio-dia de hoje
test.beforeEach(({ page }) => page.clock.setFixedTime(new Date(`${new Date().toISOString().slice(0, 10)}T12:00:00-03:00`)))

test('pedido com buffet pede sinal fixo de R$ 500', async ({ page }) => {
  await page.goto('/item/i4')
  await page.getByLabel('Quantas pessoas?').fill('50')
  await page.getByRole('button', { name: 'Adicionar ao pedido' }).click()
  await page.goto('/carrinho')
  const sinal = page.getByText('Sinal após a aceitação')
  await expect(sinal).toBeVisible()
  await expect(sinal.locator('..')).toContainText('R$ 500,00')
})
