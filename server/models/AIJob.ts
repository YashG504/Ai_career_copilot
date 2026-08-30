import mongoose, { Schema, Document } from 'mongoose';
import { AIJobType, AIJobStatus, AI_JOB_TYPES, AI_JOB_STATUSES } from '../types/aiJob';

export interface IAIJob extends Document {
  user: mongoose.Types.ObjectId;
  type: AIJobType;
  status: AIJobStatus;
  /** Idempotency key: prevents duplicate submissions of the same operation */
  idempotencyKey?: string;
  attempts: number;
  progress: number;
  /** The result of the AI operation (shape varies by job type) */
  result?: Record<string, unknown>;
  /** User-safe error message if the job failed */
  error?: string;
  /** Reference to the domain entity created (e.g. a JobMatch _id) */
  entityId?: mongoose.Types.ObjectId;
  /** The entity collection name (e.g. 'JobMatch', 'SkillGap') */
  entityType?: string;
  createdAt: Date;
  startedAt?: Date;
  completedAt?: Date;
}

const aiJobSchema = new Schema<IAIJob>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: Object.values(AI_JOB_TYPES),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(AI_JOB_STATUSES),
      default: AI_JOB_STATUSES.QUEUED,
    },
    idempotencyKey: {
      type: String,
      index: true,
      sparse: true,
    },
    attempts: { type: Number, default: 0 },
    progress: { type: Number, default: 0, min: 0, max: 100 },
    result: { type: Schema.Types.Mixed },
    error: { type: String },
    entityId: { type: Schema.Types.ObjectId },
    entityType: { type: String },
    startedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

// Compound index for efficient user + status queries
aiJobSchema.index({ user: 1, status: 1, createdAt: -1 });

// TTL index: auto-delete completed/failed jobs after 30 days
aiJobSchema.index(
  { completedAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60 }
);

const AIJob = mongoose.model<IAIJob>('AIJob', aiJobSchema);
export default AIJob;
