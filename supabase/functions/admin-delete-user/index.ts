import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const resolveAllowedOrigin = (requestOrigin: string): string | null => {
  const configured = Deno.env.get('CAMPLY_APP_ORIGIN') || '';
  const allowedList = configured
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowedList.length === 0) return null;
  return allowedList.includes(requestOrigin) ? requestOrigin : null;
};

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
    return jsonResponse({ error: 'Method not allowed.' }, 405, allowedOrigin);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Admin user service is not configured.' }, 503, allowedOrigin);
  }

  const authHeader = request.headers.get('authorization') || '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) {
    return jsonResponse({ error: 'Authentication required.' }, 401, allowedOrigin);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: actorData, error: actorError } = await authClient.auth.getUser(jwt);
  if (actorError || !actorData.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401, allowedOrigin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const actorId = actorData.user.id;

  const [actorProfileRes, actorRoleRes, actorPermRes] = await Promise.all([
    adminClient.from('profiles').select('account_status').eq('id', actorId).maybeSingle(),
    adminClient
      .from('user_roles')
      .select('verification_status')
      .eq('user_id', actorId)
      .eq('role', 'ADMIN')
      .maybeSingle(),
    adminClient
      .from('admin_permissions')
      .select('permission')
      .eq('user_id', actorId)
      .eq('permission', 'admin.manage')
      .maybeSingle()
  ]);

  const isSuperAdmin =
    actorProfileRes.data?.account_status === 'ACTIVE' &&
    actorRoleRes.data?.verification_status === 'APPROVED' &&
    Boolean(actorPermRes.data);

  if (!isSuperAdmin) {
    return jsonResponse(
      { error: 'Only an active super administrator can permanently delete accounts.' },
      403,
      allowedOrigin
    );
  }

  let targetUserId = '';
  let reason = '';
  try {
    const body = (await request.json()) as Record<string, unknown>;
    targetUserId = typeof body.targetUserId === 'string' ? body.targetUserId.trim() : '';
    reason = typeof body.reason === 'string' ? body.reason.trim() : '';
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, allowedOrigin);
  }

  if (!UUID_PATTERN.test(targetUserId)) {
    return jsonResponse({ error: 'A valid targetUserId is required.' }, 400, allowedOrigin);
  }
  if (!reason) {
    return jsonResponse({ error: 'A reason is required before deleting an account.' }, 400, allowedOrigin);
  }
  if (targetUserId === actorId) {
    return jsonResponse(
      { error: 'You cannot permanently delete your own administrator account.' },
      400,
      allowedOrigin
    );
  }

  // Prevent removing the last active super administrator.
  const { data: superAdminRows, error: superAdminError } = await adminClient
    .from('admin_permissions')
    .select('user_id')
    .eq('permission', 'admin.manage');
  if (superAdminError) {
    return jsonResponse({ error: 'Unable to validate administrator constraints.' }, 500, allowedOrigin);
  }

  const targetIsSuperAdmin = (superAdminRows || []).some((row) => row.user_id === targetUserId);
  if (targetIsSuperAdmin && (superAdminRows || []).length <= 1) {
    return jsonResponse(
      { error: 'At least one active super administrator must remain.' },
      400,
      allowedOrigin
    );
  }

  const { error: deleteError } = await adminClient.auth.admin.deleteUser(targetUserId);
  if (deleteError) {
    return jsonResponse({ error: deleteError.message }, 500, allowedOrigin);
  }

  // Ensure orphaned non-auth legacy profiles (if any) are also removed.
  await adminClient.from('profiles').delete().eq('id', targetUserId);

  return jsonResponse({ deletedUserId: targetUserId, reason }, 200, allowedOrigin);
});
