import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  build: { outDir: 'dist/client' },
  server: { proxy: { '/api': 'http://127.0.0.1:8080' } },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      include: [
        'src/server/{app,config,extraction,cap,verification,source,features/check-message}.ts',
        'src/client/{briefing,check-api}.ts',
        'src/shared/{dates,districts}.ts',
      ],
      reporter: ['text', 'lcov'],
      thresholds: { lines: 95, branches: 90, functions: 95, statements: 95 },
    },
  },
});
