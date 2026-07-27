import { Queue } from 'bullmq';
import { getRedisOptions } from '../config/db';

export const novelQueue = new Queue('novel-generation', {
  connection: getRedisOptions(),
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
