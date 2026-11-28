import { SupabaseClient } from '@supabase/supabase-js';
import { supabase } from '../client';
import { Database } from '../database.types';

export type CamplyClient = SupabaseClient<Database>;

export const db = (): CamplyClient => {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
};

type QueryResult<T> = { data: T[] | null; error: { message: string } | null };

export const rowsOrThrow = <T>(result: QueryResult<T>): T[] => {
  if (result.error) throw new Error(result.error.message);
  return result.data ?? [];
};

export const singleOrThrow = <T>(result: QueryResult<T>): T | null => {
  const rows = rowsOrThrow(result);
  return rows[0] ?? null;
};
