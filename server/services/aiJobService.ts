import { getAIQueue } from '../queues/aiQueue';
import AIJob from '../models/AIJob';
import { AIJobPayload, AIJobType, AI_JOB_STATUSES } from '../types/aiJob';
import { AppError } from '../utils/AppError';

interface EnqueueOptions {
  userId: string;
  type: AIJobType;
  payload: Omit<AIJobPayload, 'userId' | 'aiJobId' | 'type'>;
  /** Optional idempotency key. If provided and a QUEUED/PROCESSING job
   *  with the same key exists, we return that job instead of creating a new one. */
  idempotencyKey?: string;
}

interface EnqueueResult {
  aiJob: InstanceType<typeof AIJob>;
  isExisting: boolean;
}

/**
 * Central service for enqueuing AI jobs.
 * Handles idempotency, MongoDB persistence, and BullMQ submission.
 */
export async function enqueueAIJob(options: EnqueueOptions): Promise<EnqueueResult> {
  const { userId, type, payload, idempotencyKey } = options;

  // ─── Idempotency Check ────────────────────────────────────────────────────────
  // Strategy: If the caller provides an idempotency key, we check if a job with
  // that key already exists and is still active (QUEUED or PROCESSING).
  // If so, we return the existing job — no duplicate work.
  // Why not hash-based dedup? Because the same user might legitimately re-analyze
  // a resume after editing it. Idempotency keys are request-scoped, not data-scoped.
  if (idempotencyKey) {
    const existing = await AIJob.findOne({
      user: userId,
      idempotencyKey,
      status: { $in: [AI_JOB_STATUSES.QUEUED, AI_JOB_STATUSES.PROCESSING] },
    });

    if (existing) {
      return { aiJob: existing, isExisting: true };
    }
  }

  // ─── Create Persistent Record ─────────────────────────────────────────────────
  const aiJob = await AIJob.create({
    user: userId,
    type,
    status: AI_JOB_STATUSES.QUEUED,
    idempotencyKey,
    attempts: 0,
    progress: 0,
  });

  // ─── Submit to BullMQ ─────────────────────────────────────────────────────────
  const queue = getAIQueue();
  const fullPayload = {
    ...payload,
    type,
    userId,
    aiJobId: aiJob._id.toString(),
  } as AIJobPayload;

  try {
    await queue.add(type, fullPayload, {
      jobId: aiJob._id.toString(), // Use MongoDB _id as BullMQ job ID for traceability
    });
  } catch (error) {
    // If we can't reach Redis, mark the job as failed immediately
    aiJob.status = AI_JOB_STATUSES.FAILED;
    aiJob.error = 'Failed to submit job to processing queue. Please try again.';
    await aiJob.save();
    throw new AppError('AI processing queue is temporarily unavailable. Please try again.', 503);
  }

  return { aiJob, isExisting: false };
}
