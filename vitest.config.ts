import { defineConfig, mergeConfig } from 'vitest/config'
import base from './vite.config'

// Os testes do Playwright (tests/e2e) rodam com `npm run test:e2e`, não aqui.
export default mergeConfig(base, defineConfig({ test: { exclude: ['node_modules', 'dist', 'tests/e2e/**'] } }))
