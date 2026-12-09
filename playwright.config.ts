import { defineConfig } from '@playwright/test'

// Roda contra o site em modo demonstração (sem Supabase), então não toca em dados reais.
// Usa o Chrome já instalado (channel 'chrome'); se não houver, rode: npx playwright install chromium
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  retries: 0,
  reporter: 'list',
  use: { baseURL: 'http://127.0.0.1:5290', channel: 'chrome', locale: 'pt-BR' },
  projects: [
    { name: 'celular-360', use: { viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true } },
    { name: 'celular-390', use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
  ],
  webServer: {
    command: 'npx vite --port 5290 --host 127.0.0.1 --bypass-lock',
    url: 'http://127.0.0.1:5290',
    reuseExistingServer: false,
    env: { VITE_SUPABASE_URL: '', VITE_SUPABASE_ANON_KEY: '' },
  },
})
