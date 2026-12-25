import { Plus } from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '../../../components/button/button';
import { ListTitle } from './list-title';
import styles from './products.module.css';

export function ProductsHeader({
  subtitle,
  canCreate,
}: {
  subtitle?: ReactNode;
  canCreate?: boolean;
}) {
  return (
    <header className={styles.header}>
      <div>
        <ListTitle />
        {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
      </div>
      {canCreate && (
        <Button href="/painel/produtos/novo" icon={<Plus />}>
          Novo produto
        </Button>
      )}
    </header>
  );
}
