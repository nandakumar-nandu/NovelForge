import mongoose from 'mongoose';
import Redis from 'ioredis';
import dotenv from 'dotenv';

dotenv.config();

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/novelforge';
const REDIS_URI = process.env.REDIS_URL || process.env.REDIS_URI || 'redis://localhost:6379';

export function getRedisOptions() {
  try {
    const parsed = new URL(REDIS_URI);
    return {
      host: parsed.hostname || '127.0.0.1',
      port: parseInt(parsed.port || '6379', 10),
      username: parsed.username || undefined,
      password: parsed.password || undefined,
    };
  } catch (e) {
    return { host: '127.0.0.1', port: 6379 };
  }
}

let redisClient: Redis | null = null;
let isMongoConnected = false;
let isRedisConnected = false;

export async function connectMongoDB() {
  try {
    mongoose.connection.on('connected', () => {
      console.log('MongoDB connected successfully');
      isMongoConnected = true;
    });

    mongoose.connection.on('error', (err) => {
      console.error('MongoDB connection error:', err.message);
      isMongoConnected = false;
    });

    mongoose.connection.on('disconnected', () => {
      console.log('MongoDB disconnected');
      isMongoConnected = false;
    });

    await mongoose.connect(MONGODB_URI);
  } catch (error: any) {
    console.error('Failed to connect to MongoDB:', error.message || error);
    isMongoConnected = false;
  }
}

export function connectRedis() {
  try {
    redisClient = new Redis(REDIS_URI, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy(times) {
        if (times > 3) {
          console.warn('Redis reconnection attempts exceeded. Stopping retries.');
          return null; // Stop retrying
        }
        return Math.min(times * 100, 2000);
      }
    });

    redisClient.on('connect', () => {
      console.log('Redis connected successfully');
      isRedisConnected = true;
    });

    redisClient.on('error', (err) => {
      console.error('Redis connection error:', err.message);
      isRedisConnected = false;
    });

    redisClient.on('end', () => {
      console.log('Redis connection closed');
      isRedisConnected = false;
    });

    // Initiate connect async
    redisClient.connect().catch((err) => {
      console.error('Initial Redis connection failed:', err.message);
    });
  } catch (error: any) {
    console.error('Failed to create Redis client:', error.message || error);
    isRedisConnected = false;
  }
  return redisClient;
}

export function getDbStatus() {
  const readyStateMap: Record<number, string> = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
    99: 'uninitialized'
  };

  return {
    mongodb: {
      connected: mongoose.connection.readyState === 1,
      status: readyStateMap[mongoose.connection.readyState] || 'unknown'
    },
    redis: {
      connected: isRedisConnected && (redisClient?.status === 'ready' || redisClient?.status === 'connect'),
      status: redisClient ? redisClient.status : 'disconnected'
    }
  };
}

export { redisClient };
