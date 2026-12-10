import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'

const pkg = JSON.parse(readFileSync(new URL('package.json', import.meta.url), 'utf8')) as { version: string }

export default defineConfig({
  define: { __VERSION__: JSON.stringify(pkg.version) },
  build: {
    // A Node build. Dependencies stay external and come from npm.
    ssr: 'src/bin.ts',
    target: 'node22',
    outDir: 'dist',
    rollupOptions: {
      output: { entryFileNames: 'bin.js', banner: '#!/usr/bin/env node' },
    },
  },
})
