import { ArrowLeft } from 'lucide-react';
import { IconButton } from '../icon-button/icon-button';
import styles from './store-frame.module.css';

export interface Back {
  href: string;
  label: string;
  title: string;
}

/** On a phone, the way back and the name of the page. */
export function BackTitle({ href, label, title }: Back) {
  return (
    <div className={styles.back}>
      <IconButton href={href} label={label} icon={<ArrowLeft />} />
      <span>{title}</span>
    </div>
  );
}
