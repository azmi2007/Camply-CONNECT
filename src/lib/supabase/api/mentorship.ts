import { MentorshipRequest, MentorshipStatus } from '../../../types';
import { toMentorshipRequest, toProfile } from '../mappers';
import { db, rowsOrThrow } from './client';
import { isPublicMemberProfile } from './profiles';

export interface MentorshipInput {
  mentorId: string;
  topic: string;
  message: string;
  preferredSchedule?: string;
  studentId: string;
}

export const fetchMentorshipRequests = async (): Promise<MentorshipRequest[]> => {
  const [requestRows, profileRows] = await Promise.all([
    db().from('mentorship_requests').select('*').order('created_at', { ascending: false }),
    db().from('profiles').select('*')
  ]);

  const profiles = new Map(
    rowsOrThrow(profileRows)
      .map(toProfile)
      .filter(isPublicMemberProfile)
      .map((row) => [row.id, row])
  );

  return rowsOrThrow(requestRows).map((row) =>
    toMentorshipRequest(
      row,
      row.student_id ? profiles.get(row.student_id) : undefined,
      row.mentor_id ? profiles.get(row.mentor_id) : undefined
    )
  );
};

export const sendMentorshipRequest = async (
  input: MentorshipInput
): Promise<MentorshipRequest> => {
  const { data, error } = await db()
    .from('mentorship_requests')
    .insert({
      student_id: input.studentId,
      mentor_id: input.mentorId,
      topic: input.topic,
      message: input.message,
      preferred_schedule: input.preferredSchedule ?? null,
      status: 'PENDING'
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return toMentorshipRequest(data);
};

export const updateMentorshipStatus = async (
  requestId: string,
  status: Exclude<MentorshipStatus, 'PENDING'>
): Promise<void> => {
  const { error } = await db()
    .from('mentorship_requests')
    .update({ status })
    .eq('id', requestId);
  if (error) throw new Error(error.message);
};
