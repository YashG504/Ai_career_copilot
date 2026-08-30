import { Queue } from 'bullmq';
import { createRedisConnection } from '../config/redis';
import { AIJobPayload } from '../types/aiJob';

export const AI_QUEUE_NAME = 'ai-analysis';

/**
 * Singleton BullMQ queue for all AI analysis jobs.
 * Using a single queue with typed job payloads (discriminated union on `type`)
 * instead of multiple queues. Reasons:
 *   1. All jobs share the same Gemini API concurrency limit.
 *   2. Simpler operational model — one queue to monitor.
 *   3. Worker can still route by job.data.type internally.
 */
let _queue: Queue<AIJobPayload> | null = null;

export function getAIQueue(): Queue<AIJobPayload> {
  if (!_queue) {
    _queue = new Queue<AIJobPayload>(AI_QUEUE_NAME, {
      connection: createRedisConnection(),
      defaultJobOptions: {
        attempts: 3,
        backoff: {
          type: 'exponential',
          delay: 2000, // 2s, 4s, 8s
        },
        removeOnComplete: { age: 24 * 3600 }, // keep completed jobs in Redis for 24h
        removeOnFail: { age: 7 * 24 * 3600 },  // keep failed jobs for 7d
      },
    });
  }
  return _queue;
}
