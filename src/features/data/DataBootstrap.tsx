import { useEffect } from 'react';
import { useAuthStore } from '../../store/useAuthStore';
import { useCareerStore } from '../../store/useCareerStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useEventStore } from '../../store/useEventStore';
import { useMentorshipStore } from '../../store/useMentorshipStore';

const reloadDomainStores = async () =>
  Promise.all([
    useEventStore.getState().loadEvents(),
    useCareerStore.getState().loadJobs(),
    useCommunityStore.getState().loadCommunity(),
    useMentorshipStore.getState().loadMentorshipRequests()
  ]);

export const DataBootstrap = () => {
  useEffect(() => {
    let active = true;

    const start = async () => {
      await useAuthStore.getState().initializeAuth();
      if (active) await reloadDomainStores();
    };
    void start();

    const unsubscribe = useAuthStore.subscribe((state, previous) => {
      if (state.user?.id !== previous.user?.id) {
        void reloadDomainStores();
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  return null;
};

export default DataBootstrap;
