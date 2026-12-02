import { Session, User } from '@supabase/supabase-js';
import { DEMO_USERS } from '../../data/mockData';
import { isSupabaseConfigured, supabase } from '../../lib/supabase/client';
import { AccountStatus, Profile, UserRole, UserRoleAssignment, VerificationStatus } from '../../types';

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
}

export interface RegistrationInput extends Partial<Profile> {
  password: string;
  invitationToken?: string;
}

export interface ProfileUpdateResult {
  success: boolean;
  profile?: Partial<Profile>;
  error?: string;
}

const isUserRole = (value: unknown): value is UserRole =>
  value === 'STUDENT' || value === 'ALUMNI' || value === 'LECTURER' || value === 'ADMIN';

const isVerificationStatus = (value: unknown): value is VerificationStatus =>
  value === 'PENDING' || value === 'APPROVED' || value === 'REJECTED' || value === 'SUSPENDED';

const getPreferredRole = (roles: UserRoleAssignment[]): UserRole => {
  try {
    const savedRole = localStorage.getItem('camply_active_role');
    if (roles.some((assignment) =>
      assignment.role === savedRole && assignment.verification_status === 'APPROVED'
    )) {
      return savedRole as UserRole;
    }
  } catch {
    // The preference is optional and is always checked against database assignments.
  }

  return roles.find((assignment) => assignment.verification_status === 'APPROVED')?.role
    ?? roles[0].role;
};

const getRoleProfile = async (userId: string, role: UserRole) => {
  if (!supabase) return { data: null, error: null };
  const table = role === 'STUDENT'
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
  student_id: role === 'STUDENT'
    ? String(roleProfileRow?.student_id || profileRow.student_id || '')
    : undefined,
  alumni_id: role === 'ALUMNI'
    ? String(roleProfileRow?.alumni_id || profileRow.alumni_id || profileRow.student_id || '')
    : undefined,
  lecturer_id: role === 'LECTURER'
    ? String(roleProfileRow?.lecturer_id || profileRow.lecturer_id || '')
    : undefined,
  enrollment_year: role === 'STUDENT'
    ? (roleProfileRow?.enrollment_year as number | undefined) ?? (profileRow.enrollment_year as number | undefined)
    : undefined,
  expected_graduation_year: role === 'STUDENT'
    ? (roleProfileRow?.expected_graduation_year as number | undefined)
      ?? (profileRow.expected_graduation_year as number | undefined)
    : undefined,
  graduation_year: role === 'ALUMNI'
    ? (roleProfileRow?.graduation_year as number | undefined) ?? (profileRow.graduation_year as number | undefined)
    : undefined,
  faculty: String(roleProfileRow?.faculty || profileRow.faculty || ''),
  major: role === 'LECTURER'
    ? String(roleProfileRow?.department || profileRow.major || '')
    : String(roleProfileRow?.department || profileRow.major || ''),
  department: role === 'LECTURER'
    ? String(roleProfileRow?.department || profileRow.department || '')
    : String(profileRow.department || ''),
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
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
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
      error: profileResult.error?.message
        || rolesResult.error?.message
        || permissionsResult.error?.message
        || 'Unable to load your account permissions.'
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
    return [{
      id: String(row.id),
      role: row.role,
      verification_status: row.verification_status,
      assigned_at: String(row.assigned_at || ''),
      verified_at: typeof row.verified_at === 'string' ? row.verified_at : null,
      rejection_reason: typeof row.rejection_reason === 'string' ? row.rejection_reason : null
    }];
  });

  if (roles.length === 0) {
    return {
      success: false,
      error: 'No role is assigned to this account. Contact the CAMPLY administrator.'
    };
  }

  const accountStatus = profileRow.account_status === 'SUSPENDED'
    || profileRow.account_status === 'DISABLED'
    ? profileRow.account_status
    : 'ACTIVE';
  const role = getPreferredRole(roles);
  const roleStatus = roles.find((assignment) => assignment.role === role)!.verification_status;
  const roleProfileResult = await getRoleProfile(user.id, role);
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
 * Akun ini hanya untuk demonstrasi/prototipe lokal ketika Supabase belum dikonfigurasi.
 * Pada production, akun dan role harus divalidasi oleh Supabase Auth & database.
 * Akun Admin tidak memiliki akun demo client-side dan diprovisioning langsung di Supabase.
 */
