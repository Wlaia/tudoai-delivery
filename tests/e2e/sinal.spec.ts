import { expect, test } from '@playwright/test'

test('pedido com buffet pede sinal fixo de R$ 500', async ({ page }) => {
  await page.goto('/item/i4')
  await page.getByLabel('Quantas pessoas?').fill('50')
  await page.getByRole('button', { name: 'Adicionar ao pedido' }).click()
  await page.goto('/carrinho')
  const sinal = page.getByText('Sinal após a aceitação')
  await expect(sinal).toBeVisible()
  await expect(sinal.locator('..')).toContainText('R$ 500,00')
})
