import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Settings } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuthStore } from '../../store/useAuthStore';

export const SettingsPage: React.FC = () => {
  const { user, roleAssignments, updateProfile } = useAuthStore();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [headline, setHeadline] = useState(user?.headline || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [university, setUniversity] = useState(user?.university || '');
  const [faculty, setFaculty] = useState(user?.faculty || '');
  const [major, setMajor] = useState(user?.major || '');
  const [institutionalId, setInstitutionalId] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const roleAssignment = roleAssignments.find((assignment) => assignment.role === user?.role);
  const roleStatus = roleAssignment?.verification_status || user?.role_verification_status;
  const canEditInstitutionalId = user?.role !== 'ADMIN'
    && (roleStatus === 'PENDING' || roleStatus === 'REJECTED');

  useEffect(() => {
    if (!user) return;
    setFullName(user.full_name);
    setHeadline(user.headline || '');
    setBio(user.bio || '');
    setUniversity(user.university || '');
    setFaculty(user.faculty || '');
    setMajor(user.major || '');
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
        headline,
        bio,
        university,
        faculty,
        major,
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
              Account Settings
            </h1>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">Manage your profile and review your access status.</p>
          </div>
        </header>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label htmlFor="settings-name" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Full name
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
            <label htmlFor="settings-email" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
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
          {canEditInstitutionalId && user && (
            <div>
              <label htmlFor="settings-institutional-id" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {user.role === 'STUDENT' ? 'Student ID (NIM)' : user.role === 'ALUMNI' ? 'Alumni ID (NIM)' : 'Lecturer ID (NIDN/NIP)'}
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
          {[
            { id: 'settings-headline', label: 'Headline', value: headline, setter: setHeadline },
            { id: 'settings-university', label: 'University', value: university, setter: setUniversity },
            { id: 'settings-faculty', label: 'Faculty', value: faculty, setter: setFaculty },
            { id: 'settings-major', label: 'Department or major', value: major, setter: setMajor }
          ].map((field) => (
            <div key={field.id}>
              <label htmlFor={field.id} className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                {field.label}
              </label>
              <input
                id={field.id}
                type="text"
                value={field.value}
                onChange={(event) => field.setter(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white px-3.5 py-2.5 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#7865F5]"
              />
            </div>
          ))}
          <div>
            <label htmlFor="settings-bio" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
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

          {error && (
            <p role="alert" className="flex items-center gap-2 text-xs text-rose-700 dark:text-rose-300">
              <AlertCircle aria-hidden="true" className="h-4 w-4" />
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
              {notice}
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
          <h2 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 mb-1">Security & preferences</h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Password recovery is available from the sign-in page. Notification preferences are not configured yet.
          </p>
        </div>
      </section>
    </main>
  );
};
