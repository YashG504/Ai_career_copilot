import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { aiJobAPI, resumeAPI } from '@/lib/api';
import { useEffect, useState } from 'react';

// Central query to get all AI jobs
export function useAIJobs() {
  return useQuery({
    queryKey: ['aiJobs'],
    queryFn: async () => {
      const { data } = await aiJobAPI.getAllJobs();
      return data.data;
    },
  });
}

// Polling and SSE Hook for Job Status
export function useAIJobStatus(jobId: string | null) {
  const queryClient = useQueryClient();
  const [sseActive, setSseActive] = useState(false);

  // Fallback Polling (enabled if SSE is inactive and job is not done)
  const query = useQuery({
    queryKey: ['aiJob', jobId],
    queryFn: async () => {
      if (!jobId) return null;
      const { data } = await aiJobAPI.getJobStatus(jobId);
      return data.data;
    },
    enabled: !!jobId,
    refetchInterval: (query) => {
      // Don't poll if SSE is working
      if (sseActive) return false;
      
      const status = query.state.data?.status;
      if (status === 'COMPLETED' || status === 'FAILED') return false;
      return 3000; // Poll every 3s
    },
  });

  // SSE Subscription
  useEffect(() => {
    // SSE is global for the user, but we'll bind it here for simplicity
    // A more advanced app would put this in a global context
    const token = document.cookie.split('; ').find(row => row.startsWith('token='))?.split('=')[1];
    
    // Check if we are running in browser
    if (typeof window === 'undefined') return;
    
    // We can just rely on cookies for auth
    const eventSource = new EventSource(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api'}/ai/jobs/events`, {
      withCredentials: true
    });

    eventSource.onopen = () => setSseActive(true);
    
    eventSource.onerror = () => {
      setSseActive(false);
      eventSource.close();
    };

    eventSource.onmessage = (event) => {
      if (event.data === '"connected"') return;
      try {
        const payload = JSON.parse(event.data);
        // If this update is for the job we are watching, update cache instantly
        if (payload.jobId === jobId) {
          queryClient.setQueryData(['aiJob', jobId], payload);
        }
        
        // Also update the global list if present
        queryClient.setQueryData(['aiJobs'], (oldData: any[]) => {
          if (!oldData) return oldData;
          return oldData.map(job => job._id === payload.jobId ? { ...job, ...payload } : job);
        });
      } catch (e) {
        console.error("Failed to parse SSE payload", e);
      }
    };

    return () => {
      eventSource.close();
    };
  }, [jobId, queryClient]);

  return {
    ...query,
    isRealtime: sseActive
  };
}

// Mutations
export function useAnalyzeJobMatch() {
  return useMutation({
    mutationFn: async (data: { jobDescription: string; resumeId: string }) => {
      const res = await aiJobAPI.jobMatch(data);
      return res.data.data;
    },
  });
}

export function useImproveResume() {
  return useMutation({
    mutationFn: async (data: { jobDescription: string; resumeId: string }) => {
      const res = await resumeAPI.improveForJd(data);
      return res.data.data;
    },
  });
}
