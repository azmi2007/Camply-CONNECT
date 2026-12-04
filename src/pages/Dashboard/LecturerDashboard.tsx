import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useEventStore } from '../../store/useEventStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { Button } from '../../components/ui/Button';
import { CreateEventModal } from '../../components/forms/CreateEventModal';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchProfileNetwork } from '../../lib/supabase/api';
import { 
  BookOpen, 
  Users, 
  Calendar, 
  Plus, 
  Bell, 
  UserPlus,
  CalendarDays
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

export const LecturerDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { events } = useEventStore();
  const { members, connectedIds, followingIds, sentRequestIds, sendConnectionRequest } = useCommunityStore();
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [followersCount, setFollowersCount] = useState(user?.followers_count ?? 0);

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

  const academicEvents = events.filter((e) => e.category === 'Seminar' || e.category === 'Academic');

  const upcomingSchedule = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return academicEvents
      .filter((event) => event.event_date >= today)
      .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time))
      .slice(0, 4);
  }, [academicEvents]);

  const recommendedConnections = useMemo(() => {
    if (!user?.id) return [];
    const excluded = new Set([user.id, ...connectedIds, ...sentRequestIds]);
    return members
      .filter((member) => !excluded.has(member.id))
      .sort((a, b) => (b.mutual_connections ?? 0) - (a.mutual_connections ?? 0))
      .slice(0, 3);
  }, [user?.id, members, connectedIds, sentRequestIds]);

  const stats = [
    { label: 'Connections', value: connectedIds.length, icon: Users, iconClass: 'text-[#7865F5]', hint: 'Campus network' },
    { label: 'Followers', value: followersCount, icon: UserPlus, iconClass: 'text-emerald-600', hint: 'Following your updates' },
    { label: 'Following', value: followingIds.length, icon: BookOpen, iconClass: 'text-amber-500', hint: 'Profiles you follow' },
    { label: 'Upcoming Events', value: upcomingSchedule.length, icon: CalendarDays, iconClass: 'text-blue-600', hint: 'Academic schedule' }
  ];

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
      <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={user?.avatar_url}
            alt="Lecturer Avatar"
            className="w-16 h-16 rounded-2xl border border-neutral-200"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#111111] tracking-tight">
                {user?.full_name || 'Dr. Marcus Vance'}
              </h2>
              <RoleBadge role="LECTURER" size="sm" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 mt-1">
              {user?.department || 'Computer Systems & Architecture'} • {user?.university} • NIDN: {user?.lecturer_id || 'LEC-40918'}
            </p>
          </div>
        </div>

        <Button
          variant="primary"
          size="md"
          onClick={() => setIsEventModalOpen(true)}
          icon={<Plus className="w-4 h-4" />}
        >
          Publish Academic Event
        </Button>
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
        <div className="lg:col-span-8 bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#16A36A]" />
              <h3 className="font-bold text-neutral-900 text-base">Faculty & Academic Events</h3>
            </div>
            <button
              onClick={() => setIsEventModalOpen(true)}
              className="text-xs text-[#7865F5] font-semibold hover:underline"
            >
              + Create Event
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {academicEvents.map((ev) => (
              <div
                key={ev.id}
                className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 flex items-center justify-between gap-4"
              >
                <div>
                  <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md uppercase">
                    {ev.category}
                  </span>
                  <h4 className="font-bold text-neutral-900 text-sm mt-1">{ev.title}</h4>
                  <p className="text-xs text-neutral-400 mt-1">
                    {formatDate(ev.event_date)} • {ev.start_time} • {ev.location}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-bold text-neutral-900 block">
                    {ev.current_participants} / {ev.max_participants}
                  </span>
                  <span className="text-[10px] text-neutral-400">Registered Students</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <CalendarDays className="w-4 h-4 text-blue-600" />
                <h3 className="font-bold text-neutral-900 text-base">Upcoming Schedule</h3>
              </div>
              <Link to="/calendar" className="text-xs font-semibold text-[#7865F5] hover:underline">
                Calendar
              </Link>
            </div>
            {upcomingSchedule.length === 0 ? (
              <p className="text-xs text-neutral-400">No upcoming academic events.</p>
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

          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Bell className="w-4 h-4 text-emerald-600" />
              <h3 className="font-bold text-neutral-900 text-base">Campus Announcements</h3>
            </div>
            <p className="text-xs text-neutral-500 mb-4 leading-relaxed">
              Broadcast thesis deadlines, symposium calls for papers, and lab hours to students.
            </p>
            <Button variant="outline" size="sm" className="w-full">
              Draft Department Notice
            </Button>
          </div>
        </div>
      </div>

      <CreateEventModal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} />
    </div>
  );
};
