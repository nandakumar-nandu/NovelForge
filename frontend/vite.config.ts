import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api': {
        target: 'http://localhost:5000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            if (res && 'writeHead' in res && !res.headersSent) {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ status: 'starting', message: 'Backend server is initializing...' }));
            }
          });
        },
      },
      '/socket.io': {
        target: 'ws://localhost:5000',
        ws: true,
        configure: (proxy) => {
          proxy.on('error', () => {
            // Silently handle WebSocket proxy errors during backend startup/restarts
          });
        },
      },
    },
  },
});
