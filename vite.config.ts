import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

/** Link previews need an absolute image address, which is only known at deploy time. */
function shareImage(): Plugin {
  return {
    name: 'share-image',
    transformIndexHtml() {
      const host = process.env.VERCEL_PROJECT_PRODUCTION_URL
      if (!host) return
      return [
        { tag: 'meta', attrs: { property: 'og:image', content: `https://${host}/og.jpg` } },
        { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' } },
      ]
    },
  }
}

export default defineConfig({
  plugins: [react(), shareImage()],
  build: { chunkSizeWarningLimit: 1500 },
})
