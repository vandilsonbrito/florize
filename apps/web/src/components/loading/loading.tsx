import { LoaderCircle } from 'lucide-react';
import type { ReactNode } from 'react';
import { joinClasses } from '../../lib/join-classes';
import styles from './loading.module.css';

export interface LoadingProps {
  /** As in "Carregando pedidos". */
  label: string;
  /** Blocks of `Skeleton` with the shape of the content, so the page does not jump. */
  children?: ReactNode;
}

export function Loading({ label, children }: LoadingProps) {
  return (
    <div role="status" className={styles.loading}>
      <span className={styles.label}>
        <LoaderCircle className={joinClasses('spin', styles.icon)} />
        {label}
      </span>
      {children}
    </div>
  );
}

export interface SkeletonProps {
  width?: string;
  height?: string;
  /** For photos, as in "4 / 5". */
  aspectRatio?: string;
}

export function Skeleton(size: SkeletonProps) {
  return <div className={styles.skeleton} style={size} />;
}
