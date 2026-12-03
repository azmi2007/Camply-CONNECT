import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Settings } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/useAuthStore';
import { useCommunityStore } from '../../store/useCommunityStore';
import { isSupabaseConfigured } from '../../lib/supabase/client';

const parseCommaList = (value: string): string[] =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export const SettingsPage: React.FC = () => {
  const { user, roleAssignments, updateProfile } = useAuthStore();
  const loadCommunity = useCommunityStore((state) => state.loadCommunity);

  const [fullName, setFullName] = useState(user?.full_name || '');
  const [avatarUrl, setAvatarUrl] = useState(user?.avatar_url || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [faculty, setFaculty] = useState(user?.faculty || '');
  const [majorOrDept, setMajorOrDept] = useState(
    user?.role === 'LECTURER' ? user.department || user.major || '' : user?.major || ''
  );
  const [location, setLocation] = useState(user?.location || '');
  const [industry, setIndustry] = useState(user?.industry || '');
  const [currentCompany, setCurrentCompany] = useState(user?.current_company || '');
  const [currentPosition, setCurrentPosition] = useState(user?.current_position || '');
  const [skillsText, setSkillsText] = useState((user?.skills || []).join(', '));
  const [isMentorAvailable, setIsMentorAvailable] = useState(Boolean(user?.is_mentor_available));
  const [mentorExpertiseText, setMentorExpertiseText] = useState(
    (user?.mentor_expertise || []).join(', ')
  );
  const [linkedinUrl, setLinkedinUrl] = useState(user?.linkedin_url || '');
  const [githubUrl, setGithubUrl] = useState(user?.github_url || '');
  const [portfolioUrl, setPortfolioUrl] = useState(user?.portfolio_url || '');
  const [institutionalId, setInstitutionalId] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const roleAssignment = roleAssignments.find((assignment) => assignment.role === user?.role);
  const roleStatus = roleAssignment?.verification_status || user?.role_verification_status;
  const canEditInstitutionalId =
    user?.role !== 'ADMIN' && (roleStatus === 'PENDING' || roleStatus === 'REJECTED');
  const canMentor = user?.role === 'ALUMNI' || user?.role === 'LECTURER';

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setAvatarUrl(user.avatar_url || '');
    setHeadline(user.headline || '');
    setBio(user.bio || '');
    setUniversity(user.university || '');
    setFaculty(user.faculty || '');
    setMajorOrDept(
      user.role === 'LECTURER' ? user.department || user.major || '' : user.major || ''
    );
    setLocation(user.location || '');
    setIndustry(user.industry || '');
    setCurrentCompany(user.current_company || '');
    setCurrentPosition(user.current_position || '');
    setSkillsText((user.skills || []).join(', '));
    setIsMentorAvailable(Boolean(user.is_mentor_available));
    setMentorExpertiseText((user.mentor_expertise || []).join(', '));
    setLinkedinUrl(user.linkedin_url || '');
    setGithubUrl(user.github_url || '');
    setPortfolioUrl(user.portfolio_url || '');
    setInstitutionalId(
      user.role === 'STUDENT'
        ? user.student_id || ''
        : user.role === 'ALUMNI'
          ? user.alumni_id || ''
          : user.role === 'LECTURER'
            ? user.lecturer_id || ''
            : ''
    );
  }, [user]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setNotice(null);
    if (!fullName.trim()) {
      setError('Full name is required.');
      return;
    }
    if (canEditInstitutionalId && !institutionalId.trim()) {
      setError('Enter your institutional identifier before submitting for review.');
      return;
    }

    setIsLoading(true);
    try {
      const result = await updateProfile({
        full_name: fullName,
        avatar_url: avatarUrl,
        headline,
        bio,
        university,
        faculty,
        major: majorOrDept,
        ...(user?.role === 'LECTURER' ? { department: majorOrDept } : {}),
        location,
        industry,
        ...(user?.role === 'ALUMNI'
          ? { current_company: currentCompany, current_position: currentPosition }
          : {}),
        skills: parseCommaList(skillsText),
        ...(canMentor
          ? {
              is_mentor_available: isMentorAvailable,
              mentor_expertise: parseCommaList(mentorExpertiseText)
            }
          : {}),
        linkedin_url: linkedinUrl,
        github_url: githubUrl,
        portfolio_url: portfolioUrl,
        ...(canEditInstitutionalId && user?.role === 'STUDENT'
          ? { student_id: institutionalId.trim() }
          : {}),
        ...(canEditInstitutionalId && user?.role === 'ALUMNI'
          ? { alumni_id: institutionalId.trim() }
          : {}),
        ...(canEditInstitutionalId && user?.role === 'LECTURER'
          ? { lecturer_id: institutionalId.trim() }
          : {})
      });
      if (!result.success) {
        setError(result.error || 'Unable to save profile changes.');
        return;
      }

      if (isSupabaseConfigured) {
        void loadCommunity();
      }
      setNotice('Profile changes saved.');
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save profile changes.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="py-10 max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
      <section className="bg-white dark:bg-[#181A20] rounded-3xl border border-[#EAEAEA] dark:border-[#2C2F38] p-6 sm:p-8">
        <header className="flex items-center gap-3 mb-6">
          <div className="w-11 h-11 rounded-2xl bg-neutral-100 dark:bg-[#20232B] flex items-center justify-center">
            <Settings aria-hidden="true" className="w-5 h-5 text-neutral-600 dark:text-neutral-300" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-[#111111] dark:text-[#F5F5F5] tracking-tight">
              Account Settings &amp; Profile Management
            </h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">
              Manage your campus profile, career links, and mentorship availability.
            </p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          {/* Avatar preview & URL */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-4 rounded-2xl border border-neutral-100 dark:border-[#2C2F38] bg-neutral-50/60 dark:bg-[#20232B]/50 p-4">
            <img
              src={avatarUrl || user?.avatar_url}
              alt={fullName || 'Profile avatar'}
              className="h-14 w-14 rounded-2xl object-cover border border-neutral-200 dark:border-[#2C2F38] shrink-0"
            />
            <div className="flex-1 min-w-0">
              <label
                htmlFor="settings-avatar"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Profile photo URL
              </label>
              <input
                id="settings-avatar"
                type="url"
                value={avatarUrl}
                onChange={(event) => setAvatarUrl(event.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-white dark:bg-[#20232B] dark:text-white px-3.5 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-name"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Full name *
              </label>
              <input
                id="settings-name"
                type="text"
                autoComplete="name"
                required
                value={fullName}
                onChange={(event) => setFullName(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-email"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Account email
              </label>
              <input
                id="settings-email"
                type="email"
                value={user?.email || ''}
                readOnly
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] bg-neutral-50 dark:bg-[#20232B] dark:text-neutral-300 px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {canEditInstitutionalId && user && (
            <div>
              <label
                htmlFor="settings-institutional-id"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                {user.role === 'STUDENT'
                  ? 'Student ID (NIM)'
                  : user.role === 'ALUMNI'
                    ? 'Alumni ID (NIM)'
                    : 'Lecturer ID (NIDN/NIP)'}
              </label>
              <input
                id="settings-institutional-id"
                type="text"
                required
                value={institutionalId}
                onChange={(event) => setInstitutionalId(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
              <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                Update this identifier before the administrator reviews your role request.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="settings-headline"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Headline
            </label>
            <input
              id="settings-headline"
              type="text"
              value={headline}
              onChange={(event) => setHeadline(event.target.value)}
              placeholder="e.g. Computer Science Student | Full-Stack Developer"
              className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-university"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                University
              </label>
              <input
                id="settings-university"
                type="text"
                value={university}
                onChange={(event) => setUniversity(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-faculty"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Faculty
              </label>
              <input
                id="settings-faculty"
                type="text"
                value={faculty}
                onChange={(event) => setFaculty(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-major"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                {user?.role === 'LECTURER' ? 'Department' : 'Department or major'}
              </label>
              <input
                id="settings-major"
                type="text"
                value={majorOrDept}
                onChange={(event) => setMajorOrDept(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="settings-location"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Location
              </label>
              <input
                id="settings-location"
                type="text"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                placeholder="e.g. Jakarta, Indonesia"
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-industry"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Industry / Focus
              </label>
              <input
                id="settings-industry"
                type="text"
                value={industry}
                onChange={(event) => setIndustry(event.target.value)}
                placeholder="e.g. Software Engineering, FinTech"
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
          </div>

          {user?.role === 'ALUMNI' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="settings-company"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Current company
                </label>
                <input
                  id="settings-company"
                  type="text"
                  value={currentCompany}
                  onChange={(event) => setCurrentCompany(event.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </div>
              <div>
                <label
                  htmlFor="settings-position"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Current position
                </label>
                <input
                  id="settings-position"
                  type="text"
                  value={currentPosition}
                  onChange={(event) => setCurrentPosition(event.target.value)}
                  className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="settings-skills"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              Skills (comma-separated)
            </label>
            <input
              id="settings-skills"
              type="text"
              value={skillsText}
              onChange={(event) => setSkillsText(event.target.value)}
              placeholder="React, TypeScript, UI/UX, Data Analysis"
              className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
            />
          </div>

          {canMentor && (
            <div className="rounded-2xl border border-neutral-100 dark:border-[#2C2F38] p-4 space-y-3">
              <label className="flex items-center gap-2.5 text-xs font-semibold text-neutral-800 dark:text-neutral-200">
                <input
                  type="checkbox"
                  checked={isMentorAvailable}
                  onChange={(event) => setIsMentorAvailable(event.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 text-[#7865F5] focus:ring-[#7865F5]"
                />
                Available for 1-on-1 student mentorship
              </label>
              <div>
                <label
                  htmlFor="settings-mentor-expertise"
                  className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
                >
                  Mentorship topics (comma-separated)
                </label>
                <input
                  id="settings-mentor-expertise"
                  type="text"
                  value={mentorExpertiseText}
                  onChange={(event) => setMentorExpertiseText(event.target.value)}
                  placeholder="Portfolio Review, Interview Prep, Career Transition"
                  className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="settings-bio"
              className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
            >
              About
            </label>
            <textarea
              id="settings-bio"
              rows={4}
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="settings-linkedin"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                LinkedIn URL
              </label>
              <input
                id="settings-linkedin"
                type="url"
                value={linkedinUrl}
                onChange={(event) => setLinkedinUrl(event.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-github"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                GitHub URL
              </label>
              <input
                id="settings-github"
                type="url"
                value={githubUrl}
                onChange={(event) => setGithubUrl(event.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
            <div>
              <label
                htmlFor="settings-portfolio"
                className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5"
              >
                Portfolio URL
              </label>
              <input
                id="settings-portfolio"
                type="url"
                value={portfolioUrl}
                onChange={(event) => setPortfolioUrl(event.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </p>
          )}
          {notice && (
            <p role="status" className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </p>
          )}
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Role and verification decisions can only be changed by an authorized administrator.
          </p>
          <Button type="submit" isLoading={isLoading} className="self-start">
            Save profile
          </Button>
        </form>

        <div className="mt-8 border-t border-neutral-100 dark:border-[#2C2F38] pt-5">
          <h2 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 mb-1">
            Security &amp; preferences
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Password recovery is available from the sign-in page. Notification preferences are not configured yet.
          </p>
        </div>
      </section>
    </main>
  );
};
