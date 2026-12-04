import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useEventStore } from '../../store/useEventStore';
import { useCareerStore } from '../../store/useCareerStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { Button } from '../../components/ui/Button';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import { fetchProfileNetwork } from '../../lib/supabase/api';
import { 
  Calendar, 
  Briefcase, 
  Sparkles, 
  Bookmark, 
  Users,
  UserPlus,
  CalendarDays,
  ArrowRight
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

export const StudentDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { events } = useEventStore();
  const { jobs } = useCareerStore();
  const { members, connectedIds, followingIds, sentRequestIds, sendConnectionRequest } = useCommunityStore();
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

  const registeredEvents = events.filter((e) => e.is_registered);
  const savedJobs = jobs.filter((j) => j.is_saved);
  const recommendedMentors = members.filter((m) => m.is_mentor_available).slice(0, 2);

  const upcomingSchedule = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return events
      .filter((event) => event.is_registered && event.event_date >= today)
      .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time))
      .slice(0, 4);
  }, [events]);

  const recommendedConnections = useMemo(() => {
    if (!user?.id) return [];
    const excluded = new Set([user.id, ...connectedIds, ...sentRequestIds]);
    return members
      .filter((member) => !excluded.has(member.id))
      .sort((a, b) => (b.mutual_connections ?? 0) - (a.mutual_connections ?? 0))
      .slice(0, 3);
  }, [user?.id, members, connectedIds, sentRequestIds]);

  const stats = [
    {
      label: 'Connections',
      value: connectedIds.length,
      icon: Users,
      iconClass: 'text-[#7865F5]',
      hint: 'People in your network'
    },
    {
      label: 'Followers',
      value: followersCount,
      icon: UserPlus,
      iconClass: 'text-emerald-600',
      hint: 'Following your updates'
    },
    {
      label: 'Following',
      value: followingIds.length,
      icon: Sparkles,
      iconClass: 'text-amber-500',
      hint: 'Profiles you follow'
    },
    {
      label: 'Registered Events',
      value: registeredEvents.length,
      icon: CalendarDays,
      iconClass: 'text-blue-600',
      hint: 'On your schedule'
    }
  ];

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
      <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={user?.avatar_url}
            alt="User avatar"
            className="w-16 h-16 rounded-2xl border border-neutral-200"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#111111] tracking-tight">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Student'}!
              </h2>
              <RoleBadge role="STUDENT" size="sm" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 mt-1">
              {user?.major || 'Informatics Engineering'} • Class of {user?.expected_graduation_year || 2027} • {user?.university}
            </p>
          </div>
        </div>

        <div className="bg-neutral-50 rounded-2xl p-4 border border-neutral-100 min-w-[240px]">
          <div className="flex items-center justify-between text-xs mb-1.5 font-bold">
            <span className="text-neutral-700">Profile Completion</span>
            <span className="text-[#7865F5]">85%</span>
          </div>
          <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
            <div className="w-[85%] h-full bg-[#7865F5] rounded-full" />
          </div>
          <p className="text-[11px] text-neutral-400 mt-2">Add your portfolio URL to reach 100%</p>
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
        <div className="lg:col-span-8 flex flex-col gap-8">
          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#7865F5]" />
                <h3 className="font-bold text-neutral-900 text-base">Your Registered Events</h3>
              </div>
              <Link to="/events" className="text-xs font-semibold text-[#7865F5] hover:underline">
                Browse More
              </Link>
            </div>

            {registeredEvents.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4">No events registered yet.</p>
            ) : (
              <div className="flex flex-col gap-3">
                {registeredEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="p-4 rounded-2xl bg-neutral-50 border border-neutral-100 flex items-center justify-between gap-4"
                  >
                    <div>
                      <span className="text-[10px] font-bold text-[#7865F5] bg-purple-50 px-2 py-0.5 rounded-md uppercase">
                        {ev.category}
                      </span>
                      <h4 className="font-bold text-neutral-900 text-sm mt-1">{ev.title}</h4>
                      <p className="text-xs text-neutral-400 flex items-center gap-2 mt-1">
                        <span>{formatDate(ev.event_date)}</span>
                        <span>•</span>
                        <span>{ev.location}</span>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-emerald-600 bg-emerald-50 px-3 py-1 rounded-full shrink-0">
                      Confirmed
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Briefcase className="w-4 h-4 text-amber-500" />
                <h3 className="font-bold text-neutral-900 text-base">Recommended Internships</h3>
              </div>
              <Link to="/careers" className="text-xs font-semibold text-[#7865F5] hover:underline">
                View All Vacancies
              </Link>
            </div>

            <div className="flex flex-col gap-3">
              {jobs.slice(0, 3).map((job) => (
                <div
                  key={job.id}
                  className="p-4 rounded-2xl border border-neutral-100 hover:border-neutral-300 transition-colors flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3">
                    <img
                      src={job.company.logo_url}
                      alt={job.company.name}
                      className="w-10 h-10 rounded-xl object-cover border border-neutral-200"
                    />
                    <div>
                      <h4 className="font-bold text-neutral-900 text-sm">{job.title}</h4>
                      <p className="text-xs text-neutral-500">
                        {job.company.name} • {job.employment_type} • {job.salary_range}
                      </p>
                    </div>
                  </div>
                  <Link to="/careers">
                    <Button variant="secondary" size="sm">
                      Apply
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-4 flex flex-col gap-8">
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
              <p className="text-xs text-neutral-400">No upcoming registered events.</p>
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
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#7865F5]" />
                <h3 className="font-bold text-neutral-900 text-base">Recommended Mentors</h3>
              </div>
              <Link to="/mentorship" className="text-xs font-semibold text-[#7865F5] hover:underline">
                Explore
              </Link>
            </div>

            <div className="flex flex-col gap-4">
              {recommendedMentors.map((mentor) => (
                <div key={mentor.id} className="p-3.5 rounded-2xl bg-neutral-50 border border-neutral-100">
                  <div className="flex items-center gap-3 mb-2">
                    <UserAvatar
                      src={mentor.avatar_url}
                      alt={mentor.full_name}
                      className="w-10 h-10 rounded-xl"
                    />
                    <div>
                      <h5 className="font-bold text-neutral-900 text-xs">{mentor.full_name}</h5>
                      <p className="text-[11px] text-neutral-400">{mentor.headline}</p>
                    </div>
                  </div>
                  <Link to="/mentorship">
                    <button className="w-full mt-2 py-1.5 rounded-lg text-xs font-semibold bg-white border border-neutral-200 text-neutral-800 hover:border-neutral-300">
                      Request Mentorship
                    </button>
                  </Link>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-3xl border border-[#EAEAEA] p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Bookmark className="w-4 h-4 text-neutral-500" />
              <h3 className="font-bold text-neutral-900 text-base">Saved Opportunities</h3>
            </div>
            <p className="text-xs text-neutral-500 mb-3">
              You have {savedJobs.length} saved jobs in your career tracker.
            </p>
            <Link to="/careers">
              <Button variant="outline" size="sm" className="w-full">
                Review Saved Vacancies
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
