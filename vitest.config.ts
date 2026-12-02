import { defineConfig } from 'vitest/config'

// Só os testes do projeto. Sem isto, o Vitest apanha também specs de skills em .claude/skills/ (precisam de Playwright).
export default defineConfig({ test: { include: ['tests/**/*.test.ts'] } })
