const path = require('path');
const express = require('express');

// Import the compiled Express backend app
const backendApp = require('./backend/dist/index.js').default || require('./backend/dist/index.js');

const PORT = process.env.PORT || 5000;

// 1. Serve static production assets built by Vite into frontend/dist
backendApp.use(express.static(path.join(__dirname, 'frontend', 'dist')));

// 2. SPA Client Fallback: Any non-API route serves frontend/dist/index.html
backendApp.get('*', (req, res, next) => {
  // If the request is for an API endpoint or socket.io, let Express handle it
  if (req.path.startsWith('/api') || req.path.startsWith('/auth') || req.path.startsWith('/socket.io')) {
    return next();
  }
  res.sendFile(path.join(__dirname, 'frontend', 'dist', 'index.html'));
});

// Note: backend/src/index.ts already calls httpServer.listen(PORT),
// so requiring backend/dist/index.js automatically starts the HTTP & WebSocket server.
console.log('[Hostinger Root Launcher] Mounted static frontend and backend routes.');
