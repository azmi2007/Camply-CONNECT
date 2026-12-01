import { Profile, RegistrationInput, UserRole } from '../../types';
import { DEMO_USERS } from '../../data/mockData';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import {
  signInWithPassword,
  signOut as signOutRemote,
  signUpWithMetadata
} from '../../lib/supabase/api/auth';
import { fetchProfileByAuthUserId } from '../../lib/supabase/api/profiles';
import { toProfile } from '../../lib/supabase/mappers';

export type PublicLoginRole = 'STUDENT' | 'ALUMNI' | 'LECTURER';

export interface LoginCredentials {
  identifier: string; // NIM, alumni ID, lecturer ID, admin ID, or institutional email
  password: string;
}

export interface AuthResult {
  success: boolean;
  user?: Profile;
  error?: string;
  requiresEmailConfirmation?: boolean;
}

export interface DemoLoginAccount {
  role: UserRole;
  label: string;
  identifier: string;
  password: string;
  placeholder: string;
  identifiers: string[];
}

/**
 * These accounts are only for the local demo/prototype. In production, accounts
 * and roles must be validated by an authentication provider (such as Supabase).
 */
export const DEMO_LOGIN_ACCOUNTS: DemoLoginAccount[] = [
  {
    role: 'STUDENT',
    label: 'Student',
    identifier: 'alex.student@student.com',
    password: 'student123',
    placeholder: 'Example: alex.student@student.com',
    identifiers: ['alex.student@student.com']
  },
  {
    role: 'ALUMNI',
    label: 'Alumni',
    identifier: 'sarah.alumni@alumni.com',
    password: 'alumni123',
    placeholder: 'Example: sarah.alumni@alumni.com',
    identifiers: ['sarah.alumni@alumni.com']
  },
  {
    role: 'LECTURER',
    label: 'Lecturer',
    identifier: 'marcus.lecturer@lecture.com',
    password: 'lecturer123',
    placeholder: 'Example: marcus.lecturer@lecture.com',
    identifiers: ['marcus.lecturer@lecture.com']
  },
  {
    role: 'ADMIN',
    label: 'Admin',
    identifier: 'admin@admin.com',
    password: 'admin123',
    placeholder: 'Example: admin@admin.com',
    identifiers: ['admin@admin.com']
  }
];

