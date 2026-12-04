import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useEventStore } from '../../store/useEventStore';
import { useCareerStore } from '../../store/useCareerStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { useMentorshipStore } from '../../store/useMentorshipStore';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { Button } from '../../components/ui/Button';
import { CreateEventModal } from '../../components/forms/CreateEventModal';
import { PostJobModal } from '../../components/forms/PostJobModal';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchProfileNetwork } from '../../lib/supabase/api';
import { 
  MessageSquare, 
  Briefcase, 
  Calendar, 
  Plus, 
  Sparkles, 
  Users,
  UserPlus,
  CalendarDays
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

export const AlumniDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { events } = useEventStore();
  const { jobs } = useCareerStore();
  const { requests, updateRequestStatus } = useMentorshipStore();
  const { members, connectedIds, followingIds, sentRequestIds, sendConnectionRequest } = useCommunityStore();
  const [followersCount, setFollowersCount] = useState(user?.followers_count ?? 0);

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);

  useEffect(() => {
    if (!user?.id) return;
    if (!isSupabaseConfigured) {
      setFollowersCount(user.followers_count ?? 0);
      return;
    }
    let cancelled = false;
    fetchProfileNetwork(user.id)
      .then((network) => {
        if (!cancelled) setFollowersCount(network.followers.length);
      })
      .catch(() => {
        if (!cancelled) setFollowersCount(user.followers_count ?? 0);
      });
    return () => {
      cancelled = true;
    };
  }, [user?.id, user?.followers_count]);

  const myEvents = events.filter((e) => e.organizer_id === user?.id || e.category === 'Workshop');
  const myJobs = jobs.filter((j) => j.poster_id === user?.id || j.employment_type === 'Internship');
  const myRequests = requests.filter((req) => !user?.id || req.mentor_id === user.id);

  const upcomingSchedule = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return myEvents
      .filter((event) => event.event_date >= today)
      .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time))
      .slice(0, 4);
  }, [myEvents]);

  const recommendedConnections = useMemo(() => {
    if (!user?.id) return [];
    const excluded = new Set([user.id, ...connectedIds, ...sentRequestIds]);
    return members
      .filter((member) => !excluded.has(member.id))
      .sort((a, b) => (b.mutual_connections ?? 0) - (a.mutual_connections ?? 0))
      .slice(0, 3);
  }, [user?.id, members, connectedIds, sentRequestIds]);

  const stats = [
    { label: 'Connections', value: connectedIds.length, icon: Users, iconClass: 'text-[#7865F5]', hint: 'Your network' },
    { label: 'Followers', value: followersCount, icon: UserPlus, iconClass: 'text-emerald-600', hint: 'People following you' },
    { label: 'Mentorship Inquiries', value: myRequests.length, icon: MessageSquare, iconClass: 'text-[#7865F5]', hint: 'Directed to you' },
    { label: 'Upcoming Events', value: upcomingSchedule.length, icon: CalendarDays, iconClass: 'text-amber-500', hint: 'On your calendar' }
  ];

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
      <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={user?.avatar_url}
            alt="Alumni Avatar"
            className="w-16 h-16 rounded-2xl border border-neutral-200"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#111111] tracking-tight">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Alumni'}!
              </h2>
              <RoleBadge role="ALUMNI" size="sm" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 mt-1">
              {[
                user?.current_position && user?.current_company
                  ? `${user.current_position} at ${user.current_company}`
                  : user?.current_position || user?.current_company,
                user?.graduation_year ? `Class of ${user.graduation_year}` : null,
                user?.university
              ]
                .filter(Boolean)
                .join(' • ') || 'Alumni Workspace'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setIsEventModalOpen(true)}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Host Workshop
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsJobModalOpen(true)}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Post Vacancy
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="bg-white p-5 rounded-2xl border border-neutral-200/80 shadow-2xs">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-neutral-400">{stat.label}</span>
                <Icon className={`w-4 h-4 ${stat.iconClass}`} />
              </div>
              <span className="text-2xl font-bold text-neutral-900">{stat.value}</span>
              <span className="text-[11px] text-neutral-400 block mt-1">{stat.hint}</span>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#7865F5]" />
              <h3 className="font-bold text-neutral-900 text-base">Student Mentorship Inquiries</h3>
            </div>
            <span className="text-xs text-neutral-400 font-medium">Pending Review</span>
          </div>

          <div className="flex flex-col gap-3">
            {myRequests.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4">No mentorship inquiries yet.</p>
            ) : (
              myRequests.map((req) => (
                <div key={req.id} className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-neutral-900 text-xs">{req.topic}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-amber-100 text-amber-800">
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 italic">"{req.message}"</p>
                  {req.preferred_schedule && (
                    <p className="text-[11px] text-neutral-400">Preferred: {req.preferred_schedule}</p>
                  )}
                  {req.status === 'PENDING' && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200/60 mt-1">
                      <button
                        onClick={() => void updateRequestStatus(req.id, 'REJECTED')}
                        className="px-3 py-1 rounded-full text-xs font-semibold text-neutral-600 hover:bg-neutral-200/60"
                      >
                        Decline
                      </button>
                      <button
                        onClick={() => void updateRequestStatus(req.id, 'ACCEPTED')}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-[#111111] text-white hover:bg-black"
                      >
                        Accept Mentee
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col gap-8">
          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#7865F5]" />
                <h3 className="font-bold text-neutral-900 text-base">Upcoming Schedule</h3>
              </div>
              <Link to="/calendar" className="text-xs font-semibold text-[#7865F5] hover:underline">
                Calendar
              </Link>
            </div>
            {upcomingSchedule.length === 0 ? (
              <p className="text-xs text-neutral-400">No upcoming events on your calendar.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {upcomingSchedule.map((event) => (
                  <Link
                    key={event.id}
                    to={`/events/${event.id}`}
                    className="p-3 rounded-2xl bg-neutral-50 border border-neutral-100 hover:border-neutral-300 transition-colors"
                  >
                    <p className="text-[11px] font-semibold text-[#7865F5]">
                      {formatDate(event.event_date)} • {event.start_time}
                    </p>
                    <p className="text-xs font-bold text-neutral-900 mt-0.5 line-clamp-1">{event.title}</p>
                    <p className="text-[11px] text-neutral-400 mt-0.5 line-clamp-1">{event.location}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#7865F5]" />
                <h3 className="font-bold text-neutral-900 text-base">Recommended Connections</h3>
              </div>
              <Link to="/community" className="text-xs font-semibold text-[#7865F5] hover:underline">
                Explore
              </Link>
            </div>
            <div className="flex flex-col gap-3">
              {recommendedConnections.length === 0 ? (
                <p className="text-xs text-neutral-400">No recommendations right now.</p>
              ) : (
                recommendedConnections.map((member) => (
                  <div key={member.id} className="p-3 rounded-2xl bg-neutral-50 border border-neutral-100">
                    <div className="flex items-center gap-3">
                      <UserAvatar src={member.avatar_url} alt={member.full_name} className="w-10 h-10 rounded-xl" />
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-neutral-900 truncate">{member.full_name}</p>
                        <p className="text-[11px] text-neutral-400 truncate">{member.headline || member.role}</p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-[11px] text-neutral-400">
                        {member.mutual_connections ?? 0} mutual
                      </span>
                      <button
                        type="button"
                        onClick={() => void sendConnectionRequest(member.id)}
                        className="text-[11px] font-semibold px-3 py-1.5 rounded-full bg-white border border-neutral-200 text-neutral-800 hover:border-neutral-300"
                      >
                        Connect
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-amber-500" />
            <h3 className="font-bold text-neutral-900 text-base">Your Published Vacancies</h3>
          </div>
          <button
            onClick={() => setIsJobModalOpen(true)}
            className="text-xs text-[#7865F5] font-semibold hover:underline"
          >
            + Add
          </button>
        </div>

        <div className="flex flex-col gap-3">
          {myJobs.map((job) => (
            <div key={job.id} className="p-3.5 rounded-2xl border border-neutral-100 flex items-center justify-between gap-3">
              <div>
                <h5 className="font-bold text-neutral-900 text-xs">{job.title}</h5>
                <p className="text-[11px] text-neutral-400">{job.employment_type} • {job.location}</p>
              </div>
              <span className="text-[11px] font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                Active
              </span>
            </div>
          ))}
        </div>
      </div>

      <CreateEventModal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} />
      <PostJobModal isOpen={isJobModalOpen} onClose={() => setIsJobModalOpen(false)} />
    </div>
  );
};
