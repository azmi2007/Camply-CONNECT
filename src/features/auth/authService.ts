import { Session, User } from '@supabase/supabase-js';
import { DEMO_USERS } from '../../data/mockData';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import {
  AccountStatus,
  Profile,
  RegistrationInput as BaseRegistrationInput,
  UserRole,
  UserRoleAssignment,
  VerificationStatus
} from '../../types';

export type PublicLoginRole = Exclude<UserRole, 'ADMIN'>;

export interface AuthContextData {
  user: Profile;
  roles: UserRoleAssignment[];
  adminPermissions: string[];
}

export interface DemoLoginAccount {
  role: PublicLoginRole;
  label: string;
  identifier: string;
  password: string;
  placeholder: string;
  identifiers: string[];
}

export interface AuthResult {
  success: boolean;
  context?: AuthContextData;
  error?: string;
  message?: string;
  requiresEmailConfirmation?: boolean;
}

export interface RegistrationInput extends Partial<Profile> {
  password: string;
  invitationToken?: string;
}

export type CompleteRegistrationInput = BaseRegistrationInput;

export interface ProfileUpdateResult {
  success: boolean;
  profile?: Partial<Profile>;
  error?: string;
}

const isUserRole = (value: unknown): value is UserRole =>
  value === 'STUDENT' || value === 'ALUMNI' || value === 'LECTURER' || value === 'ADMIN';

const isVerificationStatus = (value: unknown): value is VerificationStatus =>
  value === 'PENDING' || value === 'APPROVED' || value === 'REJECTED' || value === 'SUSPENDED';

const describeAuthError = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : String(error || '');
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Incorrect email, account ID, or password.';
  }
  if (normalized.includes('email not confirmed')) {
    return 'Confirm your email address before signing in.';
  }
  if (normalized.includes('password should be at least')) {
    return 'Use a password with at least 8 characters.';
  }
  if (normalized.includes('user already registered')) {
    return 'An account with this email already exists.';
  }
  if (normalized.includes('failed to fetch') || normalized.includes('network')) {
    return 'Unable to reach the sign-in service. Check your connection and try again.';
  }

  return message || fallback;
};

const getPreferredRole = (roles: UserRoleAssignment[]): UserRole => {
  try {
    const savedRole = localStorage.getItem('camply_active_role');
    if (
      roles.some(
        (assignment) =>
          assignment.role === savedRole && assignment.verification_status === 'APPROVED'
      )
    ) {
      return savedRole as UserRole;
    }
  } catch {
    // The preference is optional and is always checked against database assignments.
  }

  return (
    roles.find((assignment) => assignment.verification_status === 'APPROVED')?.role ??
    roles[0].role
  );
};

const getRoleProfile = async (userId: string, role: UserRole) => {
  if (!supabase) return { data: null, error: null };
  const table =
    role === 'STUDENT'
      ? 'student_profiles'
      : role === 'ALUMNI'
        ? 'alumni_profiles'
        : role === 'LECTURER'
          ? 'lecturer_profiles'
          : null;
  if (!table) return { data: null, error: null };
  return supabase.from(table).select('*').eq('user_id', userId).maybeSingle();
};

