import { expect, test } from '@playwright/test'

test('no celular as opções ficam uma por linha, fáceis de tocar', async ({ page }, info) => {
  test.skip(!info.project.name.startsWith('celular'))
  await page.goto('/item/i7')
  const opcoes = page.getByRole('group', { name: /Sabores/ }).locator('label')
  const caixas = await Promise.all((await opcoes.all()).map((l) => l.boundingBox()))
  expect(caixas.length).toBeGreaterThan(3)
  expect(new Set(caixas.map((c) => Math.round(c!.x))).size).toBe(1)
  for (const c of caixas) expect(c!.height).toBeGreaterThanOrEqual(52)
  await opcoes.first().click()
  await expect(opcoes.first().getByRole('checkbox')).toBeChecked()
})
