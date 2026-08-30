import { Response } from 'express';
import { QueueEvents } from 'bullmq';
import { AI_QUEUE_NAME } from '../queues/aiQueue';
import { createRedisConnection } from '../config/redis';
import AIJob from '../models/AIJob';

// Map to store connected clients by userId
const clients = new Map<string, Set<Response>>();

// Initialize QueueEvents singleton
let queueEvents: QueueEvents | null = null;

export function initSSE() {
  if (queueEvents) return;

  queueEvents = new QueueEvents(AI_QUEUE_NAME, {
    connection: createRedisConnection(),
  });

  // When a job progresses or completes/fails, BullMQ emits events.
  // We will listen to these and fetch the updated AIJob from MongoDB to broadcast.
  
  const broadcastJobUpdate = async (bullJobId: string) => {
    try {
      // Find the job in MongoDB by looking for the one that has this bullJobId?
      // Wait, our AIJob _id is what we return to the user.
      // But BullMQ jobId is just string. Let's assume BullMQ jobId = AIJob _id.
      // In enqueueAIJob, we did: 
      // const job = await queue.add(type, payload, { jobId: aiJob._id.toString(), ... });
      // Yes! So bullJobId === AIJob _id.
      
      const job = await AIJob.findById(bullJobId);
      if (!job) return;

      const userId = job.user.toString();
      const userClients = clients.get(userId);
      if (!userClients || userClients.size === 0) return;

      const payload = JSON.stringify({
        jobId: job._id,
        status: job.status,
        progress: job.progress,
        result: job.result,
        error: job.error,
        type: job.type,
      });

      userClients.forEach((res) => {
        res.write(`data: ${payload}\n\n`);
      });
    } catch (error) {
      console.error('SSE Broadcast error:', error);
    }
  };

  queueEvents.on('active', ({ jobId }) => broadcastJobUpdate(jobId));
  queueEvents.on('progress', ({ jobId }) => broadcastJobUpdate(jobId));
  queueEvents.on('completed', ({ jobId }) => broadcastJobUpdate(jobId));
  queueEvents.on('failed', ({ jobId }) => broadcastJobUpdate(jobId));
}

export function addSSEClient(userId: string, res: Response) {
  if (!clients.has(userId)) {
    clients.set(userId, new Set());
  }
  clients.get(userId)!.add(res);

  // Send initial ping to establish connection
  res.write('event: connected\ndata: "connected"\n\n');

  res.on('close', () => {
    clients.get(userId)?.delete(res);
    if (clients.get(userId)?.size === 0) {
      clients.delete(userId);
    }
  });
}
