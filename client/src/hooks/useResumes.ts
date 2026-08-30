import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { resumeAPI } from '@/lib/api';

export function useResumes() {
  return useQuery({
    queryKey: ['resumes'],
    queryFn: async () => {
      const { data } = await resumeAPI.getAll();
      return data.data;
    },
  });
}

export function useResume(id: string) {
  return useQuery({
    queryKey: ['resumes', id],
    queryFn: async () => {
      if (!id) return null;
      const { data } = await resumeAPI.getOne(id);
      return data.data;
    },
    enabled: !!id,
  });
}
