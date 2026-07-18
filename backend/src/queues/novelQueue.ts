import { Queue } from 'bullmq';

const REDIS_URI = process.env.REDIS_URI || 'redis://localhost:6379';

// Pass the Redis URI string directly to BullMQ to avoid ioredis version
// conflicts between the top-level ioredis package and BullMQ's bundled ioredis.
export const novelQueue = new Queue('novel-generation', {
  connection: { host: 'localhost', port: 6379 },
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 5000,
    },
    removeOnComplete: true,
  },
});

console.log('[NovelQueue] BullMQ Queue initialized for "novel-generation"');

