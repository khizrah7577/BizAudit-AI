import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// On Vercel the website and backend share one set of variables. Only these two public values reach the browser;
// never add SUPABASE_SERVICE_ROLE_KEY here.
for (const name of ['SUPABASE_URL', 'SUPABASE_ANON_KEY']) {
  const value = process.env[name]
  if (value) process.env[`VITE_${name}`] ??= value
}

export default defineConfig({ plugins: [react()], server: { port: 5173 } })
