import {
  INITIAL_EVENTS,
  INITIAL_JOBS,
  INITIAL_MEMBERS,
  INITIAL_NOTIFICATIONS
} from './mockData';
import {
  ConnectionRequest,
  EventItem,
  JobVacancy,
  MentorshipRequest,
  NotificationItem,
  Profile
} from '../types';

/**
 * Store instances must never mutate exported mock fixtures. Keeping the fixtures
 * immutable in practice makes the mock and Supabase-backed paths interchangeable.
 */
const clone = <T>(value: T): T => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value)) as T;
};

export const createMockEvents = (): EventItem[] =>
  clone(INITIAL_EVENTS).map((event) =>
    event.organizer?.role === 'ADMIN' ? { ...event, organizer: undefined } : event
  );
export const createMockJobs = (): JobVacancy[] =>
  clone(INITIAL_JOBS).map((job) =>
    job.poster?.role === 'ADMIN' ? { ...job, poster: undefined } : job
  );
export const createMockMembers = (): Profile[] => clone(INITIAL_MEMBERS);
export const createMockNotifications = (): NotificationItem[] => clone(INITIAL_NOTIFICATIONS);

const buildMockConnectionRequest = (
  id: string,
  senderId: string,
  receiverId: string,
  note: string,
  createdAt: string
): ConnectionRequest => {
  const sender = INITIAL_MEMBERS.find((member) => member.id === senderId);
  const receiver = INITIAL_MEMBERS.find((member) => member.id === receiverId);
  return {
    id,
    sender_id: senderId,
    sender,
    receiver_id: receiverId,
    receiver,
    status: 'PENDING',
    note,
    created_at: createdAt
  };
};

export const createMockConnectionRequests = (): ConnectionRequest[] =>
  clone([
    buildMockConnectionRequest(
      'conn-req-01',
      'user-alumni-02',
      'user-student-01',
      'I mentored your hackathon team last year. Would love to stay connected.',
      '2026-11-30T09:15:00Z'
    ),
    buildMockConnectionRequest(
      'conn-req-02',
      'user-student-02',
      'user-alumni-01',
      'Your design systems talk shaped my portfolio. Could we connect?',
      '2026-11-29T14:40:00Z'
    ),
    buildMockConnectionRequest(
      'conn-req-03',
      'user-alumni-03',
      'user-lecturer-01',
      'I would like to discuss the campus research collaboration you announced.',
      '2026-11-28T11:05:00Z'
    )
  ]);

const INITIAL_MENTORSHIP_REQUESTS: MentorshipRequest[] = [
  {
    id: 'req-01',
    student_id: 'user-student-01',
    mentor_id: 'user-alumni-01',
    topic: 'Design Systems Portfolio Review',
    message:
      'Hi Sarah! I loved your recent talk on UI component architecture. Could I get your feedback on my case study?',
    preferred_schedule: 'Thursday afternoons (Zoom)',
    status: 'ACCEPTED',
    created_at: '2026-11-10T14:00:00Z'
  }
];

export const createMockMentorshipRequests = (): MentorshipRequest[] => clone(INITIAL_MENTORSHIP_REQUESTS);