const buildProfile = (
  profileRow: Record<string, unknown>,
  roleProfileRow: Record<string, unknown> | null,
  role: UserRole,
  roleStatus: VerificationStatus,
  accountStatus: AccountStatus
): Profile => ({
  ...profileRow,
  id: String(profileRow.id),
  full_name: String(profileRow.full_name || ''),
  email: String(profileRow.email || ''),
  role,
  student_id:
    role === 'STUDENT'
      ? String(roleProfileRow?.student_id || profileRow.student_id || '') || undefined
      : undefined,
  alumni_id:
    role === 'ALUMNI'
      ? String(
          roleProfileRow?.alumni_id ||
            roleProfileRow?.nim ||
            profileRow.alumni_id ||
            profileRow.student_id ||
            ''
        ) || undefined
      : undefined,
  lecturer_id:
    role === 'LECTURER'
      ? String(roleProfileRow?.lecturer_id || profileRow.lecturer_id || '') || undefined
      : undefined,
  enrollment_year:
    role === 'STUDENT'
      ? (roleProfileRow?.enrollment_year as number | undefined) ??
        (profileRow.enrollment_year as number | undefined)
      : undefined,
  expected_graduation_year:
    role === 'STUDENT'
      ? (roleProfileRow?.expected_graduation_year as number | undefined) ??
        (profileRow.expected_graduation_year as number | undefined)
      : undefined,
  graduation_year:
    role === 'ALUMNI'
      ? (roleProfileRow?.graduation_year as number | undefined) ??
        (profileRow.graduation_year as number | undefined)
      : undefined,
  faculty: String(roleProfileRow?.faculty || profileRow.faculty || '') || undefined,
  major: String(roleProfileRow?.department || profileRow.major || '') || undefined,
  department:
    role === 'LECTURER'
      ? String(roleProfileRow?.department || profileRow.department || '') || undefined
      : String(profileRow.department || '') || undefined,
  role_verification_status: roleStatus,
  account_status: accountStatus,
  avatar_url: String(profileRow.avatar_url || ''),
  university: String(profileRow.university || ''),
  created_at: typeof profileRow.created_at === 'string' ? profileRow.created_at : undefined
}) as Profile;

async function loadAuthContext(user: User): Promise<AuthResult> {
  if (!supabase) {
    return { success: false, error: 'Supabase is not configured.' };
  }

  const [profileResult, rolesResult, permissionsResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('*')
      .or(`id.eq.${user.id},auth_user_id.eq.${user.id}`)
      .maybeSingle(),
    supabase
      .from('user_roles')
      .select('id, role, verification_status, assigned_at, verified_at, rejection_reason')
      .eq('user_id', user.id)
      .order('assigned_at', { ascending: true }),
    supabase.from('admin_permissions').select('permission').eq('user_id', user.id)
  ]);

  if (profileResult.error || rolesResult.error || permissionsResult.error) {
    return {
      success: false,
      error:
        profileResult.error?.message ||
        rolesResult.error?.message ||
        permissionsResult.error?.message ||
        'Unable to load your account permissions.'
    };
  }

  const profileRow = profileResult.data as Record<string, unknown> | null;
  if (!profileRow) {
    return {
      success: false,
      error: 'Your account profile is not ready. Contact the CAMPLY administrator.'
    };
  }

  const roles = (rolesResult.data || []).flatMap((row) => {
    if (!isUserRole(row.role) || !isVerificationStatus(row.verification_status)) return [];
    return [
      {
        id: String(row.id),
        role: row.role,
        verification_status: row.verification_status,
        assigned_at: String(row.assigned_at || ''),
        verified_at: typeof row.verified_at === 'string' ? row.verified_at : null,
        rejection_reason: typeof row.rejection_reason === 'string' ? row.rejection_reason : null
      }
    ];
  });

  if (roles.length === 0) {
    return {
      success: false,
      error: 'No role is assigned to this account. Contact the CAMPLY administrator.'
    };
  }

  const accountStatus: AccountStatus =
    profileRow.account_status === 'SUSPENDED' || profileRow.account_status === 'DISABLED'
      ? profileRow.account_status
      : 'ACTIVE';
  const role = getPreferredRole(roles);
  const roleStatus = roles.find((assignment) => assignment.role === role)!.verification_status;
  const roleProfileResult = await getRoleProfile(String(profileRow.id), role);
  if (roleProfileResult.error) {
    return { success: false, error: roleProfileResult.error.message };
  }
  const roleProfileRow = roleProfileResult.data as Record<string, unknown> | null;
  const adminPermissions = (permissionsResult.data || [])
    .map((row) => row.permission)
    .filter((permission): permission is string => typeof permission === 'string');

  return {
    success: true,
    context: {
      user: {
        ...buildProfile(profileRow, roleProfileRow, role, roleStatus, accountStatus),
        admin_permissions: adminPermissions
      },
      roles,
      adminPermissions
    }
  };
}

