import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/client' },
  server: { proxy: { '/api': 'http://127.0.0.1:8080' } },
  test: {
    include: ['tests/**/*.test.{ts,tsx}'],
    coverage: {
      include: [
        'src/server/{app,config}.ts',
        'src/server/adapters/*.ts',
        'src/server/features/{check-message,verification}.ts',
        'src/client/{briefing,check-api}.ts',
        'src/client/hooks/use-check.ts',
        'src/client/components/{results,check-placeholder,message-form,error-boundary}.tsx',
        'src/shared/{dates,districts}.ts',
      ],
      reporter: ['text', 'lcov'],
      thresholds: { lines: 95, branches: 90, functions: 95, statements: 95 },
    },
  },
});
