import { FacultyInfo, NotificationItem, Profile } from '../../../types';
import { fetchAdminProfileIds, fetchProfiles } from './profiles';
import { toConnectionRequest, toFaculty, toNotification } from '../mappers';
import { db, rowsOrThrow } from './client';

export interface CommunityMessage {
  id: string;
  recipientId: string;
  text: string;
  sentAt: string;
}

export interface CommunitySnapshot {
  members: Profile[];
  faculties: FacultyInfo[];
  sentRequestIds: string[];
  connectedIds: string[];
  followingIds: string[];
  messages: CommunityMessage[];
  notifications: NotificationItem[];
  incomingRequests: ReturnType<typeof toConnectionRequest>[];
}

const formatSentAt = (value: string | null): string => {
  if (!value) return 'Just now';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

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

export const fetchFaculties = async (): Promise<FacultyInfo[]> => {
  const [facultyRows, departmentRows] = await Promise.all([
    db().from('faculties').select('*').order('display_order', { ascending: true }),
    db().from('departments').select('faculty_id, name').order('name', { ascending: true })
  ]);

  const departmentsByFaculty = new Map<string, string[]>();
  rowsOrThrow(departmentRows).forEach((row) => {
    if (!row.faculty_id) return;
    const names = departmentsByFaculty.get(row.faculty_id) ?? [];
    names.push(row.name);
    departmentsByFaculty.set(row.faculty_id, names);
  });

  return rowsOrThrow(facultyRows).map((row) =>
    toFaculty(row, departmentsByFaculty.get(row.id))
  );
};

export const fetchCommunity = async (currentProfileId?: string): Promise<CommunitySnapshot> => {
  const empty: CommunitySnapshot = {
    members: [],
    faculties: [],
    sentRequestIds: [],
    connectedIds: [],
    followingIds: [],
    messages: [],
    notifications: [],
    incomingRequests: []
  };

  const rowsOrEmpty = <T>(result: { data: T[] | null; error: { message: string } | null }, label: string): T[] => {
    if (!result.error) return result.data ?? [];
    if (result.error.message.includes('permission denied')) {
      console.warn(`Unable to load ${label}: ${result.error.message}`);
      return [];
    }
    throw new Error(result.error.message);
  };

  const [connectionRows, requestRows, followRows, faculties, adminIds] = await Promise.all([
    db().from('connections').select('user_id, connected_user_id'),
    db().from('connection_requests').select('*'),
    db().from('follows').select('follower_id, following_id'),
    fetchFaculties(),
    fetchAdminProfileIds()
  ]);

  const members = await fetchProfiles(currentProfileId);
  const connections = rowsOrEmpty(connectionRows, 'connections');
  const requests = rowsOrEmpty(requestRows, 'connection requests');
  const follows = rowsOrEmpty(followRows, 'follows');

  if (!currentProfileId) {
    return { ...empty, members, faculties };
  }

  const [messageRows, notificationRows] = await Promise.all([
    db()
      .from('messages')
      .select('*')
      .or(`sender_id.eq.${currentProfileId},recipient_id.eq.${currentProfileId}`)
      .order('created_at', { ascending: true }),
    db()
      .from('notifications')
      .select('*')
      .eq('user_id', currentProfileId)
      .order('created_at', { ascending: false })
  ]);

  const profilesById = new Map(members.map((member) => [member.id, member]));

  return {
    members,
    faculties,
    connectedIds: connectedIdsOf(currentProfileId, connections).filter(
      (id) => !adminIds.has(id)
    ),
    sentRequestIds: requests
      .filter((row) => row.sender_id === currentProfileId && row.status === 'PENDING')
      .flatMap((row) =>
        row.receiver_id && !adminIds.has(row.receiver_id) ? [row.receiver_id] : []
      ),
    followingIds: follows
      .filter(
        (row) =>
          row.follower_id === currentProfileId &&
          row.following_id &&
          !adminIds.has(row.following_id)
      )
      .flatMap((row) => [row.following_id as string]),
    messages: rowsOrEmpty(messageRows, 'messages').map((row) => ({
      id: row.id,
      recipientId: row.recipient_id || '',
      text: row.body,
      sentAt: formatSentAt(row.created_at)
    })),
    notifications: rowsOrEmpty(notificationRows, 'notifications').map(toNotification),
    incomingRequests: requests
      .filter(
        (row) =>
          row.receiver_id === currentProfileId &&
          row.status === 'PENDING' &&
          Boolean(row.sender_id) &&
          !adminIds.has(row.sender_id as string)
      )
      .map((row) =>
        toConnectionRequest(
          row,
          row.sender_id ? profilesById.get(row.sender_id) : undefined,
          row.receiver_id ? profilesById.get(row.receiver_id) : undefined
        )
      )
  };
};

export const fetchNotifications = async (
  currentProfileId: string
): Promise<NotificationItem[]> => {
  const { data, error } = await db()
    .from('notifications')
    .select('*')
    .eq('user_id', currentProfileId)
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []).map(toNotification);
};

