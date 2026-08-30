import IORedis from 'ioredis';

/**
 * Redis connection factory.
 * BullMQ requires raw IORedis instances (not ioredis clusters).
 * We create a new connection per consumer (Queue, Worker, QueueEvents)
 * because BullMQ documentation explicitly requires separate connections.
 */
export function createRedisConnection(): IORedis {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';
  return new IORedis(redisUrl, {
    maxRetriesPerRequest: null, // Required by BullMQ
    enableReadyCheck: false,
  });
}
