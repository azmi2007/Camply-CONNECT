import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, Copy, Link2, RefreshCw, ShieldPlus, XCircle } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { supabase } from '../../lib/supabase/client';

interface InvitationRow {
  id: string;
  invited_email: string | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
  revoked_at: string | null;
}

export const LecturerInvitationsPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [invitations, setInvitations] = useState<InvitationRow[]>([]);
  const [invitationLink, setInvitationLink] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadInvitations = useCallback(async () => {
    if (!supabase) {
      setError('Configure Supabase to manage lecturer invitations.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    const { data, error: queryError } = await supabase
      .from('lecturer_invitations')
      .select('id,invited_email,created_at,expires_at,used_at,revoked_at')
      .is('used_at', null)
      .is('revoked_at', null)
      .order('created_at', { ascending: false });
    if (queryError) {
      setError(queryError.message);
      setInvitations([]);
    } else {
      setInvitations((data || []) as InvitationRow[]);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    void loadInvitations();
  }, [loadInvitations]);

  const createInvitation = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setIsCreating(true);
    setError(null);
    setNotice(null);
    try {
      const { data, error: rpcError } = await supabase.rpc('create_lecturer_invitation', {
        invited_email_value: email.trim() || null,
        valid_for: '7 days'
      });
      if (rpcError) {
        setError(rpcError.message);
        return;
      }
      const result = data as { id?: string; token?: string } | null;
      if (!result?.id || !result.token) {
        setError('The invitation was created without returning its one-time link.');
        return;
      }
      setInvitationLink(`${window.location.origin}/register#invite=${encodeURIComponent(result.token)}`);
      setNotice('Invitation created. Copy the link now; the raw token is not stored for later display.');
      setEmail('');
      await loadInvitations();
    } finally {
      setIsCreating(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(invitationLink);
      setNotice('Invitation link copied.');
    } catch (copyError) {
      setError(copyError instanceof Error ? copyError.message : 'Unable to copy the invitation link.');
    }
  };

  const revokeInvitation = async (id: string) => {
    if (!supabase) return;
    setError(null);
    const { error: rpcError } = await supabase.rpc('revoke_lecturer_invitation', {
      target_invitation_id: id
    });
    if (rpcError) {
      setError(rpcError.message);
      return;
    }
    setNotice('Invitation revoked.');
    await loadInvitations();
  };

  return (
    <main className="py-10 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
      <header className="mb-6">
        <p className="text-xs font-semibold text-[#6252C0] dark:text-[#A69CFF]">Super Admin</p>
        <h1 className="mt-1 text-2xl font-extrabold text-neutral-900 dark:text-white">Lecturer invitations</h1>
        <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
          Each invitation is single-use, expires after seven days, and can be restricted to an institutional email.
        </p>
      </header>

      <section className="rounded-2xl border border-neutral-200 bg-white p-5 dark:border-[#2C2F38] dark:bg-[#181A20]">
        <form onSubmit={createInvitation} className="flex flex-col sm:flex-row sm:items-end gap-3">
          <label htmlFor="invitation-email" className="flex-1 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
            Restrict to email (optional)
            <input
              id="invitation-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="lecturer@university.edu"
              className="mt-1.5 w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
            />
          </label>
          <Button type="submit" isLoading={isCreating} icon={<ShieldPlus aria-hidden="true" className="w-4 h-4" />}>
            Create invitation
          </Button>
        </form>

        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/30 dark:text-rose-300">
            <AlertCircle aria-hidden="true" className="mr-2 inline h-4 w-4" />
            {error}
          </p>
        )}
        {notice && <p role="status" className="mt-4 text-xs text-emerald-700 dark:text-emerald-300">{notice}</p>}

        {invitationLink && (
          <div className="mt-4 rounded-xl border border-neutral-200 p-3 dark:border-[#2C2F38]">
            <label htmlFor="created-invitation-link" className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
              One-time registration link
            </label>
            <div className="mt-2 flex gap-2">
              <input
                id="created-invitation-link"
                readOnly
                value={invitationLink}
                className="min-w-0 flex-1 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
              />
              <Button type="button" size="sm" variant="secondary" onClick={() => void copyLink()} aria-label="Copy invitation link">
                <Copy aria-hidden="true" className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-neutral-200 bg-white dark:border-[#2C2F38] dark:bg-[#181A20]">
        <div className="flex items-center justify-between border-b border-neutral-100 p-4 dark:border-[#2C2F38]">
          <h2 className="font-bold text-neutral-900 dark:text-white">Open invitations</h2>
          <Button type="button" variant="secondary" size="sm" onClick={() => void loadInvitations()} isLoading={isLoading} icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />}>
            Refresh
          </Button>
        </div>
        {isLoading ? (
          <p role="status" className="p-5 text-sm text-neutral-600 dark:text-neutral-400">Loading invitations...</p>
        ) : invitations.length === 0 ? (
          <p className="p-5 text-sm text-neutral-600 dark:text-neutral-400">There are no open lecturer invitations.</p>
        ) : (
          <ul className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
            {invitations.map((invitation) => (
              <li key={invitation.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4">
                <div>
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                    {invitation.invited_email || 'Any email'}
                  </p>
                  <p className="mt-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Expires {new Date(invitation.expires_at).toLocaleString()}
                  </p>
                </div>
                <Button type="button" size="sm" variant="danger" onClick={() => void revokeInvitation(invitation.id)} icon={<XCircle aria-hidden="true" className="h-4 w-4" />}>
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="mt-4 flex items-start gap-2 text-xs text-neutral-600 dark:text-neutral-400">
        <Link2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
        Treat invitation links like credentials. The token is held only in this page after creation and is hashed in the database.
      </p>
    </main>
  );
};
