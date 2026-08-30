"use client";

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { useResumes } from '@/hooks/useResumes';
import { useAnalyzeJobMatch, useImproveResume, useAIJobStatus } from '@/hooks/useAiJobs';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { FileText, Briefcase, ChevronRight, CheckCircle, AlertTriangle, Play, RefreshCw, Download, Check, X, Edit2 } from 'lucide-react';
import { pdf } from '@react-pdf/renderer';
import ResumePDF from '@/components/ResumePDF';

export default function CvImproverPage() {
  const { user } = useAuth();
  const { data: resumes = [], isLoading: isLoadingResumes } = useResumes();
  
  const [selectedResumeId, setSelectedResumeId] = useState<string>('');
  const [jobDescription, setJobDescription] = useState<string>('');
  const [improveJobId, setImproveJobId] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'original' | 'suggested'>('suggested');
  const analyzeJobMutation = useAnalyzeJobMatch();
  const improveResumeMutation = useImproveResume();
  
  const [analysisJobId, setAnalysisJobId] = useState<string | null>(null);
  const { data: analysisJob, error: analysisErrorObj, isRealtime: analysisRealtime } = useAIJobStatus(analysisJobId);
  const analysisResult = analysisJob?.status === 'COMPLETED' ? analysisJob.result : null;
  const isAnalyzing = analysisJob?.status === 'QUEUED' || analysisJob?.status === 'PROCESSING' || analyzeJobMutation.isPending;
  const analysisError = analysisJob?.status === 'FAILED' ? analysisJob.error : (analysisErrorObj?.message || analyzeJobMutation.error?.message || '');

  const { data: improveJob, error: improveErrorObj, isRealtime: improveRealtime } = useAIJobStatus(improveJobId || null);
  const improvementResult = improveJob?.status === 'COMPLETED' ? { ...improveJob.result, originalResume: resumes.find((r: any) => r._id === selectedResumeId) } : null;
  const isImproving = improveJob?.status === 'QUEUED' || improveJob?.status === 'PROCESSING' || improveResumeMutation.isPending;
  const improveStatus = improveJob?.status || '';

  // Auto-select first resume when loaded
  useEffect(() => {
    if (resumes.length > 0 && !selectedResumeId) {
      setSelectedResumeId(resumes[0]._id);
    }
  }, [resumes, selectedResumeId]);

  // Step 1: Analyze Job Match
  const handleAnalyzeJob = () => {
    if (!selectedResumeId || !jobDescription) return;
    setAnalysisJobId(null);
    analyzeJobMutation.mutate({ resumeId: selectedResumeId, jobDescription }, {
      onSuccess: (data) => {
        setAnalysisJobId(data.jobId);
      }
    });
  };

  // Step 2: Improve Resume
  const handleImproveResume = () => {
    if (!selectedResumeId || !jobDescription) return;
    setImproveJobId('');
    improveResumeMutation.mutate({ resumeId: selectedResumeId, jobDescription }, {
      onSuccess: (data) => {
        setImproveJobId(data.jobId);
      }
    });
  };

  const handleDownloadPDF = async () => {
    if (!improvementResult) return;
    const blob = await pdf(<ResumePDF data={improvementResult} />).toBlob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Optimized_Resume.pdf';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">CV Improver</h1>
        <p className="text-muted-foreground text-lg mt-2">
          Optimize your resume for specific job descriptions using AI.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
        {/* Left Column: Input & Analysis */}
        <div className="md:col-span-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>1. Select Resume</CardTitle>
            </CardHeader>
            <CardContent>
              <select 
                className="w-full flex h-10 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                value={selectedResumeId}
                onChange={(e) => setSelectedResumeId(e.target.value)}
              >
                <option value="">-- Select a Resume --</option>
                {resumes.map((r: any) => (
                  <option key={r._id} value={r._id}>{r.originalName || r.fileName}</option>
                ))}
              </select>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Job Description</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <textarea 
                className="w-full flex min-h-[200px] rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                placeholder="Paste the job description here..."
                value={jobDescription}
                onChange={(e) => setJobDescription(e.target.value)}
              />
              <Button 
                className="w-full" 
                onClick={handleAnalyzeJob} 
                disabled={!selectedResumeId || !jobDescription || isAnalyzing || isImproving}
              >
                {isAnalyzing ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                Analyze Job Match
              </Button>
            </CardContent>
          </Card>

          {analysisError && (
            <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm border border-red-200">
              <AlertTriangle className="h-4 w-4 inline mr-2" />
              {analysisError}
            </div>
          )}

          {/* Analysis Results */}
          {analysisResult && (
            <Card className="border-indigo-100 bg-indigo-50/50">
              <CardHeader>
                <CardTitle className="text-indigo-900 flex justify-between items-center">
                  Match Analysis
                  <span className="text-2xl font-bold text-indigo-600">{analysisResult.matchScore}%</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <h4 className="font-semibold text-indigo-900 mb-1">Matched Skills</h4>
                  <div className="flex flex-wrap gap-1">
                    {analysisResult.matchingSkills?.slice(0, 5).map((s: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-green-100 text-green-700 rounded text-xs">{s}</span>
                    ))}
                    {analysisResult.matchingSkills?.length > 5 && <span className="px-2 py-1 bg-gray-100 text-gray-500 rounded text-xs">+{analysisResult.matchingSkills.length - 5} more</span>}
                  </div>
                </div>
                <div>
                  <h4 className="font-semibold text-indigo-900 mb-1">Missing Skills</h4>
                  <div className="flex flex-wrap gap-1">
                    {analysisResult.missingSkills?.slice(0, 5).map((s: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-red-100 text-red-700 rounded text-xs">{s}</span>
                    ))}
                    {analysisResult.missingSkills?.length > 5 && <span className="px-2 py-1 bg-gray-100 text-gray-500 rounded text-xs">+{analysisResult.missingSkills.length - 5} more</span>}
                  </div>
                </div>
                <Button 
                  className="w-full mt-4 bg-indigo-600 hover:bg-indigo-700 text-white" 
                  onClick={handleImproveResume}
                  disabled={isImproving}
                >
                  {isImproving ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Briefcase className="mr-2 h-4 w-4" />}
                  {isImproving ? `Improving: ${improveStatus}...` : 'Improve Resume for this JD'}
                </Button>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Column: Diff / Result */}
        <div className="md:col-span-8">
          <Card className="h-full min-h-[600px] flex flex-col">
            <CardHeader className="border-b">
              <div className="flex justify-between items-center">
                <CardTitle>AI Optimization Result</CardTitle>
                {improvementResult && (
                  <Button variant="outline" size="sm" onClick={handleDownloadPDF}>
                    <Download className="mr-2 h-4 w-4" /> Export PDF
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 flex flex-col bg-slate-50">
              {!improvementResult && !isImproving && (
                <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-8 text-center">
                  <FileText className="h-16 w-16 mb-4 text-slate-200" />
                  <h3 className="text-lg font-medium text-slate-900 mb-1">No optimization yet</h3>
                  <p>Analyze a job description and click "Improve Resume" to see the magic happen.</p>
                </div>
              )}

              {isImproving && (
                <div className="flex-1 flex flex-col items-center justify-center text-indigo-500 p-8 space-y-4">
                  <RefreshCw className="h-12 w-12 animate-spin text-indigo-300" />
                  <p className="text-lg font-medium animate-pulse">Status: {improveStatus}</p>
                  <p className="text-xs text-indigo-400">{improveRealtime ? 'Connected to live updates' : 'Polling for updates...'}</p>
                  <p className="text-sm text-slate-500 max-w-sm text-center">
                    Our AI is rewriting your summary, aligning your experience, and formatting your achievements to match the job requirements.
                  </p>
                </div>
              )}

              {improvementResult && (
                <div className="flex flex-col h-full">
                  <div className="flex border-b bg-white">
                    <button 
                      className={`flex-1 py-3 text-sm font-medium ${activeTab === 'original' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                      onClick={() => setActiveTab('original')}
                    >
                      Original
                    </button>
                    <button 
                      className={`flex-1 py-3 text-sm font-medium ${activeTab === 'suggested' ? 'border-b-2 border-indigo-600 text-indigo-600' : 'text-slate-500 hover:text-slate-700'}`}
                      onClick={() => setActiveTab('suggested')}
                    >
                      AI Suggested
                    </button>
                  </div>
                  
                  <div className="p-6 overflow-y-auto max-h-[700px]">
                    {activeTab === 'suggested' ? (
                      <div className="space-y-6">
                        <div className="bg-white p-4 rounded-lg border shadow-sm relative group">
                          <span className="absolute top-2 right-2 text-xs font-semibold bg-green-100 text-green-700 px-2 py-1 rounded">Improved</span>
                          <h3 className="text-lg font-bold mb-2">Professional Summary</h3>
                          <p className="text-slate-800">{improvementResult.updatedSummary}</p>
                          <div className="mt-3 p-3 bg-indigo-50 border border-indigo-100 rounded text-sm text-indigo-900">
                            <strong>AI Explanation:</strong> {improvementResult.summaryReason}
                          </div>
                        </div>

                        <div className="space-y-4">
                          <h3 className="text-lg font-bold border-b pb-2">Experience</h3>
                          {improvementResult.experienceChanges?.map((exp: any, i: number) => (
                            <div key={i} className="bg-white p-4 rounded-lg border shadow-sm mb-4 relative">
                              <h4 className="font-semibold text-lg">{exp.title}</h4>
                              <p className="text-slate-500 mb-3">{exp.company}</p>
                              
                              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2">
                                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Original</p>
                                  <ul className="list-disc pl-4 text-sm text-slate-500 space-y-1">
                                    {exp.originalResponsibilities?.map((r: string, idx: number) => (
                                      <li key={idx} className="line-through opacity-70">{r}</li>
                                    ))}
                                  </ul>
                                </div>
                                <div className="space-y-2">
                                  <p className="text-xs font-semibold text-green-600 uppercase tracking-wider">Suggested</p>
                                  <ul className="list-disc pl-4 text-sm text-slate-800 space-y-1">
                                    {exp.updatedResponsibilities?.map((r: string, idx: number) => (
                                      <li key={idx} className="bg-green-50">{r}</li>
                                    ))}
                                  </ul>
                                </div>
                              </div>
                              
                              <div className="mt-4 p-3 bg-indigo-50 border border-indigo-100 rounded text-sm text-indigo-900">
                                <strong>AI Explanation:</strong> {exp.explanation}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="bg-white p-6 rounded-lg border shadow-sm">
                        <pre className="whitespace-pre-wrap font-sans text-sm text-slate-700">
                          {improvementResult.originalResume?.extractedText || 'Original text not available.'}
                        </pre>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
