import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const jsonResponse = (body: unknown, status: number, origin: string) =>
  new Response(JSON.stringify(body), {
    status,
    headers: {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Vary': 'Origin',
      'Content-Type': 'application/json'
    }
  });

const invalidCredentials = (origin: string) =>
  jsonResponse({ error: 'Email/ID atau kata sandi tidak valid.' }, 401, origin);

const resolveAllowedOrigin = (requestOrigin: string): string | null => {
  const configured = Deno.env.get('CAMPLY_APP_ORIGIN') || '';
  const allowedList = configured
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowedList.length === 0) return null;
  return allowedList.includes(requestOrigin) ? requestOrigin : null;
};

serve(async (request) => {
  const requestOrigin = request.headers.get('origin') || '';
  const allowedOrigin = resolveAllowedOrigin(requestOrigin);
  if (!allowedOrigin) {
    return new Response('Origin not allowed', { status: 403 });
  }
  if (request.method === 'OPTIONS') {
    return new Response('ok', {
      headers: {
        'Access-Control-Allow-Origin': allowedOrigin,
        'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Vary': 'Origin'
      }
    });
  }
  if (request.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const rateLimitSecret = Deno.env.get('AUTH_RATE_LIMIT_SECRET');
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !rateLimitSecret) {
    return jsonResponse({ error: 'Login service is not configured.' }, 503, allowedOrigin);
  }

  let identifier: string;
  let password: string;
  try {
    const body = await request.json();
    identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
    password = typeof body.password === 'string' ? body.password : '';
  } catch {
    return invalidCredentials(allowedOrigin);
  }
  if (!/^[a-zA-Z0-9._@+-]{1,128}$/.test(identifier) || !password || password.length > 1024) {
    return invalidCredentials(allowedOrigin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const rateKeyDigest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`${rateLimitSecret}:${identifier.toLowerCase()}`)
  );
  const rateKeyHash = Array.from(new Uint8Array(rateKeyDigest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
  const { data: canAttempt, error: rateLimitError } = await adminClient.rpc(
    'consume_identifier_login_attempt',
    { rate_key_hash_value: rateKeyHash }
  );
  if (rateLimitError) {
    return jsonResponse({ error: 'Login service is temporarily unavailable.' }, 503, allowedOrigin);
  }
  if (!canAttempt) {
    return jsonResponse({ error: 'Email/ID atau kata sandi tidak valid.' }, 429, allowedOrigin);
  }

  const identifiers = await Promise.all([
    adminClient.from('student_profiles').select('user_id').eq('student_id', identifier).limit(2),
    adminClient.from('alumni_profiles').select('user_id').eq('alumni_id', identifier).limit(2),
    adminClient.from('alumni_profiles').select('user_id').eq('nim', identifier).limit(2),
    adminClient.from('lecturer_profiles').select('user_id').eq('lecturer_id', identifier).limit(2)
  ]);
  if (identifiers.some((result) => result.error)) {
    return jsonResponse({ error: 'Login service is temporarily unavailable.' }, 503, allowedOrigin);
  }

  const userIds = new Set(
    identifiers.flatMap((result) => (result.data || []).map((row) => row.user_id))
  );
  if (userIds.size !== 1) return invalidCredentials(allowedOrigin);

  const { data: profile, error: profileError } = await adminClient
    .from('profiles')
    .select('email')
    .eq('id', [...userIds][0])
    .maybeSingle();
  if (profileError || !profile?.email) return invalidCredentials(allowedOrigin);

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data, error } = await authClient.auth.signInWithPassword({
    email: profile.email,
    password
  });
  if (error || !data.session) return invalidCredentials(allowedOrigin);

  return jsonResponse({ session: data.session }, 200, allowedOrigin);
});
