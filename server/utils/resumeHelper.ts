import fs from 'fs';
import path from 'path';
import mongoose from 'mongoose';
import Resume, { IResume } from '../models/Resume';
import { AppError } from './AppError';

/** Sanitize a file name or path to prevent directory traversal inside uploads/. */
export function safeUploadPath(fileNameOrPath: string): string {
  const safeName = path.basename(fileNameOrPath);
  return path.join(__dirname, '..', 'uploads', safeName);
}

/** Read a file buffer from a remote URL (Cloudinary) or local uploads/ disk. */
export async function readResumeBuffer(fileNameOrPath: string): Promise<Buffer> {
  if (fileNameOrPath.startsWith('http')) {
    const response = await fetch(fileNameOrPath);
    if (!response.ok) {
      throw new AppError(`Failed to fetch remote file (${response.status})`, 502);
    }
    const arrayBuffer = await response.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }
  return fs.promises.readFile(safeUploadPath(fileNameOrPath));
}

interface ResolveResumeOptions {
  requireText?: boolean;
  missingResumeMessage?: string;
}

/**
 * Fetch a user's resume by ID, or fall back to their most recently uploaded resume.
 * Enforces ownership and optional minimum extracted-text check.
 */
export async function resolveUserResume(
  userId: mongoose.Types.ObjectId | string | undefined,
  resumeId?: string,
  options: ResolveResumeOptions = {}
): Promise<IResume> {
  const {
    requireText = false,
    missingResumeMessage = 'No resume found. Please upload a resume first.',
  } = options;

  const resume = resumeId
    ? await Resume.findOne({ _id: resumeId, user: userId })
    : await Resume.findOne({ user: userId }).sort({ createdAt: -1 });

  if (!resume) {
    throw new AppError(
      resumeId ? 'Resume not found' : missingResumeMessage,
      resumeId ? 404 : 400
    );
  }

  if (requireText && (!resume.extractedText || resume.extractedText.length < 50)) {
    throw new AppError(
      'Resume text could not be extracted. Please upload a valid PDF resume.',
      400
    );
  }

  return resume;
}
