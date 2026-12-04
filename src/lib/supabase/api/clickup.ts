import { db } from './client';

export interface ClickUpStatus {
  name: string;
  color: string;
  type: string;
}

export interface ClickUpList {
  id: string;
  name: string;
  taskCount: number;
  folderId: string | null;
  folderName: string | null;
  statuses: ClickUpStatus[];
}

export interface ClickUpFolder {
  id: string;
  name: string;
  lists: ClickUpList[];
}

export interface ClickUpAssignee {
  id: string;
  name: string;
  initials: string;
  avatarUrl: string | null;
}

export interface ClickUpTask {
  id: string;
  name: string;
  description: string;
  status: ClickUpStatus;
  priority: {
    id: number;
    label: string;
    color: string;
  } | null;
  dueDate: string | null;
  dateUpdated: string | null;
  url: string;
  listId: string;
  listName: string;
  assignees: ClickUpAssignee[];
}

export interface ClickUpWorkspaceData {
  teamId: string | null;
  teamName: string;
  spaceId: string;
  spaceName: string;
  statuses: ClickUpStatus[];
  folders: ClickUpFolder[];
  folderlessLists: ClickUpList[];
}

export interface CreateClickUpTaskInput {
  listId: string;
  name: string;
  description?: string;
  status?: string;
  priority?: 1 | 2 | 3 | 4 | null;
  dueDate?: string;
}

export class ClickUpApiError extends Error {
  code?: string;

  constructor(message: string, code?: string) {
    super(message);
    this.name = 'ClickUpApiError';
    this.code = code;
  }
}

async function invokeClickUp<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await db().functions.invoke<T & { error?: string; code?: string }>(
    'clickup-workspace',
    { body }
  );

  if (error) {
    let message = error.message || 'Unable to connect to the ClickUp Edge Function.';
    let code: string | undefined;

    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const parsed = (await context.json()) as { error?: string; code?: string };
        if (parsed?.error) message = parsed.error;
        if (parsed?.code) code = parsed.code;
      } catch {
        // Keep fallback error message if response body is not JSON.
      }
    }

    throw new ClickUpApiError(message, code);
  }

  if (!data) {
    throw new ClickUpApiError('ClickUp Edge Function returned an empty response.');
  }

  if (typeof data.error === 'string' && data.error) {
    throw new ClickUpApiError(data.error, data.code);
  }

  return data;
}

export const fetchClickUpWorkspace = async (): Promise<ClickUpWorkspaceData> => {
  const response = await invokeClickUp<{ workspace: ClickUpWorkspaceData }>({
    action: 'get_workspace'
  });
  return response.workspace;
};

export const fetchClickUpTasks = async (
  listId: string,
  includeClosed = false
): Promise<{ list: ClickUpList; tasks: ClickUpTask[] }> => {
  return invokeClickUp<{ list: ClickUpList; tasks: ClickUpTask[] }>({
    action: 'list_tasks',
    listId,
    includeClosed
  });
};

export const createClickUpTask = async (input: CreateClickUpTaskInput): Promise<ClickUpTask> => {
  const response = await invokeClickUp<{ task: ClickUpTask }>({
    action: 'create_task',
    listId: input.listId,
    name: input.name,
    description: input.description,
    status: input.status,
    priority: input.priority ?? undefined,
    dueDate: input.dueDate || undefined
  });
  return response.task;
};

export const updateClickUpTaskStatus = async (
  taskId: string,
  status: string
): Promise<ClickUpTask> => {
  const response = await invokeClickUp<{ task: ClickUpTask }>({
    action: 'update_task_status',
    taskId,
    status
  });
  return response.task;
};

