'use client';

import { LoaderCircle } from 'lucide-react';
import Link from 'next/link';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './button.module.css';

interface ButtonBaseProps {
  children: ReactNode;
  /** `primary`, the default, once per screen. `danger` only inside a confirmation. */
  variant?: 'primary' | 'secondary' | 'outline' | 'quiet' | 'danger' | 'danger-outline';
  /** 44 px or 54 px of height. */
  size?: 'default' | 'large';
  fullWidth?: boolean;
  icon?: ReactNode;
}

type LinkProps = {
  href: string;
  /** When the text alone does not say which one, as in one "Editar" for each row. */
  'aria-label'?: string;
};

type ActionProps = {
  href?: undefined;
  /** Give it in a button that saves, `false` included: the width then never changes. */
  saving?: boolean;
  /** What appears while `saving`. */
  savingText?: string;
  /** Does nothing for now, as while another button saves. */
  unavailable?: boolean;
} & Pick<
  ComponentProps<'button'>,
  'type' | 'form' | 'disabled' | 'onClick' | 'ref' | 'aria-describedby'
>;

export type ButtonProps = ButtonBaseProps & (LinkProps | ActionProps);

export function Button({
  children,
  variant = 'primary',
  size = 'default',
  fullWidth = false,
  icon,
  ...props
}: ButtonProps) {
  const className = joinClasses(
    styles.button,
    styles[variant],
    size === 'large' && styles.large,
    fullWidth && styles.fullWidth,
  );
  const content = <Content icon={icon}>{children}</Content>;

  if (props.href !== undefined) {
    return (
      <Link href={props.href} className={className} aria-label={props['aria-label']}>
        {content}
      </Link>
    );
  }

  const {
    saving,
    savingText = 'Salvando',
    unavailable,
    onClick,
    type = 'button',
    ...buttonProps
  } = props;
  return (
    <button
      {...buttonProps}
      type={type}
      className={className}
      // Not `disabled`, which would take the focus away from the person.
      aria-busy={saving || undefined}
      aria-disabled={saving || unavailable || undefined}
      onClick={saving || unavailable ? ignoreClick : onClick}
    >
      {saving === undefined ? (
        content
      ) : (
        <SavingContent saving={saving} text={savingText}>
          {content}
        </SavingContent>
      )}
    </button>
  );
}

function Content({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <>
      {icon}
      <span className={styles.text}>{children}</span>
    </>
  );
}

/** Keeps both texts in the same place, one of them hidden, so the button has the width of the longest. */
function SavingContent({
  saving,
  text,
  children,
}: {
  saving: boolean;
  text: string;
  children: ReactNode;
}) {
  return (
    <span className={styles.layers}>
      <span className={joinClasses(styles.layer, saving && styles.hidden)}>{children}</span>
      <span className={joinClasses(styles.layer, !saving && styles.hidden)}>
        <Content icon={<LoaderCircle className="spin" />}>{text}</Content>
      </span>
    </span>
  );
}

/** Also stops the form from being sent again. */
function ignoreClick(event: MouseEvent) {
  event.preventDefault();
}
