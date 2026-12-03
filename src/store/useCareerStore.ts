import { create } from 'zustand';
import { CreateJobInput, JobVacancy, JobType } from '../types';
import { createMockJobs } from '../data/mockState';
import { isSupabaseConfigured } from '../lib/supabase/client';
import {
  applyJob as applyJobRemote,
  fetchJobs,
  postJob as postJobRemote,
  toggleSaveJob as toggleSaveJobRemote
} from '../lib/supabase/api';
import { useAuthStore } from './useAuthStore';

interface CareerState {
  jobs: JobVacancy[];
  selectedType: JobType | 'All';
  searchQuery: string;
  loadJobs: () => Promise<void>;
  setSelectedType: (type: JobType | 'All') => void;
  setSearchQuery: (query: string) => void;
  toggleSaveJob: (jobId: string) => Promise<void>;
  applyJob: (jobId: string) => Promise<void>;
  postJob: (jobData: CreateJobInput) => Promise<JobVacancy | null>;
}

const STORAGE_KEY = 'camply_jobs';

const getInitialJobs = (): JobVacancy[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // fallback
  }
  return createMockJobs();
};

const persist = (jobs: JobVacancy[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(jobs));
};

const currentProfileId = () => useAuthStore.getState().user?.id;

export const useCareerStore = create<CareerState>((set, get) => ({
  jobs: isSupabaseConfigured ? [] : getInitialJobs(),
  selectedType: 'All',
  searchQuery: '',

  loadJobs: async () => {
    if (!isSupabaseConfigured) return;
    try {
      set({ jobs: await fetchJobs(currentProfileId()) });
    } catch (error) {
      console.error('Unable to load jobs:', error);
    }
  },

  setSelectedType: (type) => set({ selectedType: type }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  toggleSaveJob: async (jobId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const target = get().jobs.find((j) => j.id === jobId);
    if (!target) return;
    const profileId = currentProfileId();
    if (isSupabaseConfigured && profileId) {
      try {
        await toggleSaveJobRemote(jobId, profileId, Boolean(target.is_saved));
      } catch (error) {
        console.error('Unable to update the saved job:', error);
        return;
      }
    }
    set((state) => {
      const updated = state.jobs.map((j) => (j.id === jobId ? { ...j, is_saved: !j.is_saved } : j));
      if (!isSupabaseConfigured) persist(updated);
      return { jobs: updated };
    });
  },

  applyJob: async (jobId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const profileId = currentProfileId();
    if (isSupabaseConfigured && profileId) {
      try {
        await applyJobRemote(jobId, profileId);
      } catch (error) {
        console.error('Unable to submit the application:', error);
        return;
      }
    }
    set((state) => {
      const updated = state.jobs.map((j) => (j.id === jobId ? { ...j, is_applied: true } : j));
      if (!isSupabaseConfigured) persist(updated);
      return { jobs: updated };
    });
  },

  postJob: async (jobData) => {
    if (!useAuthStore.getState().isAuthenticated) return null;

    let newJob: JobVacancy;
    if (isSupabaseConfigured) {
      try {
        newJob = await postJobRemote(jobData);
      } catch (error) {
        console.error('Unable to publish the job:', error);
        return null;
      }
    } else {
      newJob = {
        ...jobData,
        id: `job-${Date.now()}`,
        status: 'ACTIVE',
        created_at: new Date().toISOString(),
        is_saved: false,
        is_applied: false
      };
    }

    set((state) => {
      const updated = [newJob, ...state.jobs.filter((j) => j.id !== newJob.id)];
      if (!isSupabaseConfigured) persist(updated);
      return { jobs: updated };
    });
    return newJob;
  }
}));
