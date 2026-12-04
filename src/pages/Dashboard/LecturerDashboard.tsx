import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '../../store/useAuthStore';
import { useEventStore } from '../../store/useEventStore';
import { useMentorshipStore } from '../../store/useMentorshipStore';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { Button } from '../../components/ui/Button';
import { CreateEventModal } from '../../components/forms/CreateEventModal';
import {
  BookOpen,
  Calendar,
  Plus,
  Bell
} from 'lucide-react';
import { formatDate } from '../../lib/utils';

export const LecturerDashboard: React.FC = () => {
  const { user } = useAuthStore();
  const { events } = useEventStore();
  const { requests } = useMentorshipStore();
  const [isEventModalOpen, setIsEventModalOpen] = useState(false);

  const academicEvents = events.filter(
    (e) => e.organizer_id === user?.id || e.category === 'Seminar' || e.category === 'Academic'
  );
  const totalAttendees = academicEvents.reduce((sum, ev) => sum + ev.current_participants, 0);
  const totalCapacity = academicEvents.reduce((sum, ev) => sum + ev.max_participants, 0);
  const occupancyPercent = totalCapacity > 0 ? Math.round((totalAttendees / totalCapacity) * 100) : 0;
  const mentoredStudents = requests.filter(
    (req) => req.mentor_id === user?.id && req.status === 'ACCEPTED'
  ).length;
  const pendingMentorships = requests.filter(
    (req) => req.mentor_id === user?.id && req.status === 'PENDING'
  ).length;

  return (
    <div className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col gap-8">
      {/* Top Banner */}
      <div className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 sm:p-8 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <UserAvatar
            src={user?.avatar_url}
            alt="Lecturer Avatar"
            className="w-16 h-16 rounded-2xl border border-neutral-200 dark:border-[#2C2F38]"
          />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-2xl font-extrabold text-[#111111] dark:text-white tracking-tight">
                {user?.full_name || 'Lecturer'}
              </h2>
              <RoleBadge role="LECTURER" size="sm" />
            </div>
            <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
              {[
                user?.department || user?.major,
                user?.university,
                user?.lecturer_id ? `NIDN/NIP: ${user.lecturer_id}` : null
              ]
                .filter(Boolean)
                .join(' • ') || 'Lecturer Workspace'}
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

      {/* Metrics Row */}
      <div className="flex items-center justify-between -mb-4">
        <span className="text-xs font-bold uppercase tracking-wider text-[#929292]">
          Academic Analytics
        </span>
        <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-neutral-100 dark:bg-[#20232B] text-neutral-500 dark:text-neutral-400">
          Read Only
        </span>
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Active Academic Events</span>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{academicEvents.length}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Seminars &amp; Defense</span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Total Student Attendees</span>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{totalAttendees}</span>
          <span className="text-[11px] text-emerald-600 dark:text-emerald-400 block mt-1">
            {totalCapacity > 0 ? `${occupancyPercent}% seat occupancy` : 'Across academic events'}
          </span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Active Mentees</span>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{mentoredStudents}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Accepted mentorships</span>
        </div>

        <div className="bg-white dark:bg-[#181A20] p-5 rounded-2xl border border-neutral-200/80 dark:border-[#2C2F38] shadow-2xs">
          <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 block mb-1">Pending Inquiries</span>
          <span className="text-2xl font-bold text-neutral-900 dark:text-white">{pendingMentorships}</span>
          <span className="text-[11px] text-neutral-400 block mt-1">Awaiting response</span>
        </div>
      </div>

      {/* Two Column Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Managed Events */}
        <div className="lg:col-span-8 bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#16A36A]" />
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">Faculty &amp; Academic Events</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                Manage
              </span>
            </div>
            <button
              onClick={() => setIsEventModalOpen(true)}
              className="text-xs text-[#7865F5] dark:text-[#A99BFF] font-semibold hover:underline"
            >
              + Create Event
            </button>
          </div>

          <div className="flex flex-col gap-3">
            {academicEvents.length === 0 ? (
              <p className="text-xs text-neutral-400 py-4">No academic events published yet.</p>
            ) : (
              academicEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="p-4 rounded-2xl bg-neutral-50 dark:bg-[#20232B] border border-neutral-100 dark:border-[#2C2F38] flex items-center justify-between gap-4"
                >
                  <div>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 px-2 py-0.5 rounded-md uppercase">
                      {ev.category}
                    </span>
                    <h4 className="font-bold text-neutral-900 dark:text-white text-sm mt-1">{ev.title}</h4>
                    <p className="text-xs text-neutral-400 mt-1">
                      {formatDate(ev.event_date)} • {ev.start_time} • {ev.location}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-neutral-900 dark:text-white block">
                      {ev.current_participants} / {ev.max_participants}
                    </span>
                    <span className="text-[10px] text-neutral-400">Registered Students</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Department Announcements & Advising */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          <div className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Bell className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">Campus Announcements</h3>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                Manage
              </span>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-4 leading-relaxed">
              Broadcast thesis deadlines, symposium calls for papers, and lab hours to students.
            </p>
            <Link to="/announcements" className="block">
              <Button variant="outline" size="sm" className="w-full">
                Open Campus Announcements
              </Button>
            </Link>
          </div>

          <div className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-[#7865F5]" />
              <h3 className="font-bold text-neutral-900 dark:text-white text-base">Academic Advising</h3>
            </div>
            <p className="text-xs text-neutral-500 dark:text-neutral-400 mb-3 leading-relaxed">
              {[user?.faculty, user?.department || user?.major].filter(Boolean).join(' • ') ||
                'Add your faculty and department in Settings.'}
            </p>
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full ${
                  user?.is_mentor_available
                    ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40'
                    : 'text-neutral-600 dark:text-neutral-300 bg-neutral-100 dark:bg-[#20232B]'
                }`}
              >
                {user?.is_mentor_available ? 'Open for Student Mentorship' : 'Mentorship Paused'}
              </span>
            </div>
            <Link to="/settings" className="block">
              <Button variant="secondary" size="sm" className="w-full">
                Update Advising Profile
              </Button>
            </Link>
          </div>
        </div>
      </div>

      <CreateEventModal isOpen={isEventModalOpen} onClose={() => setIsEventModalOpen(false)} />
    </div>
  );
};

