'use client';

import { CircleCheck } from 'lucide-react';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from 'react';
import { joinClasses } from '../../lib/join-classes';
import { FieldError } from '../field/field';
import fieldStyles from '../field/field.module.css';
import { applyCepInput, formatCep, NUMBERS_BEFORE_HYPHEN } from './cep';
import styles from './cep-field.module.css';

interface CepResult {
  tone: 'success' | 'error';
  message: string;
}

export interface CepFieldProps {
  label: string;
  /** Only the numbers, up to 8. */
  value: string;
  /** The page also removes `result` here: it belongs to the previous CEP. */
  onChange(digits: string): void;
  /** Called once each time the CEP reaches 8 numbers. */
  onComplete(cep: string): void;
  result?: CepResult;
  /** 48 px or 52 px of height. */
  size?: 'default' | 'large';
}

export function CepField({
  label,
  value,
  onChange,
  onComplete,
  result,
  size = 'default',
}: CepFieldProps) {
  const id = useId();
  const resultId = `${id}-result`;
  const input = useRef<HTMLInputElement>(null);
  // A new object at every key, so the cursor is fixed even when the CEP stays the same.
  const [caret, setCaret] = useState<{ position: number }>();

  // Showing the hyphen sends the cursor to the end. This puts it back before the screen is drawn.
  useLayoutEffect(() => {
    if (caret) input.current?.setSelectionRange(caret.position, caret.position);
  }, [caret]);

  function handleChange({ currentTarget }: ChangeEvent<HTMLInputElement>) {
    const raw = currentTarget.value;
    const next = applyCepInput(value, raw, currentTarget.selectionStart ?? raw.length);
    setCaret({ position: next.caret });
    if (next.digits === value) return;
    onChange(next.digits);
    if (next.isNewComplete) onComplete(next.digits);
  }

  /** The hyphen comes back by itself, so Delete goes past it, to the number that it must delete. */
  function skipHyphenOnDelete({ key, currentTarget }: KeyboardEvent<HTMLInputElement>) {
    const { selectionStart, selectionEnd } = currentTarget;
    const isBeforeHyphen =
      selectionStart === NUMBERS_BEFORE_HYPHEN && selectionEnd === NUMBERS_BEFORE_HYPHEN;
    if (key !== 'Delete' || !isBeforeHyphen) return;
    currentTarget.setSelectionRange(selectionStart + 1, selectionStart + 1);
  }

  return (
    <div className={joinClasses(fieldStyles.field, size === 'large' && fieldStyles.large)}>
      <label htmlFor={id} className={fieldStyles.label}>
        {label}
      </label>
      <input
        ref={input}
        id={id}
        className={joinClasses(fieldStyles.control, styles.control)}
        inputMode="numeric"
        autoComplete="postal-code"
        value={formatCep(value)}
        onChange={handleChange}
        onKeyDown={skipHyphenOnDelete}
        aria-invalid={result?.tone === 'error' || undefined}
        aria-describedby={resultId}
      />
      {/* Always in the page: a screen reader only announces what changes in a known region. */}
      <div id={resultId} aria-live="polite">
        {result && <Result {...result} />}
      </div>
    </div>
  );
}

function Result({ tone, message }: CepResult) {
  if (tone === 'error') return <FieldError>{message}</FieldError>;
  return (
    <span className={styles.success}>
      <CircleCheck />
      <span className={styles.message}>{message}</span>
    </span>
  );
}
