import { Profile } from '../../../types';
import { toProfile } from '../mappers';
import { ProfileInsert } from '../database.types';
import { db, rowsOrThrow } from './client';

type EditableField = keyof Profile & keyof ProfileInsert;

/** Admin accounts stay out of every member-facing directory and network view. */
export const isPublicMemberProfile = (profile: Pick<Profile, 'role'>): boolean =>
  profile.role !== 'ADMIN';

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

export const fetchAdminProfileIds = async (): Promise<Set<string>> => {
  const result = await db().from('profiles').select('id, role').eq('role', 'ADMIN');
  return new Set(rowsOrEmpty(result, 'administrator profiles').map((row) => row.id));
};

type ConnectionRow = { user_id: string | null; connected_user_id: string | null };
type FollowRow = { follower_id: string | null; following_id: string | null };

const withConnectionStats = (
  profile: Profile,
  connections: ConnectionRow[],
  follows: FollowRow[],
  currentProfileId?: string
): Profile => {
  const ownConnections = currentProfileId
    ? connectedIdsOf(currentProfileId, connections)
    : null;
  return {
    ...profile,
    connections_count: connectedIdsOf(profile.id, connections).length,
    followers_count: follows.filter((follow) => follow.following_id === profile.id).length,
    mutual_connections: ownConnections
      ? connectedIdsOf(profile.id, connections).filter((id) => ownConnections.includes(id)).length
      : undefined
  };
};

export const fetchProfiles = async (currentProfileId?: string): Promise<Profile[]> => {
  const [profileRows, connectionRows, followRows] = await Promise.all([
    db().from('profiles').select('*'),
    db().from('connections').select('user_id, connected_user_id'),
    db().from('follows').select('follower_id, following_id')
  ]);

  const profiles = rowsOrThrow(profileRows).map(toProfile).filter(isPublicMemberProfile);
  const connections = rowsOrEmpty(connectionRows, 'connections');
  const follows = rowsOrEmpty(followRows, 'follows');

  return profiles.map((profile) =>
    withConnectionStats(profile, connections, follows, currentProfileId)
  );
};

export const fetchProfileById = async (
  profileId: string,
  currentProfileId?: string
): Promise<Profile | null> => {
  const [profileResult, connectionRows, followRows] = await Promise.all([
    db().from('profiles').select('*').eq('id', profileId).maybeSingle(),
    db().from('connections').select('user_id, connected_user_id'),
    db().from('follows').select('follower_id, following_id')
  ]);

  if (profileResult.error) throw new Error(profileResult.error.message);
  if (!profileResult.data) return null;

  const connections = rowsOrEmpty(connectionRows, 'connections');
  const follows = rowsOrEmpty(followRows, 'follows');
  const profile = toProfile(profileResult.data);
  if (!isPublicMemberProfile(profile)) return null;

  return withConnectionStats(
    profile,
    connections,
    follows,
    currentProfileId
  );
};

export type ProfileNetworkRelation = 'CONNECTION' | 'FOLLOWING' | 'FOLLOWER' | 'MUTUAL';

export interface ProfileNetwork {
  connections: string[];
  following: string[];
  followers: string[];
  mutual: string[];
}

export const fetchProfileConnections = async (profileId: string): Promise<string[]> => {
  const [{ data, error }, adminIds] = await Promise.all([
    db().rpc('get_profile_connections', {
      target_profile_id: profileId
    }),
    fetchAdminProfileIds()
  ]);
  if (error) throw new Error(error.message);

  return Array.from(
    new Set(
      (data ?? []).flatMap((row) =>
        row.related_profile_id && !adminIds.has(row.related_profile_id)
          ? [row.related_profile_id]
          : []
      )
    )
  );
};

export const fetchProfileNetwork = async (profileId: string): Promise<ProfileNetwork> => {
  const [{ data, error }, adminIds] = await Promise.all([
    db().rpc('get_profile_network', {
      target_profile_id: profileId
    }),
    fetchAdminProfileIds()
  ]);
  if (error) throw new Error(error.message);

  const network: ProfileNetwork = { connections: [], following: [], followers: [], mutual: [] };
  for (const row of data ?? []) {
    if (!row.related_profile_id || adminIds.has(row.related_profile_id)) continue;
    switch (row.relation as ProfileNetworkRelation) {
      case 'CONNECTION':
        network.connections.push(row.related_profile_id);
        break;
      case 'FOLLOWING':
        network.following.push(row.related_profile_id);
        break;
      case 'FOLLOWER':
        network.followers.push(row.related_profile_id);
        break;
      case 'MUTUAL':
        network.mutual.push(row.related_profile_id);
        break;
    }
  }
  return network;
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
