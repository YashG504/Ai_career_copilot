import mongoose, { Schema, Document } from 'mongoose';

export interface IResumeVersion extends Document {
  user: mongoose.Types.ObjectId;
  sourceResume: mongoose.Types.ObjectId;
  targetJD?: string; // the job description it was optimized for
  versionNumber: number;
  changes: {
    originalSummary: string;
    updatedSummary: string;
    experienceChanges: Array<{
      title: string;
      company: string;
      originalResponsibilities: string[];
      updatedResponsibilities: string[];
      explanation: string;
    }>;
    suggestedSkills: string[];
    warnings: string[];
  };
  createdAt: Date;
  updatedAt: Date;
}

const resumeVersionSchema = new Schema<IResumeVersion>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sourceResume: {
      type: Schema.Types.ObjectId,
      ref: 'Resume',
      required: true,
      index: true,
    },
    targetJD: { type: String, default: '' },
    versionNumber: { type: Number, required: true },
    changes: {
      originalSummary: { type: String },
      updatedSummary: { type: String },
      experienceChanges: [
        {
          title: { type: String },
          company: { type: String },
          originalResponsibilities: [{ type: String }],
          updatedResponsibilities: [{ type: String }],
          explanation: { type: String },
        },
      ],
      suggestedSkills: [{ type: String }],
      warnings: [{ type: String }],
    },
  },
  { timestamps: true }
);

const ResumeVersion = mongoose.model<IResumeVersion>('ResumeVersion', resumeVersionSchema);
export default ResumeVersion;
