import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath } from 'node:url'
import pkg from './package.json' with { type: 'json' }
export default defineConfig({
  plugins: [react()],
  // versão mostrada no rodapé do painel; sobe no package.json a cada PR
  define: { __VERSAO__: JSON.stringify(pkg.version) },
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
})
