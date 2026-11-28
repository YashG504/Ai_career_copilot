import { Request, Response } from 'express';
import { AppError } from '../utils/AppError';
import { safeUploadPath, readResumeBuffer } from '../utils/resumeHelper';
import fs from 'fs';
import path from 'path';
const pdfParse = require('pdf-parse-new');
// Use mammoth for DOCX extraction (loaded dynamically to avoid type issues)
const mammoth: any = require('mammoth');
import Resume from '../models/Resume';
import { analyzeResumeWithAI, analyzeResumeWithAIVision, compareResumesWithAI } from '../services/aiService';

// @desc    Upload a resume
// @route   POST /api/resume/upload
// @access  Private
export const uploadResumeFile = async (req: Request, res: Response): Promise<void> => {
  if (!req.file) {
    throw new AppError('No file uploaded', 400);
  }

  let extractedText = '';
  const source = req.file.path.startsWith('http') ? req.file.path : req.file.filename;
  const ext = path.extname(req.file.originalname).toLowerCase();

  if (req.file.mimetype === 'application/pdf') {
    const dataBuffer = await readResumeBuffer(source);
    const pdfData = await pdfParse(dataBuffer);
    extractedText = pdfData.text;
  } else if (
    req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === '.docx'
  ) {
    try {
      const dataBuffer = await readResumeBuffer(source);
      const result = await mammoth.extractRawText({ buffer: dataBuffer });
      extractedText = result?.value ? result.value : '';
    } catch (err) {
      console.warn('DOCX extraction failed:', err);
      extractedText = '';
    }
  } else if (req.file.mimetype === 'application/msword' || ext === '.doc') {
    throw new AppError('Legacy .doc files are not supported. Please convert to .docx or PDF and try again.', 400);
  }

  const existingResumes = await Resume.countDocuments({ user: req.user?._id });

  const resume = await Resume.create({
    user: req.user?._id,
    fileName: req.file.filename,
    originalName: req.file.originalname,
    fileSize: req.file.size,
    fileType: req.file.mimetype,
    extractedText,
    version: existingResumes + 1,
    label: req.body.label || `Resume V${existingResumes + 1}`,
    filePath: req.file.path,
  });

  res.status(201).json({ success: true, data: resume });
};

// @desc    Get all resumes for user
// @route   GET /api/resume
// @access  Private
export const getResumes = async (req: Request, res: Response): Promise<void> => {
  const resumes = await Resume.find({ user: req.user?._id })
    .select('-extractedText') // Don't send full text in list view
    .sort({ createdAt: -1 });

  res.status(200).json({ success: true, data: resumes });
};

// @desc    Get single resume
// @route   GET /api/resume/:id
// @access  Private
export const getResume = async (req: Request, res: Response): Promise<void> => {
  const resume = await Resume.findOne({
    _id: req.params.id,
    user: req.user?._id,
  });

  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  res.status(200).json({ success: true, data: resume });
};

// @desc    Download resume file
// @route   GET /api/resume/:id/download
// @access  Private
export const downloadResume = async (req: Request, res: Response): Promise<void> => {
  const resume = await Resume.findOne({ _id: req.params.id, user: req.user?._id });

  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  // If the file path is a URL (Cloudinary), redirect to it
  const filePath = resume.filePath;
  if (filePath && filePath.startsWith('http')) {
    res.redirect(filePath);
    return;
  }

  const localPath = safeUploadPath(resume.fileName);
  if (!fs.existsSync(localPath)) {
    throw new AppError('File not found on server', 404);
  }

  res.download(localPath, resume.originalName);
};

// @desc    Delete a resume
// @route   DELETE /api/resume/:id
// @access  Private
export const deleteResume = async (req: Request, res: Response): Promise<void> => {
  const resume = await Resume.findOne({
    _id: req.params.id,
    user: req.user?._id,
  });

  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  // Delete file from disk if local
  const filePath = resume.filePath;
  if (!filePath || !filePath.startsWith('http')) {
    const localPath = safeUploadPath(resume.fileName);
    if (fs.existsSync(localPath)) {
      fs.unlinkSync(localPath);
    }
  }
  // (Optional: Delete from Cloudinary using Cloudinary API if hosted there)

  await resume.deleteOne();

  res.status(200).json({ success: true, message: 'Resume deleted' });
};

// @desc    Analyze a resume with AI
// @route   POST /api/resume/:id/analyze
// @access  Private
export const analyzeResume = async (req: Request, res: Response): Promise<void> => {
  const resume = await Resume.findOne({
    _id: req.params.id,
    user: req.user?._id,
  });

  if (!resume) {
    throw new AppError('Resume not found', 404);
  }

  let analysis;

  if (!resume.extractedText || resume.extractedText.length < 50) {
    // If text extraction failed (e.g. image PDF), use Gemini Vision OCR
    const source = resume.filePath?.startsWith('http') ? resume.filePath : resume.fileName;
    if (!source.startsWith('http') && !fs.existsSync(safeUploadPath(source))) {
      throw new AppError('Resume text could not be extracted and original file is missing.', 400);
    }

    const fileBuffer = await readResumeBuffer(source);
    analysis = await analyzeResumeWithAIVision(fileBuffer, resume.fileType);
  } else {
    // Use standard text-based analysis
    analysis = await analyzeResumeWithAI(resume.extractedText);
  }

  if (!analysis) {
    throw new AppError('AI analysis failed', 500);
  }

  resume.analysis = analysis;
  resume.isAnalyzed = true;
  await resume.save();

  res.status(200).json({ success: true, data: resume });
};

// @desc    Compare two resumes
// @route   POST /api/resume/compare
// @access  Private
export const compareResumes = async (req: Request, res: Response): Promise<void> => {
  const { resumeId1, resumeId2 } = req.body;

  const [resume1, resume2] = await Promise.all([
    Resume.findOne({ _id: resumeId1, user: req.user?._id }),
    Resume.findOne({ _id: resumeId2, user: req.user?._id }),
  ]);

  if (!resume1 || !resume2) {
    throw new AppError('One or both resumes not found', 404);
  }

  const comparison = await compareResumesWithAI(
    resume1.extractedText,
    resume2.extractedText
  );

  res.status(200).json({
    success: true,
    data: {
      resume1: { _id: resume1._id, label: resume1.label, analysis: resume1.analysis },
      resume2: { _id: resume2._id, label: resume2.label, analysis: resume2.analysis },
      comparison,
    },
  });
};
