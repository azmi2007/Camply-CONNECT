import { CreateEventInput, EventItem } from '../../../types';
import { toEvent, toProfile } from '../mappers';
import { db, rowsOrThrow } from './client';
import { isPublicMemberProfile } from './profiles';

const profileSummary = (row: ReturnType<typeof toProfile>) => ({
  full_name: row.full_name,
  avatar_url: row.avatar_url,
  role: row.role,
  faculty: row.faculty
});

export const fetchEvents = async (currentProfileId?: string): Promise<EventItem[]> => {
  const [eventRows, profileRows] = await Promise.all([
    db().from('events').select('*').order('event_date', { ascending: true }),
    db().from('profiles').select('*')
  ]);

  const profiles = new Map(
    rowsOrThrow(profileRows)
      .map(toProfile)
      .filter(isPublicMemberProfile)
      .map((row) => [row.id, row])
  );
  const savedEventIds = new Set<string>();
  const registeredEventIds = new Set<string>();

  if (currentProfileId) {
    const [savedRows, registrationRows] = await Promise.all([
      db().from('saved_events').select('event_id').eq('user_id', currentProfileId),
      db().from('event_registrations').select('event_id').eq('user_id', currentProfileId)
    ]);
    rowsOrThrow(savedRows).forEach((row) => row.event_id && savedEventIds.add(row.event_id));
    rowsOrThrow(registrationRows).forEach(
      (row) => row.event_id && registeredEventIds.add(row.event_id)
    );
  }

  return rowsOrThrow(eventRows).map((row) => {
    const organizer = row.organizer_id ? profiles.get(row.organizer_id) : undefined;
    return toEvent(
      row,
      organizer ? profileSummary(organizer) : undefined,
      {
        is_registered: registeredEventIds.has(row.id),
        is_saved: savedEventIds.has(row.id)
      }
    );
  });
};

export const createEvent = async (input: CreateEventInput): Promise<EventItem> => {
  const { data, error } = await db()
    .from('events')
    .insert({
      organizer_id: input.organizer_id,
      title: input.title,
      description: input.description,
      banner_url: input.banner_url,
      category: input.category === 'All Events' ? 'Workshop' : input.category,
      event_date: input.event_date,
      start_time: input.start_time,
      end_time: input.end_time,
      location: input.location,
      is_online: input.is_online ?? false,
      online_link: input.online_link ?? null,
      max_participants: input.max_participants,
      current_participants: 1,
      status: 'UPCOMING',
      tags: input.tags,
      faculty: input.faculty ?? null,
      agenda: input.agenda ?? [],
      is_featured: input.is_featured ?? false
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return toEvent(data, input.organizer, { is_registered: true });
};

export const registerEvent = async (eventId: string, profileId: string): Promise<void> => {
  const { error } = await db().from('event_registrations').insert({
    event_id: eventId,
    user_id: profileId
  });
  if (error) throw new Error(error.message);
};

export const cancelRegistration = async (eventId: string, profileId: string): Promise<void> => {
  const { error } = await db()
    .from('event_registrations')
    .delete()
    .eq('event_id', eventId)
    .eq('user_id', profileId);
  if (error) throw new Error(error.message);
};

export const toggleSaveEvent = async (
  eventId: string,
  profileId: string,
  isSaved: boolean
): Promise<void> => {
  if (isSaved) {
    const { error } = await db()
      .from('saved_events')
      .delete()
      .eq('event_id', eventId)
      .eq('user_id', profileId);
    if (error) throw new Error(error.message);
    return;
  }
  const { error } = await db().from('saved_events').insert({
    event_id: eventId,
    user_id: profileId
  });
  if (error) throw new Error(error.message);
};
