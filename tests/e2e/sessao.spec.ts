import { expect, test } from '@playwright/test'

test('entrar não deixa o PIN guardado no navegador', async ({ page }) => {
  await page.goto('/meus-pedidos')
  await page.getByRole('button', { name: 'Criar cadastro' }).first().click()
  await page.getByLabel('Seu nome').fill('Joao Silva')
  await page.getByLabel('WhatsApp (telefone)').fill('(24) 98888-7777')
  await page.getByLabel(/PIN/).fill('123456')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByRole('alert')).toContainText('fácil de adivinhar')
  await page.getByLabel(/PIN/).fill('482913')
  await page.locator('form button[type=submit]').click()
  await expect(page.getByRole('button', { name: 'Sair' })).toBeVisible()
  const guardado = await page.evaluate(() => localStorage.getItem('tudoai-cliente-tudoai'))
  expect(guardado).toContain('token')
  expect(guardado).not.toContain('482913')
  expect(guardado).not.toContain('"pin"')
})
