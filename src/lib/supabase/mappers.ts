import {
  Company,
  ConnectionRequest,
  ConnectionStatus,
  EventItem,
  EventStatus,
  FacultyInfo,
  JobStatus,
  JobVacancy,
  MentorshipRequest,
  MentorshipStatus,
  NotificationItem,
  Profile,
  ProfileVerificationStatus,
  PublicRegistrationRole,
  UserRole,
  WorkMode
} from '../../types';
import {
  CompanyRow,
  ConnectionRequestRow,
  EventRow,
  FacultyRow,
  JobRow,
  MentorshipRow,
  NotificationRow,
  ProfileInsert,
  ProfileRow
} from './database.types';

const DEFAULT_AVATAR_URL =
  'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=256&auto=format&fit=crop&q=80';

/** Converts nullable PostgreSQL fields into the UI's stable domain model. */
export const toProfile = (row: ProfileRow): Profile => ({
  id: row.id,
  full_name: row.full_name,
  email: row.email,
  role: row.role as UserRole,
  avatar_url: row.avatar_url || DEFAULT_AVATAR_URL,
  cover_url: row.cover_url || undefined,
  bio: row.bio || undefined,
  headline: row.headline || undefined,
  university: row.university || 'Universitas Indonesia',
  faculty: row.faculty || undefined,
  major: row.major || undefined,
  location: row.location || undefined,
  industry: row.industry || undefined,
  interests: row.interests || undefined,
  student_id: row.student_id || undefined,
  enrollment_year: row.enrollment_year || undefined,
  expected_graduation_year: row.expected_graduation_year || undefined,
  graduation_year: row.graduation_year || undefined,
  current_company: row.current_company || undefined,
  current_position: row.current_position || undefined,
  department: row.department || undefined,
  lecturer_id: row.lecturer_id || undefined,
  is_innovator: row.is_innovator || undefined,
  project_title: row.project_title || undefined,
  achievement: row.achievement || undefined,
  activity_indicator: row.activity_indicator || undefined,
  is_mentor_available: row.is_mentor_available || undefined,
  mentor_expertise: row.mentor_expertise || undefined,
  skills: row.skills || undefined,
  linkedin_url: row.linkedin_url || undefined,
  github_url: row.github_url || undefined,
  portfolio_url: row.portfolio_url || undefined,
  created_at: row.created_at || undefined,
  updated_at: row.updated_at || undefined,
  requested_role: row.requested_role as PublicRegistrationRole,
  verification_status: row.verification_status as ProfileVerificationStatus,
  account_status: row.account_status || 'ACTIVE'
});

/** Whitelists profile fields that may be submitted to Supabase. */
export const toProfileInsert = (profile: Partial<Profile>, authUserId: string): ProfileInsert => ({
  auth_user_id: authUserId,
  full_name: profile.full_name || 'New Member',
  email: profile.email || '',
  // Client-side profile creation is always least-privilege. Elevated access
  // is assigned by an administrator through the verification workflow.
  role: 'STUDENT',
  requested_role:
    profile.requested_role || (profile.role && profile.role !== 'ADMIN' ? profile.role : 'STUDENT'),
  verification_status: 'UNVERIFIED',
  avatar_url: profile.avatar_url || null,
  bio: profile.bio || null,
  cover_url: profile.cover_url || null,
  headline: profile.headline || null,
  university: profile.university || 'Universitas Indonesia',
  faculty: profile.faculty || null,
  major: profile.major || null,
  location: profile.location || null,
  industry: profile.industry || null,
  interests: profile.interests || [],
  student_id: profile.student_id || null,
  enrollment_year: profile.enrollment_year || null,
  expected_graduation_year: profile.expected_graduation_year || null,
  graduation_year: profile.graduation_year || null,
  current_company: profile.current_company || null,
  current_position: profile.current_position || null,
  department: profile.department || null,
  lecturer_id: profile.lecturer_id || null,
  is_innovator: profile.is_innovator || false,
  project_title: profile.project_title || null,
  achievement: profile.achievement || null,
  activity_indicator: profile.activity_indicator || null,
  skills: profile.skills || []
});

const DEFAULT_EVENT_BANNER =
  'https://images.unsplash.com/photo-1523580494863-6f3031224c94?w=800&auto=format&fit=crop&q=80';
const DEFAULT_COMPANY_LOGO =
  'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80';

const oneOf = <T extends string>(allowed: readonly T[], value: string, fallback: T): T =>
  allowed.includes(value as T) ? (value as T) : fallback;

