import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Base path './' ensures the app works seamlessly on GitHub Pages subpaths
// (e.g., https://zidhaaann.github.io/nannu/) as well as custom domains.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    sourcemap: false,
    target: 'es2022',
  },
});
