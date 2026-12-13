import { expect, test, type Page } from '@playwright/test'

const sacola = async (page: Page, hora: string) => {
  await page.clock.setFixedTime(new Date(`2026-12-13T${hora}:00-03:00`))
  await page.goto('/item/i7')
  await page.getByRole('button', { name: /Média/ }).click()
  await page.getByRole('button', { name: /Adicionar/ }).click()
  await page.goto('/carrinho')
}

test('de madrugada a loja aparece fechada e não deixa enviar', async ({ page }) => {
  await sacola(page, '02:41')
  await expect(page.getByRole('banner')).toContainText('Fechado')
  await expect(page.getByText('A loja está fechada agora')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Loja fechada' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Enviar pedido' })).toHaveCount(0)
})

test('no horário de funcionamento dá para enviar', async ({ page }) => {
  await sacola(page, '12:00')
  await expect(page.getByRole('banner')).toContainText('Aberto agora')
  await expect(page.getByRole('button', { name: 'Enviar pedido' })).toBeEnabled()
})
