import { expect, test } from '@playwright/test'

test('o rodapé do site e do painel leva para a SnapPage', async ({ page }) => {
  for (const rota of ['/', '/catalogo', '/pacotes', '/carrinho', '/admin']) {
    await page.goto(rota)
    await expect(page.getByText('Desenvolvido por:')).toBeVisible()
    await expect(page.getByRole('link', { name: 'SnapPage' })).toHaveAttribute('href', 'https://www.snappage.com.br')
  }
})
