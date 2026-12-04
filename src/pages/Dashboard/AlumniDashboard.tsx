import React, { useState } from 'react';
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
import {
  Users,
  MessageSquare,
  Briefcase,
  Calendar,
  Plus,
  Sparkles
} from 'lucide-react';

export const AlumniDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { events } = useEventStore();
  const { jobs } = useCareerStore();
  const { connectedIds } = useCommunityStore();
  const { requests, updateRequestStatus } = useMentorshipStore();

  const [isEventModalOpen, setIsEventModalOpen] = useState(false);
  const [isJobModalOpen, setIsJobModalOpen] = useState(false);

  const myEvents = events.filter((e) => e.organizer_id === user?.id);
  const myJobs = jobs.filter((j) => j.poster_id === user?.id);
  const myRequests = requests.filter((req) => !user?.id || req.mentor_id === user.id);
  const connectionCount = user?.connections_count ?? connectedIds.length;

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={user?.avatar_url}
            alt="Alumni Avatar"
            className="w-16 h-16 rounded-2xl border border-neutral-200 dark:border-[#2C2F38]"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                Welcome back, {user?.full_name?.split(' ')[0] || 'Alumni'}!
              </h2>
              <RoleBadge role="ALUMNI" size="sm" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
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

      {/* Metrics Row */}
      <div className="flex items-center justify-between -mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#929292]">
          Impact Overview
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-[#20232B] text-neutral-500 dark:text-neutral-400">
          Read Only
        </span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Campus Connections</span>
            <Users className="w-4 h-4 text-purple-500" />
          </div>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{connectionCount}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Verified network</span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Mentorship Inquiries</span>
            <MessageSquare className="w-4 h-4 text-[#7865F5]" />
          </div>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{myRequests.length}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Directed to you</span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Events Organized</span>
            <Calendar className="w-4 h-4 text-indigo-500" />
          </div>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{myEvents.length}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Total workshops</span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400">Job Vacancies</span>
            <Briefcase className="w-4 h-4 text-amber-500" />
          </div>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{myJobs.length}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Published opportunities</span>
        </div>
      </div>

      {/* Main Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Mentorship Requests Management */}
        <div className="lg:col-span-7 bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#7865F5]" />
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">Student Mentorship Inquiries</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-[#7865F5] dark:text-[#A99BFF]">
                Manage
              </span>
            </div>
            <span className="text-xs text-neutral-400 font-medium">Pending Review</span>
          </div>

          <div className="flex flex-col gap-3">
            {myRequests.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4">No mentorship inquiries yet.</p>
            ) : (
              myRequests.map((req) => (
                <div key={req.id} className="p-4 rounded-2xl bg-neutral-50 dark:bg-[#20232B] border border-neutral-100 dark:border-[#2C2F38] flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-neutral-900 dark:text-white text-xs">{req.topic}</h4>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full uppercase bg-amber-100 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300">
                      {req.status}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-600 dark:text-neutral-300 italic">"{req.message}"</p>
                  {req.preferred_schedule && (
                    <p className="text-[11px] text-neutral-400">Preferred: {req.preferred_schedule}</p>
                  )}
                  {req.status === 'PENDING' && (
                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-200/60 dark:border-[#2C2F38] mt-1">
                      <button
                        onClick={() => void updateRequestStatus(req.id, 'REJECTED')}
                        className="px-3 py-1 rounded-full text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200/60 dark:hover:bg-[#2C2F38]"
                      >
                        Decline
                      </button>
                      <button
                        onClick={() => void updateRequestStatus(req.id, 'ACCEPTED')}
                        className="px-3 py-1 rounded-full text-xs font-semibold bg-[#111111] dark:bg-[#8B7CFF] text-white dark:text-[#101114] hover:bg-black dark:hover:bg-[#7865F5]"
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

        {/* Published Jobs by Alumni */}
        <div className="lg:col-span-5 bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-amber-500" />
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">Your Published Vacancies</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/50 text-[#7865F5] dark:text-[#A99BFF]">
                Manage
              </span>
            </div>
            <button
              onClick={() => setIsJobModalOpen(true)}
              className="text-xs text-[#7865F5] dark:text-[#A99BFF] font-semibold hover:underline"
            >
              + Add
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {myJobs.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4">You have not published any vacancies yet.</p>
            ) : (
              myJobs.map((job) => (
                <div key={job.id} className="p-3.5 rounded-2xl border border-neutral-100 dark:border-[#2C2F38] flex items-center justify-between gap-3">
                  <div>
                    <h5 className="font-bold text-neutral-900 dark:text-white text-xs">{job.title}</h5>
                    <p className="text-[11px] text-neutral-400">{job.employment_type} • {job.location}</p>
                  </div>
                  <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                    {job.status}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <CreateEventModal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} />
      <PostJobModal isOpen={isJobModalOpen} onClose={() => setIsJobModalOpen(false)} />
    </div>
  );
};

