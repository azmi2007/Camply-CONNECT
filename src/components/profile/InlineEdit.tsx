import React, { useState } from 'react';
import { Check, Pencil, X } from 'lucide-react';
import { Button } from '../ui/Button';

export interface InlineEditFieldConfig {
  key: string;
  label: string;
  value: string;
  placeholder?: string;
  type?: 'text' | 'url' | 'number' | 'textarea';
  rows?: number;
}

interface InlineEditProps {
  canEdit: boolean;
  label: string;
  fields: InlineEditFieldConfig[];
  onSave: (values: Record<string, string>) => Promise<{ success: boolean; error?: string }>;
  children: React.ReactNode;
  header?: React.ReactNode;
  headerClassName?: string;
  wrapperClassName?: string;
  editorClassName?: string;
  pencilClassName?: string;
}

/**
 * Renders read-only content with a small pencil that swaps it for an inline form.
 * Only the profile owner receives the pencil control.
 */
export const InlineEdit: React.FC<InlineEditProps> = ({
  canEdit,
  label,
  fields,
  onSave,
  children,
  header,
  headerClassName = 'mb-3 flex items-center justify-between gap-2',
  wrapperClassName = 'inline-flex items-center gap-1.5',
  editorClassName = 'flex w-full flex-col gap-2',
  pencilClassName = ''
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const startEditing = () => {
    setValues(Object.fromEntries(fields.map((field) => [field.key, field.value])));
    setError(null);
    setIsEditing(true);
  };

  const cancelEditing = () => {
    setIsEditing(false);
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setError(null);
    const result = await onSave(values);
    setIsSaving(false);
    if (!result.success) {
      setError(result.error || 'Unable to save this change.');
      return;
    }
    setIsEditing(false);
  };

  const pencilButton = (
    <button
      type="button"
      onClick={startEditing}
      aria-label={`Edit ${label}`}
      title={`Edit ${label}`}
      className={`inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-neutral-100 hover:text-[#7865F5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7865F5] dark:hover:bg-[#20232B] ${pencilClassName}`}
    >
      <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
    </button>
  );

  if (!canEdit) {
    if (!header) return <>{children}</>;
    return (
      <>
        <div className={headerClassName}>
          <div className="min-w-0">{header}</div>
        </div>
        <div className={wrapperClassName}>{children}</div>
      </>
    );
  }

  if (isEditing) {
    return (
      <>
        {header && (
          <div className={headerClassName}>
            <div className="min-w-0">{header}</div>
          </div>
        )}
        <form onSubmit={handleSubmit} className={editorClassName} aria-label={`Edit ${label}`}>
          {fields.map((field) => (
            <label key={field.key} className="flex flex-col gap-1 text-[11px] font-semibold text-neutral-600 dark:text-neutral-300">
              <span>{field.label}</span>
              {field.type === 'textarea' ? (
                <textarea
                  rows={field.rows ?? 4}
                  value={values[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  className="w-full resize-y rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-normal text-neutral-900 focus:outline-none focus:border-[#7865F5] dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                />
              ) : (
                <input
                  type={field.type ?? 'text'}
                  value={values[field.key] ?? ''}
                  placeholder={field.placeholder}
                  onChange={(event) =>
                    setValues((current) => ({ ...current, [field.key]: event.target.value }))
                  }
                  className="w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-normal text-neutral-900 focus:outline-none focus:border-[#7865F5] dark:border-[#2C2F38] dark:bg-[#20232B] dark:text-white"
                />
              )}
            </label>
          ))}
          {error && <p className="text-[11px] font-medium text-rose-600 dark:text-rose-300">{error}</p>}
          <div className="flex items-center gap-2">
            <Button
              type="submit"
              size="sm"
              isLoading={isSaving}
              icon={<Check className="h-3.5 w-3.5" />}
            >
              Save
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={cancelEditing}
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
      {header && (
        <div className={headerClassName}>
          <div className="min-w-0">{header}</div>
          {pencilButton}
        </div>
      )}
      <div className={wrapperClassName}>
        {children}
        {!header && pencilButton}
      </div>
    </>
  );
};
