import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  // Netlify serves the app from the site root. The old
  // '/AgileGamifAI/' base was for GitHub Pages and made the built
  // index.html request assets under a path that does not exist here.
  base: '/',
  plugins: [react()],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
