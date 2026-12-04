import { create } from 'zustand';
import { MentorshipRequest, MentorshipStatus } from '../types';
import { createMockMentorshipRequests } from '../data/mockState';
import { isSupabaseConfigured } from '../lib/supabase/client';
import {
  fetchMentorshipRequests,
  sendMentorshipRequest as sendMentorshipRequestRemote,
  updateMentorshipStatus
} from '../lib/supabase/api';
import { useAuthStore } from './useAuthStore';

interface MentorshipState {
  requests: MentorshipRequest[];
  loadMentorshipRequests: () => Promise<void>;
  sendMentorshipRequest: (params: {
    mentorId: string;
    topic: string;
    message: string;
    preferredSchedule?: string;
  }) => Promise<void>;
  updateRequestStatus: (
    requestId: string,
    status: Exclude<MentorshipStatus, 'PENDING'>
  ) => Promise<void>;
}

export const useMentorshipStore = create<MentorshipState>((set) => ({
  requests: isSupabaseConfigured ? [] : createMockMentorshipRequests(),

  loadMentorshipRequests: async () => {
    if (!isSupabaseConfigured) return;
    try {
      set({ requests: await fetchMentorshipRequests() });
    } catch (error) {
      console.error('Unable to load mentorship requests:', error);
    }
  },

  sendMentorshipRequest: async (params) => {
    const currentUser = useAuthStore.getState().user;
    if (!currentUser) return;

    let newRequest: MentorshipRequest;
    if (isSupabaseConfigured) {
      try {
        newRequest = await sendMentorshipRequestRemote({
          studentId: currentUser.id,
          mentorId: params.mentorId,
          topic: params.topic,
          message: params.message,
          preferredSchedule: params.preferredSchedule
        });
      } catch (error) {
        console.error('Unable to send the mentorship request:', error);
        return;
      }
    } else {
      newRequest = {
        id: `req-${Date.now()}`,
        student_id: currentUser.id,
        mentor_id: params.mentorId,
        topic: params.topic,
        message: params.message,
        preferred_schedule: params.preferredSchedule,
        status: 'PENDING',
        created_at: new Date().toISOString()
      };
    }

    set((state) => ({ requests: [newRequest, ...state.requests] }));
  },

  updateRequestStatus: async (requestId, status) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    if (isSupabaseConfigured) {
      try {
        await updateMentorshipStatus(requestId, status);
      } catch (error) {
        console.error('Unable to update the mentorship request:', error);
        return;
      }
    }
    set((state) => ({
      requests: state.requests.map((r) => (r.id === requestId ? { ...r, status } : r))
    }));
  }
}));
