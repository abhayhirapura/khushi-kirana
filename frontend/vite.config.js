import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const target = process.env.BACKEND_URL || 'http://localhost:5001';

export default defineConfig({
  plugins: [react()],
  server: {
    port: Number(process.env.PORT) || 5173,
    proxy: {
      '/api': { target, changeOrigin: true },
      '/images': { target, changeOrigin: true },
      '/uploads': { target, changeOrigin: true },
      '/downloads': { target, changeOrigin: true }
    }
  }
});
