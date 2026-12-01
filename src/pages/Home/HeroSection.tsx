import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Briefcase, Sparkles, Calendar, Users, CheckCircle2, ArrowUpRight } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { SplitText } from '../../components/animations/SplitText';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { formatCompactSalary, formatDate } from '../../lib/utils';
import { EventItem, JobVacancy, Profile } from '../../types';

interface HeroSectionProps {
  alumni?: Profile;
  event?: EventItem;
  job?: JobVacancy;
  members: Profile[];
}

export const HeroSection: React.FC<HeroSectionProps> = ({ alumni, event, job, members }) => {
  const facultyCount = new Set(members.map((m) => m.faculty).filter(Boolean)).size;
  const connectionCount = members.reduce((total, m) => total + (m.connections_count ?? 0), 0);
  const profilePath = (member: Profile) =>
    member.role === 'ALUMNI' ? `/alumni/${member.id}` : `/profile/${member.id}`;

  return (
    <section className="relative pt-12 pb-16 lg:pt-16 lg:pb-24 overflow-hidden border-b border-[#EAEAEA] bg-white">
      {/* Subtle decorative curved lines inspired by modern editorial layouts */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <svg
          className="absolute -top-12 right-0 w-[680px] h-[540px] text-[#EAEAEA]/80"
          viewBox="0 0 600 500"
          fill="none"
        >
          <path
            d="M40 420C140 240 280 280 390 140C470 38 560 40 600 20"
            stroke="currentColor"
            strokeWidth="1.25"
            strokeDasharray="6 6"
          />
          <path
            d="M100 480C220 340 360 360 490 190C550 110 590 95 620 85"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
        <div className="absolute -top-32 left-1/4 w-[480px] h-[480px] bg-[#7865F5]/5 rounded-full blur-3xl" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          {/* Left Column: Editorial Headline & Actions */}
          <div className="lg:col-span-6 flex flex-col items-start">
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8F8F8] text-neutral-800 text-xs font-semibold mb-6 border border-[#EAEAEA]"
            >
              <span className="w-2 h-2 rounded-full bg-[#7865F5] animate-pulse" />
              <span>University Networking & Career Ecosystem</span>
            </motion.div>

            {/* Headline */}
            <h1 className="text-4xl sm:text-5xl lg:text-[54px] font-extrabold text-[#111111] tracking-tight leading-[1.08] mb-6">
              <SplitText text="Your Campus Connections." className="text-[#111111]" />
              <SplitText
                text="Your Future Opportunities."
                delay={0.25}
                className="text-neutral-400 font-semibold mt-1"
              />
            </h1>

            {/* Description */}
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.35 }}
              className="text-base sm:text-lg text-[#929292] max-w-xl font-normal leading-relaxed mb-8"
            >
              Discover inspiring alumni, connect with your campus community, explore events, and unlock career opportunities with CAMPLY.
            </motion.p>

            {/* CTAs */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.45 }}
              className="flex flex-wrap items-center gap-3 w-full sm:w-auto"
            >
              <Link to="/community">
                <Button variant="primary" size="lg" icon={<Users className="w-4 h-4" />}>
                  Explore Community
                </Button>
              </Link>
              <Link to="/careers">
                <Button variant="secondary" size="lg" icon={<Briefcase className="w-4 h-4" />}>
                  Discover Opportunities
                </Button>
              </Link>
            </motion.div>

            {/* Quick Trust / Connection Indicator */}
            {members.length > 0 && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.6, delay: 0.55 }}
                className="flex items-center gap-5 mt-10 pt-6 border-t border-[#EAEAEA] text-xs text-neutral-500"
              >
                <div className="flex -space-x-2.5">
                  {members.slice(0, 4).map((member) => (
                    <Link key={member.id} to={profilePath(member)} aria-label={member.full_name}>
                      <img
                        className="inline-block h-8 w-8 rounded-full ring-2 ring-white object-cover"
                        src={member.avatar_url}
                        alt={member.full_name}
                        width="32"
                        height="32"
                      />
                    </Link>
                  ))}
                </div>
                <div className="flex flex-col">
                  <span className="font-bold text-[#111111]">
                    {members.length} members in the network
                  </span>
                  <span>Students, verified alumni & faculty across {facultyCount} faculties</span>
                </div>
              </motion.div>
            )}
          </div>

          {/* Right Column: Floating Cards Composition */}
          <div className="lg:col-span-6 relative flex items-center justify-center min-h-[470px] sm:min-h-[530px]">
            {/* Background Decorative Rings */}
            <div className="absolute w-[350px] sm:w-[470px] h-[350px] sm:h-[470px] rounded-full border border-[#EAEAEA] -z-0" />
            <div className="absolute w-[250px] sm:w-[350px] h-[250px] sm:h-[350px] rounded-full border border-dashed border-[#EAEAEA] -z-0" />

            {/* Card 1: Alumni profile from the directory */}
            {alumni && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="absolute top-3 left-1 sm:left-4 w-64 sm:w-72 bg-white rounded-3xl p-4 shadow-xl border border-[#EAEAEA] z-20"
              >
                <Link to={`/alumni/${alumni.id}`} className="block">
                  <div className="flex items-center gap-3">
                    <img
                      src={alumni.avatar_url}
                      alt={alumni.full_name}
                      width="48"
                      height="48"
                      className="w-12 h-12 shrink-0 rounded-2xl object-cover border border-neutral-100"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <h5 className="font-bold text-neutral-900 text-xs sm:text-sm truncate">
                          {alumni.full_name}
                        </h5>
                        <RoleBadge role={alumni.role} size="sm" showDot={false} />
                      </div>
                      <p className="text-[11px] text-[#929292] font-medium truncate">
                        {alumni.current_position && alumni.current_company
                          ? `${alumni.current_position} @ ${alumni.current_company}`
                          : alumni.headline || 'Verified alumni'}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 pt-2.5 border-t border-neutral-100 flex items-center justify-between text-[11px]">
                    <span className="text-[#16A36A] font-semibold flex items-center gap-1">
                      <Sparkles className="w-3 h-3" />
                      {alumni.is_mentor_available ? 'Mentorship Open' : 'Alumni Member'}
                    </span>
                    <span className="text-neutral-400 font-medium">
                      {alumni.graduation_year ? `Class of '${String(alumni.graduation_year).slice(-2)}` : 'Verified alumni'}
                    </span>
                  </div>
                </Link>
              </motion.div>
            )}

            {/* Card 2: Upcoming event from the calendar */}
            {event && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.3 }}
                whileHover={{ scale: 1.02, transition: { duration: 0.2 } }}
                className="relative w-72 sm:w-80 bg-white rounded-3xl overflow-hidden shadow-2xl border border-[#EAEAEA] z-10"
              >
                <Link to={`/events/${event.id}`} className="block">
                  <div className="relative h-36 w-full">
                    <img
                      src={event.banner_url}
                      alt={event.title}
                      width="800"
                      height="360"
                      fetchPriority="high"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
                    <span className="absolute top-3 left-3 bg-white/95 backdrop-blur-md text-[#111111] font-bold text-[10px] px-2.5 py-1 rounded-full uppercase tracking-wider">
                      {event.category}
                    </span>
                    <div className="absolute bottom-2.5 left-3 text-white text-xs font-semibold flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5 text-neutral-300" />
                      <span>
                        {formatDate(event.event_date)} • {event.start_time.slice(0, 5)}
                      </span>
                    </div>
                  </div>
                  <div className="p-4">
                    <h5 className="font-bold text-[#111111] text-sm line-clamp-1">{event.title}</h5>
                    <p className="text-xs text-[#929292] mt-1 line-clamp-1">
                      By {event.organizer?.full_name || 'Campus organizer'} •{' '}
                      {event.current_participants} registered
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-neutral-400 line-clamp-1">
                        {event.location}
                      </span>
                      <span className="text-xs font-bold text-[#16A36A] bg-emerald-50 px-2.5 py-1 rounded-full shrink-0">
                        {Math.max(0, event.max_participants - event.current_participants)} seats left
                      </span>
                    </div>
                  </div>
                </Link>
              </motion.div>
            )}

            {/* Card 3: Career opportunity from the job board */}
            {job && (
              <motion.div
                initial={{ opacity: 0, y: -20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.4 }}
                whileHover={{ y: -6, transition: { duration: 0.2 } }}
                className="absolute bottom-3 right-3 sm:right-6 w-72 sm:w-80 max-w-[calc(100%-1.5rem)] bg-white rounded-3xl p-4 shadow-xl border border-[#EAEAEA] z-20"
              >
                <Link to="/careers" className="block">
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <img
                        src={job.company.logo_url}
                        alt={job.company.name}
                        width="40"
                        height="40"
                        className="h-10 w-10 shrink-0 rounded-xl object-cover border border-neutral-100"
                      />
                      <div className="min-w-0">
                        <h5
                          title={job.title}
                          className="line-clamp-2 font-bold leading-tight text-[#111111] text-xs sm:text-sm"
                        >
                          {job.title}
                        </h5>
                        <p
                          title={`${job.company.name} • ${job.location}`}
                          className="truncate text-[11px] text-[#929292]"
                        >
                          {job.company.name} • {job.location}
                        </p>
                      </div>
                    </div>
                    <ArrowUpRight className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                  </div>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-100 pt-2.5 text-[11px]">
                    <span
                      title={job.salary_range || undefined}
                      className="min-w-0 truncate font-semibold text-neutral-800"
                    >
                      {formatCompactSalary(job.salary_range)}
                    </span>
                    <span className="shrink-0 rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                      {job.employment_type}
                    </span>
                  </div>
                </Link>
              </motion.div>
            )}

            {/* Card 4: Connection indicator */}
            {connectionCount > 0 && (
              <motion.div
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.6, delay: 0.5 }}
                className="hidden sm:flex absolute top-[54%] -left-2 -translate-y-1/2 bg-white/95 backdrop-blur-md px-3.5 py-2 rounded-full border border-[#EAEAEA] shadow-md items-center gap-2 text-xs font-semibold text-[#111111] z-30"
              >
                <CheckCircle2 className="w-4 h-4 text-[#7865F5]" />
                <span>{connectionCount.toLocaleString()} Campus Connections</span>
              </motion.div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
