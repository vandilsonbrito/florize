'use client';

import { CircleAlert } from 'lucide-react';
import {
  useId,
  useState,
  type ComponentPropsWithoutRef,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { joinClasses } from '../../lib/join-classes';
import { runAfterPress } from './after-press';
import styles from './field.module.css';
import { getVisibleError } from './visible-error';

interface FieldBaseProps {
  label: string;
  /** Every other field is required. */
  optional?: boolean;
  help?: string;
  /** What is wrong and how to fix it. The field chooses the moment to show it. */
  error?: string;
  /** 48 px or 52 px of height. */
  size?: 'default' | 'large';
}

type ControlProps =
  | ({ as?: 'input' } & Omit<ComponentPropsWithoutRef<'input'>, 'size' | 'id'>)
  | ({ as: 'select' } & Omit<ComponentPropsWithoutRef<'select'>, 'size' | 'id'>)
  | ({ as: 'textarea' } & Omit<ComponentPropsWithoutRef<'textarea'>, 'id'>);

export type FieldProps = FieldBaseProps & ControlProps;

export function Field({
  label,
  optional = false,
  help,
  error,
  size = 'default',
  ...controlProps
}: FieldProps) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const [isEditing, setIsEditing] = useState(false);
  const [errorWhenEditingStarted, setErrorWhenEditingStarted] = useState<string>();
  const visibleError = getVisibleError({ isEditing, errorWhenEditingStarted, error });

  function startEditing(event: FormEvent) {
    // The browser can fill a field without going into it, and then nobody leaves it either.
    if (event.target !== document.activeElement) return;
    setIsEditing(true);
    setErrorWhenEditingStarted(visibleError);
  }

  /** Enter sends the form without leaving the field, and the error of the form must appear. */
  function stopEditingOnEnter(event: KeyboardEvent) {
    if (event.key === 'Enter' && controlProps.as !== 'textarea') setIsEditing(false);
  }

  const describedBy = [help && helpId, visibleError && errorId].filter(Boolean).join(' ');

  return (
    <div
      className={joinClasses(styles.field, size === 'large' && styles.large)}
      onChange={startEditing}
      onBlur={() => runAfterPress(() => setIsEditing(false))}
      onKeyDown={stopEditingOnEnter}
    >
      <label htmlFor={id} className={styles.label}>
        {label}
        {optional && <span className={styles.optional}> (opcional)</span>}
      </label>
      <Control
        {...controlProps}
        id={id}
        className={styles.control}
        aria-invalid={visibleError ? true : undefined}
        aria-describedby={describedBy || undefined}
      />
      {help && (
        <span id={helpId} className={styles.help}>
          {help}
        </span>
      )}
      {visibleError && <FieldError id={errorId}>{visibleError}</FieldError>}
    </div>
  );
}

function Control({ as, ...props }: ControlProps & { id: string }) {
  const Tag = as ?? 'input';
  // Each member of the union matches its tag, which TypeScript does not follow in a variable.
  return <Tag {...(props as object)} />;
}

export function FieldError({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <span id={id} className={styles.error}>
      <CircleAlert />
      <span className={styles.message}>{children}</span>
    </span>
  );
}
