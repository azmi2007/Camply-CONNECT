import { create } from 'zustand';
import { ConnectionRequest, FacultyInfo, Profile, NotificationItem } from '../types';
import { FACULTIES_DATA } from '../data/mockData';
import {
  createMockConnectionRequests,
  createMockMembers,
  createMockNotifications
} from '../data/mockState';
import { isSupabaseConfigured } from '../lib/supabase/client';
import {
  fetchCommunity,
  fetchNotifications as fetchNotificationsRemote,
  markAllNotificationsRead as markAllNotificationsReadRemote,
  markNotificationRead as markNotificationReadRemote,
  respondToConnectionRequest as respondToConnectionRequestRemote,
  sendConnectionRequest as sendConnectionRequestRemote,
  sendMessage as sendMessageRemote,
  toggleFollow as toggleFollowRemote
} from '../lib/supabase/api';
import { useAuthStore } from './useAuthStore';

export interface DirectMessage {
  id: string;
  recipientId: string;
  text: string;
  sentAt: string;
}

const getCurrentUserId = () => useAuthStore.getState().user?.id;

interface CommunityState {
  members: Profile[];
  faculties: FacultyInfo[];
  sentRequestIds: string[];
  connectedIds: string[];
  followingIds: string[];
  incomingRequests: ConnectionRequest[];
  messages: DirectMessage[];
  notifications: NotificationItem[];
  isLoading: boolean;
  error: string | null;
  searchQuery: string;
  selectedFaculty: string;
  selectedRole: string;
  loadCommunity: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  sendConnectionRequest: (targetMemberId: string) => Promise<void>;
  respondToConnectionRequest: (requestId: string, accept: boolean) => Promise<boolean>;
  toggleFollow: (targetMemberId: string) => Promise<void>;
  sendMessageToMember: (recipientId: string, text: string) => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  setSearchQuery: (query: string) => void;
  setSelectedFaculty: (faculty: string) => void;
  setSelectedRole: (role: string) => void;
}

