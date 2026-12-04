import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const CLICKUP_API_BASE = 'https://api.clickup.com/api/v2';
const DEFAULT_SPACE_NAME = 'Website CAMPLY-CONNECT';
const SAFE_ID_PATTERN = /^[a-zA-Z0-9_-]{1,64}$/;

interface ClickUpStatusRaw {
  status?: string;
  color?: string;
  type?: string;
  orderindex?: number;
}

interface ClickUpListRaw {
  id: string;
  name: string;
  task_count?: number | string | null;
  statuses?: ClickUpStatusRaw[];
  space?: { id?: string; name?: string };
  folder?: { id?: string; name?: string };
}

interface ClickUpFolderRaw {
  id: string;
  name: string;
  task_count?: number | string | null;
  lists?: ClickUpListRaw[];
}

interface ClickUpSpaceRaw {
  id: string;
  name: string;
  statuses?: ClickUpStatusRaw[];
}

interface ClickUpTaskRaw {
  id: string;
  name: string;
  description?: string | null;
  text_content?: string | null;
  status?: { status?: string; color?: string; type?: string };
  priority?: { id?: string; priority?: string; color?: string } | null;
  due_date?: string | null;
  date_created?: string | null;
  date_updated?: string | null;
  url?: string;
  assignees?: Array<{
    id?: number | string;
    username?: string;
    email?: string;
    initials?: string;
    profilePicture?: string | null;
  }>;
  list?: { id?: string; name?: string };
  folder?: { id?: string; name?: string };
  space?: { id?: string };
}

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

const normalizeStatuses = (statuses?: ClickUpStatusRaw[]) =>
  (statuses || [])
    .filter((item): item is ClickUpStatusRaw & { status: string } => typeof item?.status === 'string')
    .sort((a, b) => (a.orderindex ?? 0) - (b.orderindex ?? 0))
    .map((item) => ({
      name: item.status,
      color: item.color || '#6B7280',
      type: item.type || 'custom'
    }));

const normalizeList = (list: ClickUpListRaw, fallbackStatuses: ReturnType<typeof normalizeStatuses>) => {
  const ownStatuses = normalizeStatuses(list.statuses);
  const parsedCount =
    typeof list.task_count === 'number'
      ? list.task_count
      : typeof list.task_count === 'string' && list.task_count.trim() !== ''
        ? Number(list.task_count)
        : 0;
  return {
    id: list.id,
    name: list.name,
    taskCount: Number.isFinite(parsedCount) ? parsedCount : 0,
    folderId: list.folder?.id || null,
    folderName: list.folder?.name || null,
    statuses: ownStatuses.length > 0 ? ownStatuses : fallbackStatuses
  };
};

const normalizeTask = (task: ClickUpTaskRaw) => ({
  id: task.id,
  name: task.name,
  description: task.text_content || task.description || '',
  status: {
    name: task.status?.status || 'to do',
    color: task.status?.color || '#6B7280',
    type: task.status?.type || 'open'
  },
  priority: task.priority?.priority
    ? {
      id: Number(task.priority.id) || 3,
      label: task.priority.priority,
      color: task.priority.color || '#6B7280'
    }
    : null,
  dueDate: task.due_date ? new Date(Number(task.due_date)).toISOString() : null,
  dateUpdated: task.date_updated ? new Date(Number(task.date_updated)).toISOString() : null,
  url: task.url || `https://app.clickup.com/t/${task.id}`,
  listId: task.list?.id || '',
  listName: task.list?.name || '',
  assignees: (task.assignees || []).map((assignee) => ({
    id: String(assignee.id ?? ''),
    name: assignee.username || assignee.email || 'Member',
    initials: assignee.initials || (assignee.username || 'M').slice(0, 2).toUpperCase(),
    avatarUrl: assignee.profilePicture || null
  }))
});

