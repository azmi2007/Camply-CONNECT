import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  ExternalLink,
  FolderKanban,
  ListTodo,
  Plus,
  RefreshCw,
  Search
} from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { isSupabaseConfigured } from '../../lib/supabase/client';
import {
  ClickUpApiError,
  ClickUpList,
  ClickUpTask,
  ClickUpWorkspaceData,
  createClickUpTask,
  fetchClickUpTasks,
  fetchClickUpWorkspace,
  updateClickUpTaskStatus
} from '../../lib/supabase/api/clickup';
import { formatDate } from '../../lib/utils';

const PRIORITY_OPTIONS: Array<{ value: '' | '1' | '2' | '3' | '4'; label: string }> = [
  { value: '', label: 'No priority' },
  { value: '1', label: 'Urgent' },
  { value: '2', label: 'High' },
  { value: '3', label: 'Normal' },
  { value: '4', label: 'Low' }
];

export const ClickUpWorkspacePage: React.FC = () => {
  const [workspace, setWorkspace] = useState<ClickUpWorkspaceData | null>(null);
  const [selectedListId, setSelectedListId] = useState<string>('');
  const [activeList, setActiveList] = useState<ClickUpList | null>(null);
  const [tasks, setTasks] = useState<ClickUpTask[]>([]);
  const [includeClosed, setIncludeClosed] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [isLoadingWorkspace, setIsLoadingWorkspace] = useState(true);
  const [isLoadingTasks, setIsLoadingTasks] = useState(false);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDescription, setNewDescription] = useState('');
  const [newStatus, setNewStatus] = useState('');
  const [newPriority, setNewPriority] = useState<'' | '1' | '2' | '3' | '4'>('');
  const [newDueDate, setNewDueDate] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const allLists = useMemo(() => {
    if (!workspace) return [];
    return [
      ...workspace.folders.flatMap((folder) => folder.lists),
      ...workspace.folderlessLists
    ];
  }, [workspace]);

  const loadWorkspace = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setNeedsSetup(true);
      setError('Configure Supabase and deploy the clickup-workspace Edge Function to connect ClickUp.');
      setIsLoadingWorkspace(false);
      return;
    }

    setIsLoadingWorkspace(true);
    setError(null);
    setNeedsSetup(false);
    try {
      const data = await fetchClickUpWorkspace();
      setWorkspace(data);

      const lists = [
        ...data.folders.flatMap((folder) => folder.lists),
        ...data.folderlessLists
      ];
      setSelectedListId((current) => {
        if (current && lists.some((item) => item.id === current)) return current;
        return lists[0]?.id || '';
      });
    } catch (loadError) {
      const message =
        loadError instanceof Error ? loadError.message : 'Unable to load ClickUp workspace.';
      setError(message);
      if (loadError instanceof ClickUpApiError && loadError.code === 'CLICKUP_NOT_CONFIGURED') {
        setNeedsSetup(true);
      }
      setWorkspace(null);
    } finally {
      setIsLoadingWorkspace(false);
    }
  }, []);

  const loadTasks = useCallback(async (listId: string, showClosed: boolean) => {
    if (!listId || !isSupabaseConfigured) {
      setTasks([]);
      setActiveList(null);
      return;
    }

    setIsLoadingTasks(true);
    setError(null);
    try {
      const result = await fetchClickUpTasks(listId, showClosed);
      setActiveList(result.list);
      setTasks(result.tasks);
    } catch (taskError) {
      setError(taskError instanceof Error ? taskError.message : 'Unable to load ClickUp tasks.');
      setTasks([]);
    } finally {
      setIsLoadingTasks(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (selectedListId) {
      void loadTasks(selectedListId, includeClosed);
    }
  }, [selectedListId, includeClosed, loadTasks]);

  const availableStatuses = useMemo(() => {
    if (activeList?.statuses?.length) return activeList.statuses;
    const matched = allLists.find((item) => item.id === selectedListId);
    if (matched?.statuses?.length) return matched.statuses;
    return workspace?.statuses || [];
  }, [activeList, allLists, selectedListId, workspace]);

  const visibleTasks = useMemo(() => {
    const term = search.trim().toLowerCase();
    return tasks.filter((task) => {
      const matchesStatus =
        statusFilter === 'ALL' ||
        task.status.name.toLowerCase() === statusFilter.toLowerCase();
      if (!matchesStatus) return false;
      if (!term) return true;
      return (
        task.name.toLowerCase().includes(term) ||
        task.description.toLowerCase().includes(term) ||
        task.assignees.some((assignee) => assignee.name.toLowerCase().includes(term))
      );
    });
  }, [search, statusFilter, tasks]);

  const handleStatusChange = async (taskId: string, nextStatus: string) => {
    setUpdatingTaskId(taskId);
    setError(null);
    setNotice(null);
    try {
      const updated = await updateClickUpTaskStatus(taskId, nextStatus);
      setTasks((current) => current.map((item) => (item.id === taskId ? updated : item)));
      setNotice(`Updated task status to "${updated.status.name}".`);
    } catch (updateError) {
      setError(
        updateError instanceof Error ? updateError.message : 'Unable to update task status.'
      );
    } finally {
      setUpdatingTaskId(null);
    }
  };

  const handleOpenCreateModal = () => {
    setCreateError(null);
    setNewName('');
    setNewDescription('');
    setNewStatus(availableStatuses[0]?.name || '');
    setNewPriority('');
    setNewDueDate('');
    setIsCreateModalOpen(true);
  };

  const handleCreateTask = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedListId) return;

    const trimmedName = newName.trim();
    if (!trimmedName) {
      setCreateError('Task name is required.');
      return;
    }

    setIsCreating(true);
    setCreateError(null);
    setNotice(null);
    try {
      const created = await createClickUpTask({
        listId: selectedListId,
        name: trimmedName,
        description: newDescription.trim() || undefined,
        status: newStatus || undefined,
        priority: newPriority ? (Number(newPriority) as 1 | 2 | 3 | 4) : null,
        dueDate: newDueDate || undefined
      });
      setTasks((current) => [created, ...current]);
      setIsCreateModalOpen(false);
      setNotice(`Created task "${created.name}" in ClickUp.`);
    } catch (submitError) {
      setCreateError(
        submitError instanceof Error ? submitError.message : 'Unable to create task in ClickUp.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <main className="py-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
      <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#6252C0] dark:text-[#A69CFF]">
            ClickUp Integration
          </p>
          <h1 className="mt-1 text-2xl font-extrabold text-neutral-900 dark:text-white">
            {workspace?.spaceName || 'Website CAMPLY-CONNECT'}
          </h1>
          <p className="mt-2 text-sm text-neutral-500 dark:text-neutral-400">
            {workspace
              ? `Connected to ${workspace.teamName} via Supabase Edge Function proxy.`
              : 'Browse ClickUp folders and lists, create tasks, and update task statuses from CAMPLY Admin.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            onClick={() => void loadWorkspace()}
            isLoading={isLoadingWorkspace}
            icon={<RefreshCw aria-hidden="true" className="h-4 w-4" />}
          >
            Refresh Space
          </Button>
          <Button
            type="button"
            variant="primary"
            disabled={!selectedListId || isLoadingWorkspace}
            onClick={handleOpenCreateModal}
            icon={<Plus aria-hidden="true" className="h-4 w-4" />}
          >
            New Task
          </Button>
        </div>
      </header>

      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <p
          role="status"
          className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/30 dark:text-emerald-300"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span>{notice}</span>
        </p>
      )}

      {needsSetup && (
        <section className="mb-6 rounded-2xl border border-neutral-200 bg-white p-6 dark:border-[#2C2F38] dark:bg-[#181A20]">
          <h2 className="text-base font-bold text-neutral-900 dark:text-white">
            ClickUp Edge Function Setup
          </h2>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Store your ClickUp Personal API Token only in Supabase Edge Function secrets (never in
            browser <code className="font-mono text-xs">VITE_*</code> variables), then deploy the
            function:
          </p>
          <pre className="mt-4 overflow-x-auto rounded-xl bg-neutral-950 p-4 text-xs text-neutral-100">
            <code>{`npx supabase secrets set CLICKUP_API_TOKEN=pk_your_clickup_token
npx supabase secrets set CLICKUP_SPACE_NAME="Website CAMPLY-CONNECT"
npx supabase functions deploy clickup-workspace`}</code>
          </pre>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-[290px_1fr]">
        <aside className="rounded-2xl border border-neutral-200 bg-white p-4 dark:border-[#2C2F38] dark:bg-[#181A20] self-start">
          <div className="mb-3 flex items-center justify-between border-b border-neutral-100 pb-3 dark:border-[#2C2F38]">
            <h2 className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white">
              <FolderKanban aria-hidden="true" className="h-4 w-4 text-[#7865F5]" />
              Folders &amp; Lists
            </h2>
            <span className="text-xs text-neutral-500 dark:text-neutral-400">
              {allLists.length} lists
            </span>
          </div>

          {isLoadingWorkspace ? (
            <p role="status" className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
              Loading ClickUp space...
            </p>
          ) : allLists.length === 0 ? (
            <p className="py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
              No lists available in this Space yet.
            </p>
          ) : (
            <div className="space-y-4">
              {workspace?.folders.map((folder) => (
                <div key={folder.id}>
                  <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    {folder.name}
                  </p>
                  <ul className="space-y-1">
                    {folder.lists.map((list) => {
                      const isSelected = selectedListId === list.id;
                      return (
                        <li key={list.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedListId(list.id);
                              setStatusFilter('ALL');
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${isSelected
                              ? 'bg-[#111111] text-white dark:bg-[#8B7CFF] dark:text-[#101114]'
                              : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-[#20232B]'
                              }`}
                          >
                            <span className="truncate">{list.name}</span>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] ${isSelected
                                ? 'bg-white/20 text-current'
                                : 'bg-neutral-100 text-neutral-500 dark:bg-[#20232B] dark:text-neutral-400'
                                }`}
                            >
                              {list.taskCount}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}

              {workspace && workspace.folderlessLists.length > 0 && (
                <div>
                  <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Space Lists
                  </p>
                  <ul className="space-y-1">
                    {workspace.folderlessLists.map((list) => {
                      const isSelected = selectedListId === list.id;
                      return (
                        <li key={list.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedListId(list.id);
                              setStatusFilter('ALL');
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-3 py-2 text-left text-xs font-semibold transition-colors ${isSelected
                              ? 'bg-[#111111] text-white dark:bg-[#8B7CFF] dark:text-[#101114]'
                              : 'text-neutral-700 hover:bg-neutral-100 dark:text-neutral-300 dark:hover:bg-[#20232B]'
                              }`}
                          >
                            <span className="truncate">{list.name}</span>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] ${isSelected
                                ? 'bg-white/20 text-current'
                                : 'bg-neutral-100 text-neutral-500 dark:bg-[#20232B] dark:text-neutral-400'
                                }`}
                            >
                              {list.taskCount}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          )}
        </aside>

        <section className="rounded-2xl border border-neutral-200 bg-white dark:border-[#2C2F38] dark:bg-[#181A20] overflow-hidden">
          <div className="border-b border-neutral-100 p-5 dark:border-[#2C2F38]">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <ListTodo aria-hidden="true" className="h-5 w-5 text-[#7865F5]" />
                <h2 className="text-base font-bold text-neutral-900 dark:text-white">
                  {activeList?.name || 'Select a List'}
                </h2>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-600 dark:text-neutral-300">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(event) => setIncludeClosed(event.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 text-[#7865F5] focus:ring-[#7865F5]"
                />
                Include closed tasks
              </label>
            </div>

            <div className="mt-4 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
                />
                <input
                  type="search"
                  aria-label="Search ClickUp tasks"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search task title, description, or assignee..."
                  className="w-full rounded-xl border border-neutral-200 py-2 pl-9 pr-3 text-sm text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                />
              </div>

              <select
                aria-label="Filter by task status"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                className="rounded-xl border border-neutral-200 px-3 py-2 text-xs font-semibold text-neutral-700 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
              >
                <option value="ALL">All statuses</option>
                {availableStatuses.map((status) => (
                  <option key={status.name} value={status.name}>
                    {status.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isLoadingTasks ? (
            <p role="status" className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
              Loading tasks from ClickUp...
            </p>
          ) : !selectedListId ? (
            <p className="p-8 text-center text-sm text-neutral-500 dark:text-neutral-400">
              Choose a list on the left to inspect or create ClickUp tasks.
            </p>
          ) : visibleTasks.length === 0 ? (
            <div className="p-10 text-center">
              <h3 className="font-semibold text-neutral-900 dark:text-white">
                {tasks.length === 0 ? 'No tasks in this list yet' : 'No tasks match your filter'}
              </h3>
              <p className="mt-1 text-sm text-neutral-500 dark:text-neutral-400">
                {tasks.length === 0
                  ? 'Create a new task to sync it directly into ClickUp.'
                  : 'Try clearing the search query or changing the status filter.'}
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-neutral-100 dark:divide-[#2C2F38]">
              {visibleTasks.map((task) => (
                <li
                  key={task.id}
                  className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        aria-hidden="true"
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: task.status.color }}
                      />
                      <h3 className="font-semibold text-neutral-900 dark:text-white">
                        {task.name}
                      </h3>
                      {task.priority && (
                        <span
                          className="rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize"
                          style={{
                            backgroundColor: `${task.priority.color}1F`,
                            color: task.priority.color
                          }}
                        >
                          {task.priority.label}
                        </span>
                      )}
                    </div>

                    {task.description && (
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                        {task.description}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap items-center gap-4 text-xs text-neutral-500 dark:text-neutral-400">
                      {task.dueDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar aria-hidden="true" className="h-3.5 w-3.5" />
                          Due {formatDate(task.dueDate)}
                        </span>
                      )}
                      {task.assignees.length > 0 && (
                        <span>
                          Assigned: {task.assignees.map((assignee) => assignee.name).join(', ')}
                        </span>
                      )}
                      <a
                        href={task.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[#6252C0] hover:underline dark:text-[#A69CFF]"
                      >
                        Open in ClickUp
                        <ExternalLink aria-hidden="true" className="h-3 w-3" />
                      </a>
                    </div>
                  </div>

                  <div className="shrink-0 sm:w-44">
                    <label className="sr-only" htmlFor={`task-status-${task.id}`}>
                      Status for {task.name}
                    </label>
                    <select
                      id={`task-status-${task.id}`}
                      value={task.status.name}
                      disabled={updatingTaskId === task.id}
                      onChange={(event) => void handleStatusChange(task.id, event.target.value)}
                      className="w-full rounded-lg border border-neutral-200 px-2.5 py-2 text-xs font-semibold text-neutral-800 disabled:opacity-60 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                    >
                      {!availableStatuses.some(
                        (s) => s.name.toLowerCase() === task.status.name.toLowerCase()
                      ) && <option value={task.status.name}>{task.status.name}</option>}
                      {availableStatuses.map((status) => (
                        <option key={status.name} value={status.name}>
                          {status.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Create ClickUp Task"
        description={
          activeList
            ? `Task will be created in list "${activeList.name}" (${workspace?.spaceName || 'Website CAMPLY-CONNECT'}).`
            : 'Create a new task in ClickUp.'
        }
        maxWidth="lg"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          {createError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {createError}
            </p>
          )}

          <div>
            <label
              htmlFor="clickup-task-name"
              className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              Task Name *
            </label>
            <input
              id="clickup-task-name"
              type="text"
              required
              maxLength={200}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="e.g. Review alumni verification queue"
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
            />
          </div>

          <div>
            <label
              htmlFor="clickup-task-description"
              className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
            >
              Description
            </label>
            <textarea
              id="clickup-task-description"
              rows={3}
              value={newDescription}
              onChange={(event) => setNewDescription(event.target.value)}
              placeholder="Optional task context or acceptance criteria..."
              className="w-full rounded-xl border border-neutral-200 px-3.5 py-2.5 text-sm text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="clickup-task-status"
                className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                Status
              </label>
              <select
                id="clickup-task-status"
                value={newStatus}
                onChange={(event) => setNewStatus(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-xs font-semibold text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
              >
                {availableStatuses.map((status) => (
                  <option key={status.name} value={status.name}>
                    {status.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="clickup-task-priority"
                className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                Priority
              </label>
              <select
                id="clickup-task-priority"
                value={newPriority}
                onChange={(event) =>
                  setNewPriority(event.target.value as '' | '1' | '2' | '3' | '4')
                }
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-xs font-semibold text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
              >
                {PRIORITY_OPTIONS.map((option) => (
                  <option key={option.label} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="clickup-task-due"
                className="mb-1.5 block text-xs font-semibold text-neutral-700 dark:text-neutral-300"
              >
                Due Date
              </label>
              <input
                id="clickup-task-due"
                type="date"
                value={newDueDate}
                onChange={(event) => setNewDueDate(event.target.value)}
                className="w-full rounded-xl border border-neutral-200 px-3 py-2.5 text-xs text-neutral-900 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsCreateModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isCreating}>
              Create Task
            </Button>
          </div>
        </form>
      </Modal>
    </main>
  );
};

