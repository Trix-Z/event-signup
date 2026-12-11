import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY are set by `amplify local run`
// and by every Amplify deployment; both are safe to ship to the browser.
export default defineConfig({
  plugins: [react()],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(process.env.AMPLIFY_BACKEND_URL ?? ''),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''),
  },
  build: { target: 'es2022' },
})