/**
 * Local demo accounts used only when Supabase is not configured.
 * In production, all accounts, roles, and admin permissions are validated by Supabase Auth & RLS.
 */
export const DEMO_LOGIN_ACCOUNTS: DemoLoginAccount[] = [
  {
    role: 'STUDENT',
    label: 'Student',
    identifier: '23100001',
    password: 'student123',
    placeholder: 'Example: 23100001 or alex.student@student.com',
    identifiers: [
      '23100001',
      'alex.student@student.com',
      DEMO_USERS.student.student_id || '',
      DEMO_USERS.student.email
    ].filter(Boolean)
  },
  {
    role: 'ALUMNI',
    label: 'Alumni',
    identifier: 'sarah.alumni@alumni.com',
    password: 'alumni123',
    placeholder: 'Example: sarah.alumni@alumni.com',
    identifiers: ['sarah.alumni@alumni.com', 'ALM-2021-001', DEMO_USERS.alumni.email].filter(Boolean)
  },
  {
    role: 'LECTURER',
    label: 'Lecturer',
    identifier: '0012345678',
    password: 'lecturer123',
    placeholder: 'Example: 0012345678 or marcus.lecturer@lecture.com',
    identifiers: [
      '0012345678',
      'DSN-001',
      'marcus.lecturer@lecture.com',
      DEMO_USERS.lecturer.lecturer_id || '',
      DEMO_USERS.lecturer.email
    ].filter(Boolean)
  }
];

const demoUserByRole: Record<PublicLoginRole, Profile> = {
  STUDENT: DEMO_USERS.student,
  ALUMNI: DEMO_USERS.alumni,
  LECTURER: DEMO_USERS.lecturer
};

const demoAcceptedPasswordsByRole: Record<PublicLoginRole, string[]> = {
  STUDENT: ['student123', 'mahasiswa123'],
  ALUMNI: ['alumni123'],
  LECTURER: ['lecturer123', 'dosen123']
};

const matchesIdentifier = (value: string, candidate: string) =>
  value.toLocaleLowerCase() === candidate.toLocaleLowerCase();

async function authenticateDemo(identifier: string, password: string): Promise<AuthResult> {
  const account = DEMO_LOGIN_ACCOUNTS.find(
    (candidate) =>
      candidate.identifiers.some((candidateId) => matchesIdentifier(identifier, candidateId)) &&
      demoAcceptedPasswordsByRole[candidate.role].includes(password)
  );
  if (!account) {
    return { success: false, error: 'Incorrect email, account ID, or password.' };
  }

  const baseUser = demoUserByRole[account.role];
  const assignment: UserRoleAssignment = {
    id: `demo-${account.role.toLowerCase()}`,
    role: account.role,
    verification_status: 'APPROVED',
    assigned_at: baseUser.created_at || new Date().toISOString(),
    verified_at: baseUser.created_at || new Date().toISOString()
  };

  return {
    success: true,
    context: {
      user: {
        ...baseUser,
        role_verification_status: 'APPROVED',
        account_status: 'ACTIVE'
      },
      roles: [assignment],
      adminPermissions: []
    }
  };
}

const applySession = async (session: Session): Promise<AuthResult> => {
  if (!supabase) return { success: false, error: 'Supabase is not configured.' };
  const { error } = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token
  });
  if (error) return { success: false, error: describeAuthError(error, error.message) };
  return loadAuthContext(session.user);
};

