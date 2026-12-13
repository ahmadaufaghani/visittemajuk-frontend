import { useCallback, useState } from 'react';
import type { FieldErrors } from '../utils/contentFieldLimits';

/**
 * Field messages shown under form inputs. `fieldProps(field)` gives an input its id, name,
 * error border and `aria-describedby`; `fieldMessage(field)` renders the message linked to it.
 */
export function useFieldErrors() {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  // Stable, so an effect can clear a message when a value changes.
  const clearFieldError = useCallback(
    (field: string) =>
      setFieldErrors((prev) => {
        if (!(field in prev)) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      }),
    []
  );

  const fieldProps = (field: string) => ({
    id: field,
    name: field,
    'aria-invalid': fieldErrors[field] ? true : undefined,
    'aria-describedby': fieldErrors[field] ? `${field}-error` : undefined,
    className: `w-full px-4 py-2 border rounded-md focus:ring-2 focus:ring-primary focus:border-transparent ${fieldErrors[field] ? 'border-red-600' : 'border-gray-300'}`,
  });

  const fieldMessage = (field: string) =>
    fieldErrors[field] ? (
      <p id={`${field}-error`} className="text-sm text-red-600 mt-1">
        {fieldErrors[field]}
      </p>
    ) : null;

  return { setFieldErrors, clearFieldError, fieldProps, fieldMessage };
}

/** Focuses the first field, in the given page order, that has a message. Returns whether one did. */
export function focusFirstInvalid(fieldsInPageOrder: readonly (string | false | null | undefined)[]): boolean {
  const first = fieldsInPageOrder.find(Boolean);
  if (!first) return false;
  document.getElementById(first)?.focus();
  return true;
}
