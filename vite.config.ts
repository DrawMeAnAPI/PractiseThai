import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Progress is saved per address: keep the port fixed, or it seems to disappear.
const address = { host: 'localhost', port: 5199, strictPort: true }

export default defineConfig({ plugins: [react()], server: address, preview: address, test: { css: true } })
