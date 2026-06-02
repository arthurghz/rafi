import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import tsconfigPaths from 'vite-tsconfig-paths';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react(), tailwindcss(), tsconfigPaths()],
  resolve: {
    alias: {
      '@': resolve(root, 'src'),
      // Consume the contract straight from source — no separate build step for the web app.
      '@rafi/contracts': resolve(root, '../../packages/contracts/src/index.ts'),
    },
  },
  server: { host: true, port: 5173 },
});
