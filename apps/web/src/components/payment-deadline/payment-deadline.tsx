'use client';

import { Timer } from 'lucide-react';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import {
  formatCountdown,
  getClockOffset,
  getDeadlineAnnouncement,
  getRemainingMs,
} from './deadline';
import styles from './payment-deadline.module.css';

export interface PaymentDeadlineProps {
  /** The end, in ISO 8601, from the server. */
  endsAt: string;
  /** The hour of the server when it made the page, in ISO 8601. */
  serverNow: string;
  /** "Pague até 13h27", in the time zone of the store. */
  title: string;
  children?: ReactNode;
  /** Called once for each `endsAt`. */
  onExpire(): void;
}

export function PaymentDeadline({ title, children, ...deadline }: PaymentDeadlineProps) {
  const { remainingMs, announcement } = useCountdown(deadline);

  return (
    <>
      <div className={styles.deadline} role="timer">
        <Timer size={24} />
        <div className={styles.text}>
          <strong>{title}</strong>
          {children && <div>{children}</div>}
        </div>
        <b className={styles.time}>{formatCountdown(remainingMs)}</b>
      </div>
      {/* A `timer` is silent. This region speaks, and is here before its first text. */}
      <div className="visually-hidden" aria-live="polite">
        {announcement}
      </div>
    </>
  );
}

type Deadline = Pick<PaymentDeadlineProps, 'endsAt' | 'serverNow' | 'onExpire'>;

function useCountdown({ endsAt, serverNow, onExpire }: Deadline) {
  // Without the clock of the device, so the server and the browser draw the same.
  const [remainingMs, setRemainingMs] = useState(() =>
    getRemainingMs(endsAt, Date.parse(serverNow), 0),
  );
  const [announcement, setAnnouncement] = useState('');
  const previousMs = useRef(remainingMs);
  const expiredEnd = useRef<string>(null);

  // The screen may load the page again at the end: without this check, it would never stop.
  const expire = useEffectEvent(() => {
    if (expiredEnd.current === endsAt) return;
    expiredEnd.current = endsAt;
    onExpire();
  });

  useEffect(() => {
    const offset = getClockOffset(serverNow, Date.now());
    let timeout = setTimeout(tick);

    function tick() {
      const currentMs = getRemainingMs(endsAt, Date.now(), offset);
      const nextAnnouncement = getDeadlineAnnouncement(previousMs.current, currentMs);
      previousMs.current = currentMs;
      setRemainingMs(currentMs);
      if (nextAnnouncement) setAnnouncement(nextAnnouncement);

      if (currentMs === 0) expire();
      // Until the next change of the seconds on the screen.
      else timeout = setTimeout(tick, currentMs % 1000 || 1000);
    }

    return () => clearTimeout(timeout);
  }, [endsAt, serverNow]);

  return { remainingMs, announcement };
}
