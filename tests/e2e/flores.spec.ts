import { expect, test } from '@playwright/test'

test('flores da logo flutuam no fundo do site sem atrapalhar', async ({ page }) => {
  for (const rota of ['/', '/catalogo']) {
    await page.goto(rota)
    const fundo = page.getByTestId('fundo-flores')
    await expect(fundo).toHaveAttribute('aria-hidden', 'true')
    await expect(fundo).toHaveCSS('pointer-events', 'none')
    await expect(fundo.locator('> span')).toHaveCount(10)
    const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(sobra).toBeLessThanOrEqual(0)
  }
  await page.goto('/admin')
  await expect(page.getByText('Desenvolvido por:')).toBeVisible()
  await expect(page.getByTestId('fundo-flores')).toHaveCount(0)
})
