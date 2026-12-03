import { db } from './client';

const AVATAR_BUCKET = 'avatars';
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const IMAGE_EXTENSIONS: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif'
};

const uploadProfileImage = async (
  profileId: string,
  file: File,
  prefix: 'avatar' | 'cover'
): Promise<string> => {
  const extension = IMAGE_EXTENSIONS[file.type];
  if (!extension) {
    throw new Error('Choose a JPG, PNG, WebP, or GIF image.');
  }
  if (file.size > MAX_IMAGE_SIZE) {
    throw new Error('Images must be 5 MB or smaller.');
  }

  const client = db();
  const folder = profileId;

  // Replace older uploads of the same kind so the bucket keeps only the current image.
  const { data: existing } = await client.storage.from(AVATAR_BUCKET).list(folder);
  const previous = (existing ?? []).filter((entry) => entry.name.startsWith(`${prefix}-`));
  if (previous.length > 0) {
    await client.storage
      .from(AVATAR_BUCKET)
      .remove(previous.map((entry) => `${folder}/${entry.name}`));
  }

  const path = `${folder}/${prefix}-${Date.now()}.${extension}`;
  const { error } = await client.storage.from(AVATAR_BUCKET).upload(path, file, {
    cacheControl: '3600',
    contentType: file.type,
    upsert: false
  });
  if (error) throw new Error(error.message);

  const { data } = client.storage.from(AVATAR_BUCKET).getPublicUrl(path);
  return data.publicUrl;
};

export const uploadAvatar = (profileId: string, file: File): Promise<string> =>
  uploadProfileImage(profileId, file, 'avatar');

export const uploadCover = (profileId: string, file: File): Promise<string> =>
  uploadProfileImage(profileId, file, 'cover');
