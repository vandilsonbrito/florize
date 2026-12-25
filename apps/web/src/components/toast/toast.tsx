'use client';

import { CircleCheck } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '../button/button';
import { getToastRemaining } from './get-toast-remaining';
import styles from './toast.module.css';

const DURATION_MS = 8_000;

export interface ToastContentProps {
  message: string;
  /** Never "Desfazer" for the status of an order, which has no way back. */
  action?: { label: string; onAction(): void };
}

export interface ToastProps {
  /** Another `id` starts the time again. */
  toast: ({ id: string } & ToastContentProps) | null;
  onDismiss(): void;
}

interface VisibleToastProps {
  toast: ToastContentProps;
  isHovered: boolean;
  onDismiss(): void;
}

/**
 * Keep it in the page even without a toast: screen readers only announce what enters a region that
 * was already there.
 */
export function Toast({ toast, onDismiss }: ToastProps) {
  // Here, and not in the toast: another one can take its place without any move of the mouse.
  const [isHovered, setIsHovered] = useState(false);

  return (
    <div
      role="status"
      className={styles.region}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {toast && (
        <VisibleToast key={toast.id} toast={toast} isHovered={isHovered} onDismiss={onDismiss} />
      )}
    </div>
  );
}

function VisibleToast({ toast, isHovered, onDismiss }: VisibleToastProps) {
  const { message, action } = toast;
  const [isFocused, setIsFocused] = useState(false);
  useCountdown(isHovered || isFocused, onDismiss);

  const act = () => {
    action?.onAction();
    onDismiss();
  };

  return (
    <div onFocus={() => setIsFocused(true)} onBlur={() => setIsFocused(false)}>
      <ToastContent message={message} action={action && { label: action.label, onAction: act }} />
    </div>
  );
}

/** Calls `onEnd` after 8 seconds, without the time in which it was paused. */
function useCountdown(isPaused: boolean, onEnd: () => void) {
  const remaining = useRef(DURATION_MS);
  const end = useEffectEvent(onEnd);

  useEffect(() => {
    if (isPaused) return;
    const resumedAt = Date.now();
    const timer = setTimeout(() => end(), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = getToastRemaining(remaining.current, resumedAt, Date.now());
    };
  }, [isPaused]);
}

/** Only the looks, without the time. */
export function ToastContent({ message, action }: ToastContentProps) {
  return (
    <div className={styles.toast}>
      <CircleCheck className={styles.icon} />
      <span className={styles.message}>{message}</span>
      {action && (
        <Button variant="quiet" onClick={action.onAction}>
          {action.label}
        </Button>
      )}
    </div>
  );
}
