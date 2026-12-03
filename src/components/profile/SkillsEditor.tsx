import React, { useState } from 'react';
import { Check, Pencil, Plus, X } from 'lucide-react';
import { Button } from '../ui/Button';

interface SkillsEditorProps {
  canEdit: boolean;
  skills: string[];
  onSave: (skills: string[]) => Promise<{ success: boolean; error?: string }>;
  header?: React.ReactNode;
  headerClassName?: string;
}

const MAX_SKILLS = 20;

export const SkillsEditor: React.FC<SkillsEditorProps> = ({
  canEdit,
  skills,
  onSave,
  header,
  headerClassName = 'mb-3 flex items-center justify-between gap-2'
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState<string[]>(skills);
  const [input, setInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const startEditing = () => {
    setDraft(skills);
    setInput('');
    setError(null);
    setIsEditing(true);
  };

  const addSkill = () => {
    const value = input.trim();
    if (!value) return;
    if (draft.some((skill) => skill.toLowerCase() === value.toLowerCase())) {
      setInput('');
      return;
    }
    if (draft.length >= MAX_SKILLS) {
      setError(`You can add up to ${MAX_SKILLS} skills.`);
      return;
    }
    setDraft((current) => [...current, value]);
    setInput('');
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    const result = await onSave(draft);
    setIsSaving(false);
    if (!result.success) {
      setError(result.error || 'Unable to save skills.');
      return;
    }
    setIsEditing(false);
  };

  const pencilButton = canEdit ? (
    <button
      type="button"
      onClick={startEditing}
      aria-label={skills.length ? 'Edit skills' : 'Add skills'}
      title={skills.length ? 'Edit skills' : 'Add skills'}
      className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#7865F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7865F5] dark:hover:bg-[#20232B]"
    >
      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
    </button>
  ) : null;

  const headerRow = header ? (
    <div className={headerClassName}>
      <div className="min-w-0">{header}</div>
      {!isEditing && pencilButton}
    </div>
  ) : null;

  if (isEditing) {
    return (
      <>
        {headerRow}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-1.5">
            {draft.length === 0 && (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                No skills yet. Add one below.
              </p>
            )}
            {draft.map((skill) => (
              <span
                key={skill}
                className="inline-flex items-center gap-1 rounded-full border border-[#EAEAEA] bg-[#F8F8F8] px-2.5 py-1 text-xs font-medium text-neutral-700 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-neutral-200"
              >
                {skill}
                <button
                  type="button"
                  onClick={() => setDraft((current) => current.filter((item) => item !== skill))}
                  aria-label={`Remove ${skill}`}
                  className="text-neutral-400 hover:text-rose-500"
                >
                  <X aria-hidden="true" className="h-3 w-3" />
                </button>
              </span>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  addSkill();
                }
              }}
              maxLength={40}
              placeholder="Add a skill and press Enter"
              className="min-w-0 flex-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:outline-none focus:border-[#7865F5] dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={addSkill}
              icon={<Plus className="h-3.5 w-3.5" />}
            >
              Add
            </Button>
          </div>
          {error && <p className="text-[11px] font-medium text-rose-600 dark:text-rose-300">{error}</p>}
          <div className="flex items-center gap-2">
            <Button type="submit" size="sm" isLoading={isSaving} icon={<Check className="h-3.5 w-3.5" />}>
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => {
                setIsEditing(false);
                setError(null);
              }}
              icon={<X className="h-3.5 w-3.5" />}
            >
              Cancel
            </Button>
          </div>
        </form>
      </>
    );
  }

  return (
    <>
      {headerRow}
      <div className="flex flex-wrap items-center gap-1.5">
        {skills.map((skill) => (
          <span
            key={skill}
            className="rounded-full border border-[#EAEAEA] bg-[#F8F8F8] px-3 py-1 text-xs font-medium text-neutral-700 dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-neutral-200"
          >
            {skill}
          </span>
        ))}
        {skills.length === 0 && !canEdit && (
          <p className="text-[11px] text-neutral-500 dark:text-neutral-400">No skills listed yet.</p>
        )}
        {!header && canEdit && (
          <button
            type="button"
            onClick={startEditing}
            aria-label={skills.length ? 'Edit skills' : 'Add skills'}
            title={skills.length ? 'Edit skills' : 'Add skills'}
            className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-semibold text-[#7865F5] hover:bg-purple-50 dark:hover:bg-[#20232B]"
          >
            <Pencil aria-hidden="true" className="h-3 w-3" />
            {skills.length ? 'Edit' : 'Add skills'}
          </button>
        )}
      </div>
    </>
  );
};
