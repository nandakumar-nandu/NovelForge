import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { connectMongoDB, connectRedis, getDbStatus } from './config/db';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

// Basic GET /health endpoint
app.get('/health', (req, res) => {
  const dbStatus = getDbStatus();
  
  // We consider it healthy if we can serve API requests, but degraded if MongoDB or Redis is down.
  const isDegraded = !dbStatus.mongodb.connected || !dbStatus.redis.connected;
  
  res.status(isDegraded ? 200 : 200).json({
    status: isDegraded ? 'DEGRADED' : 'OK',
    timestamp: new Date().toISOString(),
    services: {
      backend: 'OK',
      ...dbStatus
    }
  });
});

async function startServer() {
  console.log('Connecting to databases in background...');
  connectMongoDB().catch((err) => {
    console.error('MongoDB async connection failed:', err);
  });
  connectRedis();

  app.listen(PORT, () => {
    console.log(`[NovelForge Server] Listening on port ${PORT}`);
    console.log(`Health check available at http://localhost:${PORT}/health`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
});
export default app;