const EVENT_STATUSES: EventStatus[] = ['UPCOMING', 'ONGOING', 'COMPLETED', 'CANCELLED'];
const JOB_STATUSES: JobStatus[] = ['ACTIVE', 'CLOSED'];
const MENTORSHIP_STATUSES: MentorshipStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED', 'COMPLETED'];
const CONNECTION_STATUSES: ConnectionStatus[] = ['PENDING', 'ACCEPTED', 'REJECTED'];
const WORK_MODES: WorkMode[] = ['Remote', 'Hybrid', 'On-site'];
const NOTIFICATION_TYPES: NotificationItem['type'][] = [
  'CONNECTION',
  'EVENT',
  'JOB',
  'MENTORSHIP',
  'SYSTEM'
];

export const toCompany = (row: CompanyRow): Company => ({
  id: row.id,
  name: row.name,
  logo_url: row.logo_url || DEFAULT_COMPANY_LOGO,
  industry: row.industry || '',
  location: row.location || '',
  website: row.website || undefined,
  description: row.description || undefined,
  verified: row.verified ?? true
});

export const toEvent = (
  row: EventRow,
  organizer?: EventItem['organizer'],
  flags: { is_registered?: boolean; is_saved?: boolean } = {}
): EventItem => ({
  id: row.id,
  organizer_id: row.organizer_id || '',
  organizer,
  title: row.title,
  description: row.description,
  agenda: row.agenda || [],
  banner_url: row.banner_url || DEFAULT_EVENT_BANNER,
  category: row.category,
  faculty: row.faculty || undefined,
  event_date: row.event_date,
  start_time: row.start_time.slice(0, 5),
  end_time: row.end_time.slice(0, 5),
  location: row.location,
  is_online: row.is_online ?? false,
  online_link: row.online_link || undefined,
  registration_deadline: row.registration_deadline || undefined,
  max_participants: row.max_participants ?? 100,
  current_participants: row.current_participants ?? 0,
  status: oneOf(EVENT_STATUSES, row.status, 'UPCOMING'),
  is_featured: row.is_featured ?? false,
  tags: row.tags || [],
  is_registered: flags.is_registered ?? false,
  is_saved: flags.is_saved ?? false
});

export const toJob = (
  row: JobRow,
  company: Company,
  poster?: JobVacancy['poster'],
  flags: { is_saved?: boolean; is_applied?: boolean } = {}
): JobVacancy => ({
  id: row.id,
  company_id: row.company_id || '',
  company,
  poster_id: row.poster_id || '',
  poster,
  title: row.title,
  description: row.description,
  requirements: row.requirements || [],
  location: row.location,
  work_mode: row.work_mode ? oneOf(WORK_MODES, row.work_mode, 'On-site') : undefined,
  faculty: row.faculty || undefined,
  employment_type: row.employment_type,
  salary_range: row.salary_range || undefined,
  deadline: row.deadline || '',
  application_url: row.application_url || undefined,
  status: oneOf(JOB_STATUSES, row.status, 'ACTIVE'),
  created_at: row.created_at || new Date().toISOString(),
  updated_at: row.updated_at || undefined,
  is_saved: flags.is_saved ?? false,
  is_applied: flags.is_applied ?? false
});

export const toMentorshipRequest = (
  row: MentorshipRow,
  student?: MentorshipRequest['student'],
  mentor?: MentorshipRequest['mentor']
): MentorshipRequest => ({
  id: row.id,
  student_id: row.student_id || '',
  student,
  mentor_id: row.mentor_id || '',
  mentor,
  topic: row.topic,
  message: row.message,
  preferred_schedule: row.preferred_schedule || undefined,
  status: oneOf(MENTORSHIP_STATUSES, row.status, 'PENDING'),
  created_at: row.created_at || new Date().toISOString(),
  updated_at: row.updated_at || undefined
});

export const toNotification = (row: NotificationRow): NotificationItem => ({
  id: row.id,
  user_id: row.user_id || '',
  title: row.title,
  message: row.message,
  type: oneOf(NOTIFICATION_TYPES, row.type, 'SYSTEM'),
  link: row.link || undefined,
  is_read: row.is_read ?? false,
  created_at: row.created_at || new Date().toISOString()
});

export const toConnectionRequest = (
  row: ConnectionRequestRow,
  sender?: ConnectionRequest['sender'],
  receiver?: ConnectionRequest['receiver']
): ConnectionRequest => ({
  id: row.id,
  sender_id: row.sender_id || '',
  sender,
  receiver_id: row.receiver_id || '',
  receiver,
  status: oneOf(CONNECTION_STATUSES, row.status, 'PENDING'),
  note: row.note || undefined,
  created_at: row.created_at || new Date().toISOString()
});

/** Counts are computed from live profiles, events, and jobs by the consuming pages. */
export const toFaculty = (row: FacultyRow, departments: string[] = []): FacultyInfo => ({
  id: row.id,
  name: row.name,
  short_name: row.short_name || row.code || 'FAC',
  category_key: row.category_key || row.name,
  description: row.description || '',
  member_count: 0,
  alumni_count: 0,
  career_count: 0,
  departments,
  featured_communities: row.featured_communities || [],
  accent_color: row.accent_color || '#7865F5'
});
