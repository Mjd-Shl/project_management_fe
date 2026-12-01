import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { rmSync } from 'node:fs'
import { resolve } from 'node:path'

export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'exclude-msw-worker-from-build',
    apply: 'build',
    writeBundle(options) {
      if (options.dir) rmSync(resolve(options.dir, 'mockServiceWorker.js'), { force: true })
    },
  }],
})
