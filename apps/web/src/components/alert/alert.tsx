import { CircleAlert, CircleCheck, Clock, Info, type LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './alert.module.css';

type Tone = 'success' | 'attention' | 'info' | 'error';

const ICONS: Record<Tone, LucideIcon> = {
  success: CircleCheck,
  attention: Clock,
  info: Info,
  error: CircleAlert,
};

export interface AlertProps {
  /** `error` interrupts who uses a screen reader. The others wait for a pause. */
  tone: Tone;
  title: string;
  children?: ReactNode;
  actions?: ReactNode;
}

export function Alert({ tone, title, children, actions }: AlertProps) {
  const Icon = ICONS[tone];
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={joinClasses(styles.alert, styles[tone])}
    >
      <Icon className={styles.icon} />
      <div className={styles.body}>
        <strong>{title}</strong>
        {children && <div>{children}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}
