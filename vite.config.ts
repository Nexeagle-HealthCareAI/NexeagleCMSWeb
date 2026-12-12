import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * The page's security policy (index.html) lets scripts and frames come only from the CMS itself. The
 * document editor (ONLYOFFICE, VITE_OFFICE_URL) runs at its own address, so that address is added at
 * build time. Unset or not a web address: nothing is added and Docs keeps its own previews.
 */
function officeOrigin(url: string | undefined): string {
  if (!url) return ''
  try {
    const u = new URL(url)
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.origin : ''
  } catch {
    return ''
  }
}

function officePolicy(origin: string): Plugin {
  return {
    name: 'office-origin-in-policy',
    transformIndexHtml: html => html.replace(/%OFFICE_ORIGIN%/g, origin),
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react(), officePolicy(officeOrigin(env.VITE_OFFICE_URL || process.env.VITE_OFFICE_URL))],
  }
})
