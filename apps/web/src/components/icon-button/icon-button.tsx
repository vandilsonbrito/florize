import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './icon-button.module.css';

export interface IconButtonProps extends Pick<
  ComponentProps<'button'>,
  'onClick' | 'aria-disabled' | 'ref'
> {
  /** The action and its target, as in "Remover Cravos rosa". */
  label: string;
  icon: ReactNode;
  /** For when it is next to other buttons. */
  bordered?: boolean;
  /** Makes it a link. */
  href?: string;
}

export function IconButton({
  label,
  icon,
  bordered = false,
  href,
  ...buttonProps
}: IconButtonProps) {
  const className = joinClasses(styles.button, bordered && styles.bordered);

  if (href !== undefined) {
    return (
      <Link href={href} aria-label={label} className={className}>
        {icon}
      </Link>
    );
  }

  return (
    <button {...buttonProps} type="button" aria-label={label} className={className}>
      {icon}
    </button>
  );
}
