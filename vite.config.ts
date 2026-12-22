import babel from '@rolldown/plugin-babel'
import tailwindcss from '@tailwindcss/vite'
import react, { reactCompilerPreset } from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'
import { securityHeaders } from './security-headers.ts'

export default defineConfig(({ mode }) => ({
  base: '/',
  plugins: [
    react(),
    // Not under Vitest: the compiler's memo-cache branches would count against the coverage gate.
    // Playwright tests the compiled build.
    mode !== 'test' && babel({ presets: [reactCompilerPreset()] }),
    tailwindcss(),
  ],
  // The dev server sends no CSP: HMR injects inline styles (docs/deployment.md).
  preview: { headers: securityHeaders },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
    setupFiles: ['src/test/setup.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.{ts,tsx}'],
      exclude: [
        'src/main.tsx',
        'src/routes.ts',
        'src/**/*.d.ts',
        'src/**/*.test.{ts,tsx}',
        'src/test/**',
      ],
      // The file is what CI puts in its job summary.
      reporter: ['text', 'text-summary', ['text-summary', { file: 'summary.txt' }]],
      thresholds: { statements: 80, branches: 80, functions: 80, lines: 80 },
    },
  },
}))