const demoUserByRole: Record<UserRole, Profile> = {
  STUDENT: DEMO_USERS.student,
  ALUMNI: DEMO_USERS.alumni,
  LECTURER: DEMO_USERS.lecturer,
  ADMIN: DEMO_USERS.admin
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const ROLE_EMAIL_DOMAINS: Record<UserRole, string> = {
  STUDENT: '@student.com',
  ALUMNI: '@alumni.com',
  LECTURER: '@lecture.com',
  ADMIN: '@admin.com'
};
const LOGIN_EMAIL_DOMAINS = Object.values(ROLE_EMAIL_DOMAINS);

const emailDomain = (email: string) => {
  const at = email.lastIndexOf('@');
  return at === -1 ? '' : email.slice(at).toLowerCase();
};

const roleForEmailCheck = (profile: Profile): UserRole =>
  profile.requested_role && profile.verification_status === 'PENDING'
    ? profile.requested_role
    : profile.role;

const matchesIdentifier = (value: string, candidate: string) =>
  value.toLocaleLowerCase() === candidate.toLocaleLowerCase();

const describeAuthError = (error: unknown, fallback: string) => {
  const message = error instanceof Error ? error.message : String(error || '');
  const normalized = message.toLowerCase();

  if (normalized.includes('invalid login credentials')) {
    return 'Incorrect email or password.';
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

export const authService = {
  async authenticate(credentials: LoginCredentials): Promise<AuthResult> {
    const identifier = credentials.identifier.trim();
    const password = credentials.password;

    if (!identifier || !password) {
      return { success: false, error: 'Enter your account ID and password to continue.' };
    }

    if (isSupabaseConfigured) {
      if (!LOGIN_EMAIL_DOMAINS.some((domain) => identifier.toLowerCase().endsWith(domain))) {
        return {
          success: false,
          error: 'Use your role email: @student.com, @alumni.com, @lecture.com, or @admin.com.'
        };
      }

      try {
        const authUser = await signInWithPassword(identifier, password);
        let profile: Profile | null = null;
        let profileError: unknown;

        try {
          profile = await fetchProfileByAuthUserId(authUser.id);
        } catch (error) {
          profileError = error;
        }

        if (profile) {
          if (emailDomain(profile.email) !== ROLE_EMAIL_DOMAINS[roleForEmailCheck(profile)]) {
            await signOutRemote().catch(() => undefined);
            return {
              success: false,
              error: 'This email domain does not match your CAMPLY role.'
            };
          }
          return { success: true, user: profile };
        }

        await signOutRemote().catch(() => undefined);
        return {
          success: false,
          error: profileError
            ? describeAuthError(profileError, 'Unable to load your CAMPLY profile.')
            : 'Your account is missing a CAMPLY profile. Please contact an administrator.'
        };
      } catch (error) {
        return { success: false, error: describeAuthError(error, 'Unable to sign in.') };
      }
    }

    await wait(350);

    // Prototype mock authentication. Role is inferred from the verified account,
    // never selected or set by the person signing in.
    const account = DEMO_LOGIN_ACCOUNTS.find((item) =>
      item.identifiers.some((candidate) => matchesIdentifier(identifier, candidate))
    );

    if (!account || password !== account.password) {
      return { success: false, error: 'Invalid account ID or password.' };
    }

    return {
      success: true,
      user: demoUserByRole[account.role]
    };
  },

  async registerMember(profileData: RegistrationInput): Promise<AuthResult> {
    const email = profileData.email.trim().toLowerCase();

    if (!profileData.full_name.trim() || !email || !profileData.password) {
      return { success: false, error: 'Name, email, and password are required.' };
    }

    if (profileData.password.length < 8) {
      return { success: false, error: 'Use a password with at least 8 characters.' };
    }

    const expectedDomain = ROLE_EMAIL_DOMAINS[profileData.role];
    if (!email.endsWith(expectedDomain)) {
      return {
        success: false,
        error: `Use an email ending in ${expectedDomain} for this role.`
      };
    }

    if (isSupabaseConfigured) {
      try {
        const { user, hasSession } = await signUpWithMetadata(email, profileData.password, {
          full_name: profileData.full_name.trim(),
          requested_role: profileData.role,
          university: profileData.university,
          faculty: profileData.faculty,
          major: profileData.major,
          student_id: profileData.student_id,
          enrollment_year: profileData.enrollment_year,
          expected_graduation_year: profileData.expected_graduation_year,
          graduation_year: profileData.graduation_year,
          current_company: profileData.current_company,
          current_position: profileData.current_position,
          department: profileData.department,
          lecturer_id: profileData.lecturer_id
        });

        let profile: Profile | null = null;
        let profileError: unknown;

        try {
          profile = await fetchProfileByAuthUserId(user.id);
        } catch (error) {
          profileError = error;
        }

        if (!profile) {
          if (hasSession) {
            await signOutRemote().catch(() => undefined);
          }
          return {
            success: false,
            error: profileError
              ? describeAuthError(profileError, 'Unable to load your CAMPLY profile.')
              : hasSession
                ? 'Your account was created, but its profile is not ready yet. Please sign in again.'
                : 'Account created. Confirm your email before signing in.'
          };
        }

        return {
          success: true,
          user: profile,
          requiresEmailConfirmation: !hasSession
        };
      } catch (error) {
        return { success: false, error: describeAuthError(error, 'Unable to create your account.') };
      }
    }

    await wait(350);

    // Strictly prevent self-registration as ADMIN
    const requestedRole: PublicLoginRole =
      profileData.role === 'ALUMNI' || profileData.role === 'LECTURER'
        ? profileData.role
        : 'STUDENT';

    const newUser: Profile = {
      id: `user-${Date.now()}`,
      full_name: profileData.full_name || 'New Member',
      email,
      role: requestedRole,
      avatar_url: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=256&auto=format&fit=crop&q=80',
      headline: `${requestedRole.charAt(0) + requestedRole.slice(1).toLowerCase()} at ${profileData.university || 'Campus'}`,
      bio: 'Recently joined CAMPLY network.',
      university: profileData.university || 'Universitas Indonesia',
      faculty: profileData.faculty,
      major: profileData.major,
      student_id: requestedRole === 'STUDENT' ? profileData.student_id : undefined,
      enrollment_year: requestedRole === 'STUDENT' ? profileData.enrollment_year : undefined,
      expected_graduation_year:
        requestedRole === 'STUDENT' ? profileData.expected_graduation_year : undefined,
      graduation_year: requestedRole === 'ALUMNI' ? profileData.graduation_year : undefined,
      current_company: requestedRole === 'ALUMNI' ? profileData.current_company : undefined,
      current_position: requestedRole === 'ALUMNI' ? profileData.current_position : undefined,
      department: requestedRole === 'LECTURER' ? profileData.department : undefined,
      lecturer_id: requestedRole === 'LECTURER' ? profileData.lecturer_id : undefined,
      skills: ['Communication', 'Teamwork'],
      connections_count: 1,
      mutual_connections: 0,
      created_at: new Date().toISOString(),
      requested_role: requestedRole,
      verification_status: 'VERIFIED'
    };

    return { success: true, user: newUser };
  },

  async signOut(): Promise<void> {
    if (isSupabaseConfigured) {
      try {
        await signOutRemote();
      } catch (error) {
        console.error('Unable to sign out from Supabase:', error);
      }
    }
  }
};