export const sendConnectionRequest = async (
  senderId: string,
  receiverId: string,
  note?: string
): Promise<void> => {
  const { error } = await db().from('connection_requests').insert({
    sender_id: senderId,
    receiver_id: receiverId,
    status: 'PENDING',
    note: note ?? null
  });
  if (error) throw new Error(error.message);
};

export const respondToConnectionRequest = async (
  requestId: string,
  receiverId: string,
  accept: boolean
): Promise<{ status: 'ACCEPTED' | 'REJECTED'; senderId: string }> => {
  const { data: request, error: findError } = await db()
    .from('connection_requests')
    .select('id, sender_id, status')
    .eq('id', requestId)
    .eq('receiver_id', receiverId)
    .maybeSingle();
  if (findError) throw new Error(findError.message);
  if (!request) throw new Error('This connection request is no longer available.');
  if (request.status !== 'PENDING') {
    throw new Error('This connection request has already been handled.');
  }
  if (!request.sender_id) throw new Error('This connection request is missing a sender.');

  const status = accept ? 'ACCEPTED' : 'REJECTED';
  const { error: updateError } = await db()
    .from('connection_requests')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', requestId);
  if (updateError) throw new Error(updateError.message);

  if (accept) {
    const { error: insertError } = await db().from('connections').upsert(
      { user_id: request.sender_id, connected_user_id: receiverId },
      { onConflict: 'user_id,connected_user_id', ignoreDuplicates: true }
    );
    if (insertError) throw new Error(insertError.message);
  }

  return { status, senderId: request.sender_id };
};

export const toggleFollow = async (
  followerId: string,
  followingId: string,
  isFollowing: boolean
): Promise<void> => {
  if (isFollowing) {
    const { error } = await db()
      .from('follows')
      .delete()
      .eq('follower_id', followerId)
      .eq('following_id', followingId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await db().from('follows').insert({
    follower_id: followerId,
    following_id: followingId
  });
  if (error) throw new Error(error.message);
};

export const sendMessage = async (
  senderId: string,
  recipientId: string,
  text: string
): Promise<CommunityMessage> => {
  const { data, error } = await db()
    .from('messages')
    .insert({ sender_id: senderId, recipient_id: recipientId, body: text })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    recipientId: data.recipient_id || recipientId,
    text: data.body,
    sentAt: formatSentAt(data.created_at)
  };
};

export const markNotificationRead = async (
  notificationId: string,
  currentProfileId: string
): Promise<void> => {
  const { error } = await db()
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', currentProfileId);
  if (error) throw new Error(error.message);
};

export const markAllNotificationsRead = async (currentProfileId: string): Promise<void> => {
  const { error } = await db()
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', currentProfileId);
  if (error) throw new Error(error.message);
};