export const DEMO_LOGIN_ACCOUNTS: DemoLoginAccount[] = [
  {
    role: 'STUDENT',
    label: 'Mahasiswa',
    identifier: '23100001',
    password: 'student123',
    placeholder: 'Contoh: 23100001',
    identifiers: ['23100001', DEMO_USERS.student.email]
  },
  {
    role: 'ALUMNI',
    label: 'Alumni',
    identifier: 'ALM-2021-001',
    password: 'alumni123',
    placeholder: 'Contoh: ALM-2021-001',
    identifiers: ['ALM-2021-001', 'alumni@camply.demo', DEMO_USERS.alumni.email]
  },
  {
    role: 'LECTURER',
    label: 'Dosen',
    identifier: '0012345678',
    password: 'lecturer123',
    placeholder: 'Contoh: 0012345678 atau DSN-001',
    identifiers: ['0012345678', 'DSN-001', DEMO_USERS.lecturer.lecturer_id || '', DEMO_USERS.lecturer.email].filter(Boolean)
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
  const account = DEMO_LOGIN_ACCOUNTS.find((candidate) =>
    candidate.identifiers.some((candidateId) => matchesIdentifier(identifier, candidateId))
    && demoAcceptedPasswordsByRole[candidate.role].includes(password)
  );
  if (!account) {
    return { success: false, error: 'Email/ID atau kata sandi tidak valid.' };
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
  if (error) return { success: false, error: error.message };
  return loadAuthContext(session.user);
};

export const authService = {
  async authenticate(identifier: string, password: string): Promise<AuthResult> {
    const trimmedIdentifier = identifier.trim();
    if (!trimmedIdentifier || !password) {
      return { success: false, error: 'Masukkan ID akun/email dan kata sandi terlebih dahulu.' };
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
        return { success: false, error: 'Email/ID atau kata sandi tidak valid.' };
      }
      const result = await loadAuthContext(data.user);
      if (!result.success) await supabase.auth.signOut();
      return result;
    }

    const { data, error } = await supabase.functions.invoke<{ session: Session }>(
      'login-with-identifier',
      { body: { identifier: trimmedIdentifier, password } }
    );
    if (error || !data?.session) {
      return { success: false, error: 'Email/ID atau kata sandi tidak valid.' };
    }
    const result = await applySession(data.session);
    if (!result.success) await supabase.auth.signOut();
    return result;
  },

  async loadCurrentUser(user: User): Promise<AuthResult> {
    return loadAuthContext(user);
  },

  async registerMember(input: RegistrationInput): Promise<AuthResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Pendaftaran membutuhkan koneksi Supabase. Mode demo hanya menyediakan akun demo.'
      };
    }

    const requestedRole = input.role;
    if (requestedRole !== 'STUDENT' && requestedRole !== 'ALUMNI' && requestedRole !== 'LECTURER') {
      return { success: false, error: 'Role pendaftaran tidak didukung.' };
    }
    if (requestedRole === 'LECTURER' && !input.invitationToken?.trim()) {
      return { success: false, error: 'Pendaftaran dosen memerlukan undangan institusi yang valid.' };
    }

    const { data, error } = await supabase.auth.signUp({
      email: input.email || '',
      password: input.password,
      options: {
        data: {
          full_name: input.full_name,
          requested_role: requestedRole,
          invitation_token: input.invitationToken,
          university: input.university,
          faculty: input.faculty,
          major: input.major,
          student_id: input.student_id,
          enrollment_year: input.enrollment_year,
          expected_graduation_year: input.expected_graduation_year,
          alumni_id: requestedRole === 'ALUMNI' ? input.student_id : undefined,
          graduation_year: input.graduation_year,
          current_company: input.current_company,
          current_position: input.current_position,
          department: input.department,
          lecturer_id: input.lecturer_id
        }
      }
    });

    if (error) return { success: false, error: error.message };
    if (!data.user) {
      return { success: false, error: 'Supabase tidak mengembalikan akun pendaftaran.' };
    }
    if (!data.session) {
      return {
        success: true,
        message: 'Akun dibuat. Periksa email untuk mengonfirmasi alamat sebelum masuk.'
      };
    }

    const result = await loadAuthContext(data.user);
    if (!result.success) return result;
    return {
      ...result,
      message: 'Pendaftaran diterima. Role Anda menunggu verifikasi.'
    };
  },

  async requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    if (!supabase || !isSupabaseConfigured) {
      return { success: false, error: 'Pemulihan kata sandi membutuhkan koneksi Supabase.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`
    });
    return error ? { success: false, error: error.message } : { success: true };
  },

  async updatePassword(password: string): Promise<{ success: boolean; error?: string }> {
    if (!supabase || !isSupabaseConfigured) {
      return { success: false, error: 'Pengaturan ulang kata sandi membutuhkan koneksi Supabase.' };
    }
    const { error } = await supabase.auth.updateUser({ password });
    return error ? { success: false, error: error.message } : { success: true };
  },

  async updateProfile(
    userId: string,
    role: UserRole,
    updates: Partial<Profile>
  ): Promise<ProfileUpdateResult> {
    if (!supabase || !isSupabaseConfigured) {
      return {
        success: false,
        error: 'Profile changes require a configured Supabase project.'
      };
    }

    const safeUpdates: Partial<Profile> = {
      ...(typeof updates.full_name === 'string' ? { full_name: updates.full_name.trim() } : {}),
      ...(typeof updates.avatar_url === 'string' ? { avatar_url: updates.avatar_url.trim() } : {}),
      ...(typeof updates.bio === 'string' ? { bio: updates.bio.trim() } : {}),
      ...(typeof updates.headline === 'string' ? { headline: updates.headline.trim() } : {}),
      ...(typeof updates.university === 'string' ? { university: updates.university.trim() } : {}),
      ...(typeof updates.faculty === 'string' ? { faculty: updates.faculty.trim() } : {}),
      ...(typeof updates.major === 'string' ? { major: updates.major.trim() } : {}),
      ...(typeof updates.current_company === 'string' ? { current_company: updates.current_company.trim() } : {}),
      ...(typeof updates.current_position === 'string' ? { current_position: updates.current_position.trim() } : {}),
      ...(typeof updates.department === 'string' ? { department: updates.department.trim() } : {}),
      ...(typeof updates.linkedin_url === 'string' ? { linkedin_url: updates.linkedin_url.trim() } : {}),
      ...(typeof updates.github_url === 'string' ? { github_url: updates.github_url.trim() } : {}),
      ...(typeof updates.portfolio_url === 'string' ? { portfolio_url: updates.portfolio_url.trim() } : {})
    };

    const identityUpdates: Record<string, string | number> = {};
    if (typeof updates.student_id === 'string') identityUpdates.student_id = updates.student_id.trim();
    if (typeof updates.alumni_id === 'string') identityUpdates.alumni_id = updates.alumni_id.trim();
    if (typeof updates.lecturer_id === 'string') identityUpdates.lecturer_id = updates.lecturer_id.trim();
    if (typeof updates.enrollment_year === 'number') identityUpdates.enrollment_year = updates.enrollment_year;
    if (typeof updates.expected_graduation_year === 'number') {
      identityUpdates.expected_graduation_year = updates.expected_graduation_year;
    }
    if (typeof updates.graduation_year === 'number') identityUpdates.graduation_year = updates.graduation_year;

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
