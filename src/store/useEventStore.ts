import { create } from 'zustand';
import { CreateEventInput, EventItem, EventCategory } from '../types';
import { createMockEvents } from '../data/mockState';
import { isSupabaseConfigured } from '../lib/supabase/client';
import {
  cancelRegistration as cancelRegistrationRemote,
  createEvent as createEventRemote,
  fetchEvents,
  registerEvent as registerEventRemote,
  toggleSaveEvent as toggleSaveEventRemote
} from '../lib/supabase/api';
import { useAuthStore } from './useAuthStore';

interface EventState {
  events: EventItem[];
  selectedCategory: EventCategory;
  selectedDate: string | null;
  searchQuery: string;
  loadEvents: () => Promise<void>;
  setSelectedCategory: (category: EventCategory) => void;
  setSelectedDate: (date: string | null) => void;
  setSearchQuery: (query: string) => void;
  registerEvent: (eventId: string) => Promise<void>;
  cancelRegistration: (eventId: string) => Promise<void>;
  toggleSaveEvent: (eventId: string) => Promise<void>;
  createEvent: (eventData: CreateEventInput) => Promise<EventItem | null>;
}

const STORAGE_KEY = 'camply_events';

const getInitialEvents = (): EventItem[] => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // fallback
  }
  return createMockEvents();
};

const persist = (events: EventItem[]) => {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
};

const currentProfileId = () => useAuthStore.getState().user?.id;

export const useEventStore = create<EventState>((set, get) => ({
  events: isSupabaseConfigured ? [] : getInitialEvents(),
  selectedCategory: 'All Events',
  selectedDate: null,
  searchQuery: '',

  loadEvents: async () => {
    if (!isSupabaseConfigured) return;
    try {
      set({ events: await fetchEvents(currentProfileId()) });
    } catch (error) {
      console.error('Unable to load events:', error);
    }
  },

  setSelectedCategory: (category) => set({ selectedCategory: category }),
  setSelectedDate: (date) => set({ selectedDate: date }),
  setSearchQuery: (query) => set({ searchQuery: query }),

  registerEvent: async (eventId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const profileId = currentProfileId();
    if (isSupabaseConfigured && profileId) {
      try {
        await registerEventRemote(eventId, profileId);
      } catch (error) {
        console.error('Unable to register for the event:', error);
        return;
      }
    }
    set((state) => {
      const updated = state.events.map((e) =>
        e.id === eventId
          ? { ...e, is_registered: true, current_participants: e.current_participants + 1 }
          : e
      );
      if (!isSupabaseConfigured) persist(updated);
      return { events: updated };
    });
  },

  cancelRegistration: async (eventId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const profileId = currentProfileId();
    if (isSupabaseConfigured && profileId) {
      try {
        await cancelRegistrationRemote(eventId, profileId);
      } catch (error) {
        console.error('Unable to cancel the event registration:', error);
        return;
      }
    }
    set((state) => {
      const updated = state.events.map((e) =>
        e.id === eventId
          ? { ...e, is_registered: false, current_participants: Math.max(0, e.current_participants - 1) }
          : e
      );
      if (!isSupabaseConfigured) persist(updated);
      return { events: updated };
    });
  },

  toggleSaveEvent: async (eventId) => {
    if (!useAuthStore.getState().isAuthenticated) return;
    const target = get().events.find((e) => e.id === eventId);
    if (!target) return;
    const profileId = currentProfileId();
    if (isSupabaseConfigured && profileId) {
      try {
        await toggleSaveEventRemote(eventId, profileId, Boolean(target.is_saved));
      } catch (error) {
        console.error('Unable to update the saved event:', error);
        return;
      }
    }
    set((state) => {
      const updated = state.events.map((e) =>
        e.id === eventId ? { ...e, is_saved: !e.is_saved } : e
      );
      if (!isSupabaseConfigured) persist(updated);
      return { events: updated };
    });
  },

  createEvent: async (eventData) => {
    if (!useAuthStore.getState().isAuthenticated) return null;

    let newEvent: EventItem;
    if (isSupabaseConfigured) {
      try {
        newEvent = await createEventRemote(eventData);
      } catch (error) {
        console.error('Unable to publish the event:', error);
        return null;
      }
    } else {
      newEvent = {
        ...eventData,
        id: `event-${Date.now()}`,
        current_participants: 1,
        status: 'UPCOMING',
        is_registered: true
      };
    }

    set((state) => {
      const updated = [newEvent, ...state.events.filter((e) => e.id !== newEvent.id)];
      if (!isSupabaseConfigured) persist(updated);
      return { events: updated };
    });
    return newEvent;
  }
}));
