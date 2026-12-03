import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Clock3, RefreshCw, XCircle } from 'lucide-react';
import { RoleBadge } from '../../components/ui/RoleBadge';
import { Button } from '../../components/ui/Button';
import { supabase } from '../../lib/supabase/client';
import { useAuthStore } from '../../store/useAuthStore';
import { UserRole, VerificationStatus } from '../../types';

interface VerificationRequest {
  id: string;
  user_id: string;
  role: UserRole;
  verification_status: VerificationStatus;
  assigned_at: string;
  rejection_reason: string | null;
  profiles: { full_name: string; email: string } | null;
  institutional_id: string | null;
}

export const VerificationDashboard: React.FC = () => {
  const adminPermissions = useAuthStore((state) => state.adminPermissions);
  const [requests, setRequests] = useState<VerificationRequest[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    if (!supabase) {
      setError('Configure Supabase to load verification requests.');
      setIsLoading(false);
      return;
    }

    setError(null);
    setIsLoading(true);
    let query = supabase
      .from('user_roles')
      .select('id,user_id,role,verification_status,assigned_at,rejection_reason,profiles!user_roles_user_id_fkey(full_name,email)')
      .in('verification_status', ['PENDING', 'REJECTED'])
      .order('assigned_at', { ascending: true });
    if (!adminPermissions.includes('admin.manage')) {
      query = query.neq('role', 'ADMIN');
    }
    const { data, error: queryError } = await query;

    if (queryError) {
      setError(queryError.message);
      setRequests([]);
    } else {
      const rows = (data || []) as unknown as Omit<VerificationRequest, 'institutional_id'>[];
      const studentIds = rows.filter((row) => row.role === 'STUDENT').map((row) => row.user_id);
      const alumniIds = rows.filter((row) => row.role === 'ALUMNI').map((row) => row.user_id);
      const lecturerIds = rows.filter((row) => row.role === 'LECTURER').map((row) => row.user_id);
      const [studentsResult, alumniResult, lecturersResult] = await Promise.all([
        studentIds.length
          ? supabase.from('student_profiles').select('user_id,student_id').in('user_id', studentIds)
          : Promise.resolve(null),
        alumniIds.length
          ? supabase.from('alumni_profiles').select('user_id,alumni_id,nim').in('user_id', alumniIds)
          : Promise.resolve(null),
        lecturerIds.length
          ? supabase.from('lecturer_profiles').select('user_id,lecturer_id').in('user_id', lecturerIds)
          : Promise.resolve(null)
      ]);
      const profileError = studentsResult?.error || alumniResult?.error || lecturersResult?.error;
      if (profileError) {
        setError(profileError.message);
        setRequests([]);
      } else {
        const studentIdsByUser = new Map(
          (studentsResult?.data || []).map((profile) => [profile.user_id, profile.student_id])
        );
        const alumniIdsByUser = new Map(
          (alumniResult?.data || []).map((profile) => [
            profile.user_id,
            profile.alumni_id || profile.nim
          ])
        );
        const lecturerIdsByUser = new Map(
          (lecturersResult?.data || []).map((profile) => [profile.user_id, profile.lecturer_id])
        );
        setRequests(rows.map((row) => ({
          ...row,
          institutional_id: row.role === 'STUDENT'
            ? studentIdsByUser.get(row.user_id) || null
            : row.role === 'ALUMNI'
              ? alumniIdsByUser.get(row.user_id) || null
              : row.role === 'LECTURER'
                ? lecturerIdsByUser.get(row.user_id) || null
                : null
        })));
      }
    }
    setIsLoading(false);
  }, [adminPermissions]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const review = async (
    requestId: string,
    status: 'APPROVED' | 'REJECTED',
    reason?: string
  ) => {
    if (!supabase) return;
    setPendingId(requestId);
    setError(null);
    try {
      const { error: reviewError } = await supabase.rpc('review_user_role', {
        target_user_role_id: requestId,
        next_status: status,
        review_reason: reason || null
      });
      if (reviewError) {
        setError(reviewError.message);
        return;
      }
      setReasons((current) => {
        const next = { ...current };
        delete next[requestId];
        return next;
      });
      await loadRequests();
    } catch (reviewError) {
      setError(reviewError instanceof Error ? reviewError.message : 'Unable to save the review decision.');
    } finally {
      setPendingId(null);
    }
  };

  return (
    <main className="py-10 max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-semibold text-[#6252C0] dark:text-[#A69CFF]">Verification Admin</p>
          <h1 className="mt-1 text-2xl font-extrabold text-neutral-900 dark:text-white">Identity review</h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            Review role requests. Approval decisions and reasons are recorded in the audit log.
          </p>
        </div>
        <Button type="button" variant="secondary" onClick={() => void loadRequests()} isLoading={isLoading} icon={<RefreshCw aria-hidden="true" className="w-4 h-4" />}>
          Refresh
        </Button>
      </header>

      {error && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
          {error}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-[#2C2F38] dark:bg-[#181A20]">
        {isLoading ? (
          <p role="status" className="p-6 text-sm text-neutral-600 dark:text-neutral-400">Loading verification requests...</p>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center">
            <CheckCircle2 aria-hidden="true" className="mx-auto h-8 w-8 text-emerald-600" />
            <h2 className="mt-3 font-semibold text-neutral-900 dark:text-white">No requests need review</h2>
            <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
              New pending identity requests will appear here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b border-neutral-200 text-xs text-neutral-600 dark:border-[#2C2F38] dark:text-neutral-400">
                <tr>
                  <th scope="col" className="p-4">Account</th>
                  <th scope="col" className="p-4">Requested role</th>
                  <th scope="col" className="p-4">Status</th>
                  <th scope="col" className="p-4">Submitted</th>
                  <th scope="col" className="p-4">Review</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
                {requests.map((request) => (
                  <tr key={request.id} className="align-top">
                    <td className="p-4">
                      <p className="font-semibold text-neutral-900 dark:text-white">{request.profiles?.full_name || 'Account profile unavailable'}</p>
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">{request.profiles?.email || request.user_id}</p>
                      <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                        Institutional ID: {request.institutional_id || 'Not provided'}
                      </p>
                    </td>
                    <td className="p-4"><RoleBadge role={request.role} size="sm" showDot={false} /></td>
                    <td className="p-4">
                      <span className="inline-flex items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-300">
                        {request.verification_status === 'PENDING'
                          ? <Clock3 aria-hidden="true" className="h-4 w-4 text-amber-600" />
                          : <AlertCircle aria-hidden="true" className="h-4 w-4 text-rose-600" />}
                        {request.verification_status}
                      </span>
                      {request.rejection_reason && (
                        <p className="mt-1 max-w-xs text-xs text-rose-700 dark:text-rose-300">{request.rejection_reason}</p>
                      )}
                    </td>
                    <td className="p-4 text-xs text-neutral-500 dark:text-neutral-400">
                      {request.assigned_at ? new Date(request.assigned_at).toLocaleString() : '—'}
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-2">
                        <Button
                          type="button"
                          size="sm"
                          isLoading={pendingId === request.id}
                          onClick={() => void review(request.id, 'APPROVED')}
                          icon={<CheckCircle2 aria-hidden="true" className="h-4 w-4" />}
                        >
                          Approve
                        </Button>
                        <label className="sr-only" htmlFor={`reject-reason-${request.id}`}>Rejection reason</label>
                        <textarea
                          id={`reject-reason-${request.id}`}
                          rows={2}
                          value={reasons[request.id] || ''}
                          onChange={(event) => setReasons((current) => ({
                            ...current,
                            [request.id]: event.target.value
                          }))}
                          placeholder="Reason required to reject"
                          className="w-56 rounded-lg border border-neutral-200 p-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="danger"
                          disabled={!reasons[request.id]?.trim()}
                          isLoading={pendingId === request.id}
                          onClick={() => void review(request.id, 'REJECTED', reasons[request.id]?.trim())}
                          icon={<XCircle aria-hidden="true" className="h-4 w-4" />}
                        >
                          Reject
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
};
