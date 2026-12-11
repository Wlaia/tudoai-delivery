import { expect, test } from '@playwright/test'

test('site carrega sem estourar a largura da tela', async ({ page }) => {
  for (const rota of ['/', '/catalogo']) {
    await page.goto(rota)
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra).toBeLessThanOrEqual(0)
  }
  await page.goto('/admin')
  await expect(page.getByText('Desenvolvido por:')).toBeVisible()
})