export const useCommunityStore = create<CommunityState>((set, get) => ({
  members: isSupabaseConfigured ? [] : createMockMembers(),
  faculties: FACULTIES_DATA,
  sentRequestIds: [],
  connectedIds: isSupabaseConfigured ? [] : ['user-alumni-01'], // Sarah is connected initially in demo mode
  followingIds: isSupabaseConfigured ? [] : ['user-alumni-01', 'user-lecturer-01'],
  incomingRequests: isSupabaseConfigured ? [] : createMockConnectionRequests(),
  messages: [],
  notifications: isSupabaseConfigured ? [] : createMockNotifications(),
  isLoading: isSupabaseConfigured,
  error: null,
  searchQuery: '',
  selectedFaculty: 'All',
  selectedRole: 'All',

  loadCommunity: async () => {
    if (!isSupabaseConfigured) return;
    set({ isLoading: true, error: null });
    try {
      const snapshot = await fetchCommunity(getCurrentUserId());
      set({
        members: snapshot.members,
        faculties: snapshot.faculties.length > 0 ? snapshot.faculties : get().faculties,
        sentRequestIds: snapshot.sentRequestIds,
        connectedIds: snapshot.connectedIds,
        followingIds: snapshot.followingIds,
        incomingRequests: snapshot.incomingRequests,
        messages: snapshot.messages,
        notifications: snapshot.notifications,
        isLoading: false
      });
    } catch (error) {
      console.error('Unable to load community data:', error);
      set({
        isLoading: false,
        error: error instanceof Error ? error.message : 'Unable to load community data.'
      });
    }
  },

  refreshNotifications: async () => {
    const currentUserId = getCurrentUserId();
    if (!isSupabaseConfigured || !currentUserId) return;
    try {
      const notifications = await fetchNotificationsRemote(currentUserId);
      set({ notifications });
    } catch (error) {
      console.error('Unable to refresh notifications:', error);
    }
  },

  sendConnectionRequest: async (targetMemberId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const currentUserId = getCurrentUserId();
    if (currentUserId && targetMemberId === currentUserId) return;
    const state = get();
    if (
      state.sentRequestIds.includes(targetMemberId) ||
      state.connectedIds.includes(targetMemberId)
    ) {
      return;
    }

    if (isSupabaseConfigured && currentUserId) {
      try {
        await sendConnectionRequestRemote(currentUserId, targetMemberId);
      } catch (error) {
        console.error('Unable to send the connection request:', error);
        return;
      }
    }

    set((current) => ({ sentRequestIds: [...current.sentRequestIds, targetMemberId] }));
  },

  respondToConnectionRequest: async (requestId, accept) => {
    if (!useAuthStore.getState().isAuthenticated) return false;
    const currentUserId = getCurrentUserId();
    if (!currentUserId) return false;

    const request = get().incomingRequests.find((item) => item.id === requestId);
    if (!request) return false;

    if (isSupabaseConfigured) {
      try {
        await respondToConnectionRequestRemote(requestId, currentUserId, accept);
      } catch (error) {
        console.error('Unable to respond to the connection request:', error);
        return false;
      }
    }

    set((state) => ({
      connectedIds:
        accept && !state.connectedIds.includes(request.sender_id)
          ? [...state.connectedIds, request.sender_id]
          : state.connectedIds,
      sentRequestIds: accept
        ? state.sentRequestIds.filter((id) => id !== request.sender_id)
        : state.sentRequestIds,
      incomingRequests: state.incomingRequests.filter((item) => item.id !== requestId)
    }));

    return true;
  },

  toggleFollow: async (targetMemberId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const currentUserId = getCurrentUserId();
    if (currentUserId && targetMemberId === currentUserId) return;
    const isFollowing = get().followingIds.includes(targetMemberId);

    if (isSupabaseConfigured && currentUserId) {
      try {
        await toggleFollowRemote(currentUserId, targetMemberId, isFollowing);
      } catch (error) {
        console.error('Unable to update the follow state:', error);
        return;
      }
    }

    set((state) => ({
      followingIds: state.followingIds.includes(targetMemberId)
        ? state.followingIds.filter((id) => id !== targetMemberId)
        : [...state.followingIds, targetMemberId]
    }));
  },

  sendMessageToMember: async (recipientId, text) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const currentUserId = getCurrentUserId();
    if (currentUserId && recipientId === currentUserId) return;

    let message: DirectMessage = {
      id: `msg-${Date.now()}`,
      recipientId,
      text,
      sentAt: 'Just now'
    };

    if (isSupabaseConfigured && currentUserId) {
      try {
        message = await sendMessageRemote(currentUserId, recipientId, text);
      } catch (error) {
        console.error('Unable to send the message:', error);
        return;
      }
    }

    set((state) => ({ messages: [message, ...state.messages] }));
  },

  markNotificationRead: async (notifId) => {
    const currentUserId = getCurrentUserId();
    if (isSupabaseConfigured && currentUserId) {
      try {
        await markNotificationReadRemote(notifId, currentUserId);
      } catch (error) {
        console.error('Unable to mark the notification as read:', error);
        return;
      }
    }
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === notifId ? { ...n, is_read: true } : n
      )
    }));
  },

  markAllNotificationsRead: async () => {
    const currentUserId = getCurrentUserId();
    if (isSupabaseConfigured && currentUserId) {
      try {
        await markAllNotificationsReadRemote(currentUserId);
      } catch (error) {
        console.error('Unable to mark notifications as read:', error);
        return;
      }
    }
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, is_read: true }))
    }));
  },

  setSearchQuery: (query) => set({ searchQuery: query }),
  setSelectedFaculty: (faculty) => set({ selectedFaculty: faculty }),
  setSelectedRole: (role) => set({ selectedRole: role })
}));
