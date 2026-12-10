import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

export default defineConfig(({ command }) => ({
  // The dev server serves the converted fixtures as static files. Run
  // `pnpm fixtures` first. A build leaves them out because they are too big.
  publicDir: command === 'serve' ? fileURLToPath(new URL('../../fixtures/data', import.meta.url)) : false,
  resolve: {
    // Use the library source directly so changes show up without a build.
    alias: { 'termite-orderflow': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)) },
  },
}))
