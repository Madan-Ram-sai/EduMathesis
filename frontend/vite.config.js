import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    allowedHosts: [
      "dark-mood-home--5coqhohx.cluster-6.preview.emergentcf.cloud",
    ],
  },
})
