import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

const coreRoot = fileURLToPath(new URL('../core', import.meta.url))

export default defineConfig({
  base: './',
  plugins: [react()],
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version)
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: [{ find: /^@core/, replacement: coreRoot }]
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
    chunkSizeWarningLimit: 4096,
    assetsInlineLimit: 0
  }
})
