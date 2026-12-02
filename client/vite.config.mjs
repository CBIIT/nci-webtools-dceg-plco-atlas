import { defineConfig, transformWithOxc } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: './',
  plugins: [
    {
      // The existing client uses JSX in .js source and test files.
      name: 'client-jsx',
      enforce: 'pre',
      transform(code, id) {
        if (/\/src\/.*\.js$/.test(id)) {
          return transformWithOxc(code, id, { lang: 'jsx', jsx: { runtime: 'automatic' } });
        }
      }
    },
    react()
  ],
  optimizeDeps: { rolldownOptions: { moduleTypes: { '.js': 'jsx' } } },
  server: {
    port: 3000,
    strictPort: true,
    proxy: { '/web': 'http://localhost:9000', '/api': 'http://localhost:9000' }
  },
  build: { outDir: 'build' },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/setupTests.js'],
    reporters: ['default', 'junit'],
    outputFile: { junit: './junit.xml' }
  }
});
