import { supabase } from '../client';

const requireClient = () => {
  if (!supabase) throw new Error('Supabase is not configured.');
  return supabase;
};

export const signInWithPassword = async (email: string, password: string) => {
  const { data, error } = await requireClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (!data.user) throw new Error('Unable to sign in.');
  return data.user;
};

export const signUpWithMetadata = async (
  email: string,
  password: string,
  metadata: Record<string, string | number | undefined>
) => {
  const payload = Object.fromEntries(
    Object.entries(metadata).filter(([, value]) => value !== undefined)
  );
  const { data, error } = await requireClient().auth.signUp({
    email,
    password,
    options: { data: payload }
  });
  if (error) throw error;
  if (!data.user) throw new Error('Unable to create your account.');
  return { user: data.user, hasSession: Boolean(data.session) };
};

export const getSession = async () => {
  const { data, error } = await requireClient().auth.getSession();
  if (error) throw error;
  return data.session;
};

export const sendPasswordReset = async (email: string) => {
  const redirectTo = `${window.location.origin}/reset-password`;
  const { error } = await requireClient().auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
};

export const updatePassword = async (password: string) => {
  const { error } = await requireClient().auth.updateUser({ password });
  if (error) throw error;
};

export const signOut = async () => {
  const { error } = await requireClient().auth.signOut();
  if (error) throw error;
};