export const authService = {
  async authenticate(identifier: string, password: string): Promise<AuthResult> {
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      return { success: false, error: 'Enter your email or account ID and password to continue.' };
    }

    if (!isSupabaseConfigured || !supabase) {
      return authenticateDemo(trimmedIdentifier, password);
    }

    if (trimmedIdentifier.includes('@')) {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: trimmedIdentifier,
        password
      });
      if (error || !data.user) {
        return {
          success: false,
          error: describeAuthError(error, 'Incorrect email, account ID, or password.')
        };
      }
      const result = await loadAuthContext(data.user);
      if (!result.success) await supabase.auth.signOut().catch(() => undefined);
      return result;
    }

    const { data, error } = await supabase.functions.invoke<{ session: Session }>(
      'login-with-identifier',
      { body: { identifier: trimmedIdentifier, password } }
    );
    if (error || !data?.session) {
      return { success: false, error: 'Incorrect email, account ID, or password.' };
    }
    const result = await applySession(data.session);
    if (!result.success) await supabase.auth.signOut().catch(() => undefined);
    return result;
  },

  async loadCurrentUser(user: User): Promise<AuthResult> {
    return loadAuthContext(user);
  },

  async registerMember(input: RegistrationInput): Promise<AuthResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Registration requires a configured Supabase project. Demo mode only provides local demo accounts.'
      };
    }

    const requestedRole = input.role;
    if (requestedRole !== 'STUDENT' && requestedRole !== 'ALUMNI' && requestedRole !== 'LECTURER') {
      return { success: false, error: 'Selected registration role is not supported.' };
    }
    if (requestedRole === 'LECTURER' && !input.invitationToken?.trim()) {
      return {
        success: false,
        error: 'Lecturer registration requires a valid institutional invitation link.'
      };
    }

    const email = (input.email || '').trim().toLowerCase();
    if (!input.full_name?.trim() || !email || !input.password) {
      return { success: false, error: 'Full name, email, and password are required.' };
    }
    if (input.password.length < 8) {
      return { success: false, error: 'Use a password with at least 8 characters.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email,
      password: input.password,
      options: {
        data: {
          full_name: input.full_name.trim(),
          requested_role: requestedRole,
          invitation_token: input.invitationToken?.trim() || undefined,
          university: input.university,
          faculty: input.faculty,
          major: input.major,
          student_id: requestedRole === 'STUDENT' ? input.student_id : undefined,
          enrollment_year: input.enrollment_year,
          expected_graduation_year: input.expected_graduation_year,
          alumni_id:
            requestedRole === 'ALUMNI' ? input.alumni_id || input.student_id : undefined,
          graduation_year: input.graduation_year,
          current_company: input.current_company,
          current_position: input.current_position,
          department: input.department,
          lecturer_id: requestedRole === 'LECTURER' ? input.lecturer_id : undefined
        }
      }
    });

    if (error) {
      return { success: false, error: describeAuthError(error, 'Unable to create your account.') };
    }
    if (!data.user) {
      return { success: false, error: 'Registration completed without returning a user record.' };
    }
    if (data.user.identities && data.user.identities.length === 0) {
      return {
        success: false,
        error:
          'An account with this email already exists. Sign in instead, or use “Forgot password” to reset it.'
      };
    }

    if (data.session) {
      const contextResult = await loadAuthContext(data.user);
      if (contextResult.success && contextResult.context) {
        return {
          success: true,
          context: contextResult.context,
          requiresEmailConfirmation: false,
          message:
            'Account created. Your role request is pending administrator verification.'
        };
      }
      await supabase.auth.signOut().catch(() => undefined);
    }

    return {
      success: true,
      requiresEmailConfirmation: !data.session,
      message: data.session
        ? 'Account created. Sign in to check your verification status.'
        : 'Account created. Confirm your email address first, then sign in to track your verification status.'
    };
  },

  async requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Password recovery requires a configured Supabase project.'
      };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    return error
      ? { success: false, error: describeAuthError(error, error.message) }
      : { success: true };
  },

  async updatePassword(password: string): Promise<{ success: boolean; error?: string }> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Password updates require a configured Supabase project.'
      };
    }
    const { error } = await supabase.auth.updateUser({ password });
    return error
      ? { success: false, error: describeAuthError(error, error.message) }
      : { success: true };
  },

  async updateProfile(
    _userId: string,
    role: UserRole,
    updates: Partial<Profile>
  ): Promise<ProfileUpdateResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Profile changes require a configured Supabase project.'
      };
    }

    const safeUpdates: Record<string, string | boolean | string[]> = {
      ...(typeof updates.full_name === 'string' ? { full_name: updates.full_name.trim() } : {}),
      ...(typeof updates.avatar_url === 'string' ? { avatar_url: updates.avatar_url.trim() } : {}),
      ...(typeof updates.cover_url === 'string' ? { cover_url: updates.cover_url.trim() } : {}),
      ...(typeof updates.bio === 'string' ? { bio: updates.bio.trim() } : {}),
      ...(typeof updates.headline === 'string' ? { headline: updates.headline.trim() } : {}),
      ...(typeof updates.university === 'string' ? { university: updates.university.trim() } : {}),
      ...(typeof updates.faculty === 'string' ? { faculty: updates.faculty.trim() } : {}),
      ...(typeof updates.major === 'string' ? { major: updates.major.trim() } : {}),
      ...(typeof updates.location === 'string' ? { location: updates.location.trim() } : {}),
      ...(typeof updates.industry === 'string' ? { industry: updates.industry.trim() } : {}),
      ...(Array.isArray(updates.interests) ? { interests: updates.interests } : {}),
      ...(Array.isArray(updates.skills) ? { skills: updates.skills } : {}),
      ...(typeof updates.is_mentor_available === 'boolean'
        ? { is_mentor_available: updates.is_mentor_available }
        : {}),
      ...(Array.isArray(updates.mentor_expertise)
        ? { mentor_expertise: updates.mentor_expertise }
        : {}),
      ...(typeof updates.project_title === 'string'
        ? { project_title: updates.project_title.trim() }
        : {}),
      ...(typeof updates.achievement === 'string'
        ? { achievement: updates.achievement.trim() }
        : {}),
      ...(typeof updates.current_company === 'string'
        ? { current_company: updates.current_company.trim() }
        : {}),
      ...(typeof updates.current_position === 'string'
        ? { current_position: updates.current_position.trim() }
        : {}),
      ...(typeof updates.department === 'string' ? { department: updates.department.trim() } : {}),
      ...(typeof updates.linkedin_url === 'string'
        ? { linkedin_url: updates.linkedin_url.trim() }
        : {}),
      ...(typeof updates.github_url === 'string' ? { github_url: updates.github_url.trim() } : {}),
      ...(typeof updates.portfolio_url === 'string'
        ? { portfolio_url: updates.portfolio_url.trim() }
        : {})
    };

    const identityUpdates: Record<string, string | number> = {};
    if (typeof updates.student_id === 'string') identityUpdates.student_id = updates.student_id.trim();
    if (typeof updates.alumni_id === 'string') identityUpdates.alumni_id = updates.alumni_id.trim();
    if (typeof updates.lecturer_id === 'string') {
      identityUpdates.lecturer_id = updates.lecturer_id.trim();
    }
    if (typeof updates.enrollment_year === 'number') {
      identityUpdates.enrollment_year = updates.enrollment_year;
    }
    if (typeof updates.expected_graduation_year === 'number') {
      identityUpdates.expected_graduation_year = updates.expected_graduation_year;
    }
    if (typeof updates.graduation_year === 'number') {
      identityUpdates.graduation_year = updates.graduation_year;
    }

    const { error } = await supabase.rpc('update_own_profile', {
      requested_role: role,
      profile_updates: safeUpdates,
      identity_updates: identityUpdates
    });
    if (error) return { success: false, error: error.message };
    return {
      success: true,
      profile: {
        ...safeUpdates,
        ...(role === 'STUDENT' && typeof updates.student_id === 'string'
          ? { student_id: updates.student_id.trim() }
          : {}),
        ...(role === 'ALUMNI' && typeof updates.alumni_id === 'string'
          ? { alumni_id: updates.alumni_id.trim() }
          : {}),
        ...(role === 'LECTURER' && typeof updates.lecturer_id === 'string'
          ? { lecturer_id: updates.lecturer_id.trim() }
          : {})
      }
    };
  },

  async signOut(): Promise<void> {
    if (supabase && isSupabaseConfigured) {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    }
  }
};
