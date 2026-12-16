import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const proxyConfig = env.VITE_SUPABASE_URL
    ? {
        '/supabase': {
          target: env.VITE_SUPABASE_URL,
          changeOrigin: true,
          rewrite: (path: string) => path.replace(/^\/supabase/, ''),
        },
      }
    : undefined

  return {
    plugins: [react(), tailwindcss()],
    server: proxyConfig ? { proxy: proxyConfig } : undefined,
    preview: proxyConfig ? { proxy: proxyConfig } : undefined,
    build: {
      chunkSizeWarningLimit: 600,
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules')) {
              if (id.includes('xlsx')) {
                return 'vendor-xlsx'
              }
              if (id.includes('@supabase')) {
                return 'vendor-supabase'
              }
              if (id.includes('lucide-react')) {
                return 'vendor-icons'
              }
              if (
                id.includes('react-router') ||
                id.includes('react-dom') ||
                id.includes('react')
              ) {
                return 'vendor-react'
              }
            }
          },
        },
      },
    },
  }
})
