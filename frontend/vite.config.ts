import { defineConfig, createLogger } from 'vite';
import react from '@vitejs/plugin-react';

const logger = createLogger();
const originalInfo = logger.info;

let hasLoggedReady = false;

logger.info = (msg, options) => {
  if (msg.includes('ready in') || msg.includes('Local:')) {
    if (!hasLoggedReady) {
      hasLoggedReady = true;
      console.log('⚡ [Vite] Frontend dev server active on http://localhost:3000');
    }
    return;
  }
  if (msg.includes('Network:') || msg.includes('use --host') || msg.includes('shortcuts')) {
    return;
  }
  originalInfo(msg, options);
};

// https://vitejs.dev/config/
export default defineConfig({
  customLogger: logger,
  clearScreen: false,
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
