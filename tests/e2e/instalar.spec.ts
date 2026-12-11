import { expect, test } from '@playwright/test'

test.use({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1' })

test('painel pede para instalar o aplicativo e o aviso pode ser fechado', async ({ page }) => {
  await page.goto('/admin')
  const aviso = page.getByRole('dialog', { name: 'Instale o painel no celular' })
  await expect(aviso).toBeVisible()
  await expect(aviso).toContainText('Adicionar à Tela de Início')
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/admin.webmanifest')
  await aviso.getByRole('button', { name: 'Agora não' }).click()
  await expect(aviso).toBeHidden()
})

test('site do cliente não mostra aviso de instalação', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('heading', { name: 'O que você quer hoje?' }).waitFor()
  await page.waitForTimeout(2500)
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.locator('link[rel="manifest"]')).toHaveAttribute('href', '/manifest.webmanifest')
})