async function clickUpRequest<T>(token: string, path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${CLICKUP_API_BASE}${path}`, {
    ...init,
    headers: {
      Authorization: token,
      'Content-Type': 'application/json',
      ...(init.headers || {})
    }
  });

  const text = await response.text();
  let parsed: unknown = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {
    parsed = null;
  }

  if (!response.ok) {
    const apiMessage =
      parsed && typeof parsed === 'object' && 'err' in parsed && typeof (parsed as { err?: unknown }).err === 'string'
        ? (parsed as { err: string }).err
        : `ClickUp API error (${response.status})`;
    throw new Error(apiMessage);
  }

  return parsed as T;
}

async function resolveTargetSpace(token: string): Promise<{
  teamId: string | null;
  teamName: string;
  space: ClickUpSpaceRaw;
}> {
  const configuredSpaceId = (Deno.env.get('CLICKUP_SPACE_ID') || '').trim();
  const configuredTeamId = (Deno.env.get('CLICKUP_TEAM_ID') || '').trim();
  const configuredSpaceName = (Deno.env.get('CLICKUP_SPACE_NAME') || DEFAULT_SPACE_NAME).trim();

  if (configuredSpaceId) {
    if (!SAFE_ID_PATTERN.test(configuredSpaceId)) {
      throw new Error('Configured CLICKUP_SPACE_ID is invalid.');
    }
    const space = await clickUpRequest<ClickUpSpaceRaw>(token, `/space/${configuredSpaceId}`);
    return { teamId: configuredTeamId || null, teamName: 'ClickUp Workspace', space };
  }

  const teamsResponse = await clickUpRequest<{
    teams?: Array<{ id: string; name: string }>;
  }>(token, '/team');
  const teams = (teamsResponse.teams || []).filter(
    (team) => !configuredTeamId || team.id === configuredTeamId
  );

  const normalizedTarget = configuredSpaceName.toLowerCase();
  for (const team of teams) {
    const spacesResponse = await clickUpRequest<{ spaces?: ClickUpSpaceRaw[] }>(
      token,
      `/team/${team.id}/space?archived=false`
    );
    const matched = (spacesResponse.spaces || []).find(
      (space) => space.name.trim().toLowerCase() === normalizedTarget
    );
    if (matched) {
      return { teamId: team.id, teamName: team.name, space: matched };
    }
  }

  throw new Error(
    `ClickUp Space "${configuredSpaceName}" was not found for the configured API token.`
  );
}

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
  const clickUpToken = (Deno.env.get('CLICKUP_API_TOKEN') || '').trim();

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase function environment is not configured.' }, 503, allowedOrigin);
  }
  if (!clickUpToken) {
    return jsonResponse(
      {
        error: 'ClickUp API token is not configured in Supabase Edge Function secrets (CLICKUP_API_TOKEN).',
        code: 'CLICKUP_NOT_CONFIGURED'
      },
      503,
      allowedOrigin
    );
  }

  const authHeader = request.headers.get('authorization') || '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) {
    return jsonResponse({ error: 'Authentication required.' }, 401, allowedOrigin);
  }

  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(jwt);
  if (userError || !userData.user) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401, allowedOrigin);
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  });
  const userId = userData.user.id;
  const [profileRes, roleRes, permsRes] = await Promise.all([
    adminClient.from('profiles').select('account_status').eq('id', userId).maybeSingle(),
    adminClient
      .from('user_roles')
      .select('verification_status')
      .eq('user_id', userId)
      .eq('role', 'ADMIN')
      .maybeSingle(),
    adminClient.from('admin_permissions').select('permission').eq('user_id', userId)
  ]);

  const permissions = (permsRes.data || []).map((row) => row.permission);
  const isAuthorizedAdmin =
    profileRes.data?.account_status === 'ACTIVE' &&
    roleRes.data?.verification_status === 'APPROVED' &&
    (permissions.includes('admin.dashboard') ||
      permissions.includes('admin.manage') ||
      permissions.includes('settings.manage'));

  if (!isAuthorizedAdmin) {
    return jsonResponse(
      { error: 'Only verified CAMPLY administrators can access the ClickUp workspace.' },
      403,
      allowedOrigin
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, allowedOrigin);
  }

  const action = typeof body.action === 'string' ? body.action : '';

  try {
    const target = await resolveTargetSpace(clickUpToken);
    const spaceStatuses = normalizeStatuses(target.space.statuses);

    if (action === 'get_workspace') {
      const [foldersRes, folderlessRes] = await Promise.all([
        clickUpRequest<{ folders?: ClickUpFolderRaw[] }>(
          clickUpToken,
          `/space/${target.space.id}/folder?archived=false`
        ),
        clickUpRequest<{ lists?: ClickUpListRaw[] }>(
          clickUpToken,
          `/space/${target.space.id}/list?archived=false`
        )
      ]);

      const folders = (foldersRes.folders || []).map((folder) => ({
        id: folder.id,
        name: folder.name,
        lists: (folder.lists || []).map((list) => normalizeList(list, spaceStatuses))
      }));

      const folderlessLists = (folderlessRes.lists || []).map((list) =>
        normalizeList(list, spaceStatuses)
      );

      return jsonResponse(
        {
          workspace: {
            teamId: target.teamId,
            teamName: target.teamName,
            spaceId: target.space.id,
            spaceName: target.space.name,
            statuses: spaceStatuses,
            folders,
            folderlessLists
          }
        },
        200,
        allowedOrigin
      );
    }

    if (action === 'list_tasks') {
      const listId = typeof body.listId === 'string' ? body.listId.trim() : '';
      const includeClosed = Boolean(body.includeClosed);
      if (!SAFE_ID_PATTERN.test(listId)) {
        return jsonResponse({ error: 'A valid ClickUp listId is required.' }, 400, allowedOrigin);
      }

      const listMeta = await clickUpRequest<ClickUpListRaw>(clickUpToken, `/list/${listId}`);
      if (listMeta.space?.id !== target.space.id) {
        return jsonResponse(
          { error: 'Requested list does not belong to the configured ClickUp Space.' },
          403,
          allowedOrigin
        );
      }

      const tasksRes = await clickUpRequest<{ tasks?: ClickUpTaskRaw[] }>(
        clickUpToken,
        `/list/${listId}/task?archived=false&include_closed=${includeClosed ? 'true' : 'false'}&subtasks=true`
      );

      return jsonResponse(
        {
          list: normalizeList(listMeta, spaceStatuses),
          tasks: (tasksRes.tasks || []).map(normalizeTask)
        },
        200,
        allowedOrigin
      );
    }

    if (action === 'create_task') {
      const listId = typeof body.listId === 'string' ? body.listId.trim() : '';
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      const status = typeof body.status === 'string' ? body.status.trim() : '';
      const priorityRaw = body.priority;
      const dueDateRaw = typeof body.dueDate === 'string' ? body.dueDate.trim() : '';

      if (!SAFE_ID_PATTERN.test(listId)) {
        return jsonResponse({ error: 'A valid ClickUp listId is required.' }, 400, allowedOrigin);
      }
      if (!name || name.length > 200) {
        return jsonResponse(
          { error: 'Task name is required and must be 200 characters or fewer.' },
          400,
          allowedOrigin
        );
      }

      const listMeta = await clickUpRequest<ClickUpListRaw>(clickUpToken, `/list/${listId}`);
      if (listMeta.space?.id !== target.space.id) {
        return jsonResponse(
          { error: 'Target list does not belong to the configured ClickUp Space.' },
          403,
          allowedOrigin
        );
      }

      const payload: Record<string, unknown> = {
        name,
        ...(description ? { description } : {}),
        ...(status ? { status } : {})
      };

      if (typeof priorityRaw === 'number' && [1, 2, 3, 4].includes(priorityRaw)) {
        payload.priority = priorityRaw;
      }
      if (dueDateRaw) {
        const parsedMs = Date.parse(dueDateRaw);
        if (!Number.isNaN(parsedMs)) {
          payload.due_date = parsedMs;
          payload.due_date_time = false;
        }
      }

      const created = await clickUpRequest<ClickUpTaskRaw>(clickUpToken, `/list/${listId}/task`, {
        method: 'POST',
        body: JSON.stringify(payload)
      });

      return jsonResponse({ task: normalizeTask(created) }, 201, allowedOrigin);
    }

    if (action === 'update_task_status') {
      const taskId = typeof body.taskId === 'string' ? body.taskId.trim() : '';
      const status = typeof body.status === 'string' ? body.status.trim() : '';

      if (!SAFE_ID_PATTERN.test(taskId)) {
        return jsonResponse({ error: 'A valid ClickUp taskId is required.' }, 400, allowedOrigin);
      }
      if (!status || status.length > 64) {
        return jsonResponse({ error: 'A valid target status is required.' }, 400, allowedOrigin);
      }

      const existing = await clickUpRequest<ClickUpTaskRaw>(clickUpToken, `/task/${taskId}`);
      if (existing.space?.id !== target.space.id) {
        return jsonResponse(
          { error: 'Requested task does not belong to the configured ClickUp Space.' },
          403,
          allowedOrigin
        );
      }

      const updated = await clickUpRequest<ClickUpTaskRaw>(clickUpToken, `/task/${taskId}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });

      return jsonResponse({ task: normalizeTask(updated) }, 200, allowedOrigin);
    }

    return jsonResponse({ error: 'Unsupported ClickUp action.' }, 400, allowedOrigin);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unable to reach ClickUp API.';
    return jsonResponse({ error: message }, 502, allowedOrigin);
  }
});

