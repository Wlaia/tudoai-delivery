import { expect, test } from '@playwright/test'

const ativa = '[data-testid=hero-fundo] img[data-ativa=true]'

test('o fundo do topo passa as fotos da galeria', async ({ page }) => {
  await page.clock.install()
  await page.goto('/')
  await expect(page.locator(ativa)).toHaveAttribute('src', /acai-tigela/)
  await page.clock.runFor(6500)
  await expect(page.locator(ativa)).toHaveAttribute('src', /hamburguer-artesanal/)
  await expect(page.getByRole('link', { name: 'Ver o catálogo' })).toBeVisible()
  const sobra = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  expect(sobra).toBeLessThanOrEqual(0)
})

test('quem pede menos movimento vê uma foto parada', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.clock.install()
  await page.goto('/')
  await expect(page.locator(ativa)).toHaveAttribute('src', /acai-tigela/)
  await page.clock.runFor(20000)
  await expect(page.locator(ativa)).toHaveAttribute('src', /acai-tigela/)
})
