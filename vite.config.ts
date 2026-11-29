import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Relative Pfade, damit die App unter https://<nutzer>.github.io/<repo>/ läuft
export default defineConfig({
  base: './',
  plugins: [react()],
})
