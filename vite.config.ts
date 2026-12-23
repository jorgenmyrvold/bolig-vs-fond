import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Relative stier, siden GitHub Pages serverer fra /<repo-navn>/
  base: './',
})
