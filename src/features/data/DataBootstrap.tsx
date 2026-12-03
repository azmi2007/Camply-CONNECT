import { useEffect } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { useCareerStore } from '../../store/useCareerStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useEventStore } from '../../store/useEventStore';
import { useMentorshipStore } from '../../store/useMentorshipStore';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';

const reloadDomainStores = async () =>
  Promise.all([
    useEventStore.getState().loadEvents(),
    useCareerStore.getState().loadJobs(),
    useCommunityStore.getState().loadCommunity(),
    useMentorshipStore.getState().loadMentorshipRequests()
  ]);

export const DataBootstrap = () => {
  const userId = useAuthStore((state) => state.user?.id);

  useEffect(() => {
    void reloadDomainStores();

    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (state.user?.id !== previous.user?.id) {
        void reloadDomainStores();
      }
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !userId) return;
    const client = supabase;

    const channel = client
      .channel(`community-live:${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${userId}` },
        () => {
          void useCommunityStore.getState().refreshNotifications();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'connection_requests',
          filter: `receiver_id=eq.${userId}`
        },
        () => {
          void useCommunityStore.getState().loadCommunity();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'connections',
          filter: `connected_user_id=eq.${userId}`
        },
        () => {
          void useCommunityStore.getState().loadCommunity();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'connections',
          filter: `user_id=eq.${userId}`
        },
        () => {
          void useCommunityStore.getState().loadCommunity();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'follows', filter: `follower_id=eq.${userId}` },
        () => {
          void useCommunityStore.getState().loadCommunity();
        }
      )
      .subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [userId]);

  return null;
};

export default DataBootstrap;
