const express = require('express');

// Import the compiled Express backend app
const backendApp = require('./backend/dist/index.js').default || require('./backend/dist/index.js');

const PORT = process.env.PORT || 5000;

// Root API Status Endpoint for Hostinger Pure Backend Server
backendApp.get('/', (req, res) => {
  res.json({
    status: 'online',
    service: 'NovelForge Dedicated AI API Backend',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/auth',
      projects: '/api/projects'
    }
  });
});

console.log('[Hostinger API Launcher] Mounted pure backend API routes.');
