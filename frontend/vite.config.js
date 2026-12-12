import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, "/api" calls are proxied to the Express backend (default port 4000),
// so the browser never hits CORS issues and no URL is hard-coded.
export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:4000' } },
});
