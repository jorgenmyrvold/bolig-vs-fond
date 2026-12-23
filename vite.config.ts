import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

// Bare i produksjon: utviklingsserveren trenger inline-skript.
const contentSecurityPolicy: Plugin = {
  name: 'content-security-policy',
  apply: 'build',
  transformIndexHtml: () => [
    {
      tag: 'meta',
      attrs: {
        'http-equiv': 'Content-Security-Policy',
        content: "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'none'",
      },
      injectTo: 'head-prepend',
    },
  ],
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), contentSecurityPolicy],
  // Relative stier, siden GitHub Pages serverer fra /<repo-navn>/
  base: './',
})
