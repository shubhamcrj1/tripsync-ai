import { defineConfig } from 'vite';
import react from '@tailwindcss/vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY || 'http://localhost:8081',
        changeOrigin: true,
      },
      '/ws': {
        target: process.env.VITE_WS_PROXY || 'ws://localhost:8081',
        ws: true,
      },
      '/oauth2': {
        target: process.env.VITE_API_PROXY || 'http://localhost:8081',
        changeOrigin: true,
      },
      '/login/oauth2': {
        target: process.env.VITE_API_PROXY || 'http://localhost:8081',
        changeOrigin: true,
      },
    },
  },
});
