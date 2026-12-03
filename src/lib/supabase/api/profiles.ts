import { Profile } from '../../../types';
import { toProfile } from '../mappers';
import { ProfileInsert } from '../database.types';
import { db, rowsOrThrow } from './client';

type EditableField = keyof Profile & keyof ProfileInsert;

const EDITABLE_PROFILE_FIELDS: EditableField[] = [
  'full_name',
  'avatar_url',
  'cover_url',
  'bio',
  'headline',
  'university',
  'faculty',
  'major',
  'location',
  'industry',
  'interests',
  'student_id',
  'enrollment_year',
  'expected_graduation_year',
  'graduation_year',
  'current_company',
  'current_position',
  'department',
  'lecturer_id',
  'is_innovator',
  'project_title',
  'achievement',
  'activity_indicator',
  'is_mentor_available',
  'mentor_expertise',
  'skills',
  'linkedin_url',
  'github_url',
  'portfolio_url'
];

const connectedIdsOf = (
  profileId: string,
  connections: { user_id: string | null; connected_user_id: string | null }[]
): string[] =>
  connections.flatMap((connection) => {
    if (connection.user_id === profileId && connection.connected_user_id) {
      return [connection.connected_user_id];
    }
    if (connection.connected_user_id === profileId && connection.user_id) {
      return [connection.user_id];
    }
    return [];
  });

const rowsOrEmpty = <T>(result: { data: T[] | null; error: { message: string } | null }, label: string): T[] => {
  if (!result.error) return result.data ?? [];
  if (result.error.message.includes('permission denied')) {
    console.warn(`Unable to load ${label}: ${result.error.message}`);
    return [];
  }
  throw new Error(result.error.message);
};

export const fetchProfiles = async (currentProfileId?: string): Promise<Profile[]> => {
  const [profileRows, connectionRows, followRows] = await Promise.all([
    db().from('profiles').select('*'),
    db().from('connections').select('user_id, connected_user_id'),
    db().from('follows').select('follower_id, following_id')
  ]);

  const profiles = rowsOrThrow(profileRows).map(toProfile);
  const connections = rowsOrEmpty(connectionRows, 'connections');
  const follows = rowsOrEmpty(followRows, 'follows');
  const ownConnections = currentProfileId ? connectedIdsOf(currentProfileId, connections) : [];

  return profiles.map((profile) => ({
    ...profile,
    connections_count: connectedIdsOf(profile.id, connections).length,
    followers_count: follows.filter((follow) => follow.following_id === profile.id).length,
    mutual_connections: currentProfileId
      ? connectedIdsOf(profile.id, connections).filter((id) => ownConnections.includes(id)).length
      : undefined
  }));
};

export const fetchProfileByAuthUserId = async (authUserId: string): Promise<Profile | null> => {
  const { data, error } = await db()
    .from('profiles')
    .select('*')
    .or(`id.eq.${authUserId},auth_user_id.eq.${authUserId}`)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toProfile(data) : null;
};

export const updateProfile = async (
  profileId: string,
  updates: Partial<Profile>
): Promise<Profile | null> => {
  const payload: Record<string, unknown> = {};
  for (const field of EDITABLE_PROFILE_FIELDS) {
    const value = updates[field];
    if (value !== undefined) payload[field] = value;
  }

  const { data, error } = await db()
    .from('profiles')
    .update(payload as Partial<ProfileInsert>)
    .eq('id', profileId)
    .select('*')
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? toProfile(data) : null;
};
