import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  base: './', // relative paths so the build works on GitHub Pages under /red-harvest/
  server: { port: 5173 },
});
