import { defineConfig } from 'vite'

// Builds /vitals.js next to the website, as one classic script that other sites can load.
export default defineConfig({
  publicDir: false,
  build: { emptyOutDir: false, lib: { entry: 'src/vitals.ts', name: 'BizAuditVitals', formats: ['iife'], fileName: () => 'vitals.js' } },
})
