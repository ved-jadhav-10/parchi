/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  worker: { format: 'es' },
  // Several suites index the 32k brands; in parallel they can pass the 5 s default on a busy machine.
  test: { include: ['src/**/*.test.{ts,tsx}'], testTimeout: 20000, hookTimeout: 20000 },
})
