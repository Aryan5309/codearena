import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv } from 'vite'
import { validateApiBaseUrl } from './src/utils/apiConfig.js'

function requireProdApiUrlPlugin() {
  return {
    name: 'require-prod-api-base-url',
    configResolved(config) {
      if (config.command !== 'build' || config.mode !== 'production') {
        return
      }
      const env = loadEnv(config.mode, config.root, 'VITE_')
      validateApiBaseUrl(env.VITE_API_BASE_URL ?? process.env.VITE_API_BASE_URL)
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), requireProdApiUrlPlugin()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@codemirror') || id.includes('node_modules/@uiw/react-codemirror') || id.includes('node_modules/@lezer')) {
            return 'codemirror-vendor';
          }
          if (id.includes('node_modules/three') || id.includes('node_modules/@react-three')) {
            return 'three-vendor';
          }
          if (id.includes('node_modules/react') || id.includes('node_modules/react-dom') || id.includes('node_modules/react-router')) {
            return 'react-vendor';
          }
        },
      },
    },
  },
})
