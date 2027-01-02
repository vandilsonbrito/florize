import { useId } from 'react';
import { Card } from '../../../components/card/card';
import { BRAND_COLORS, type BrandColor } from '../../../lib/brand-colors';
import styles from './brand-card.module.css';

interface BrandCardProps {
  color: BrandColor;
  colorError?: string;
}

export function BrandCard({ color, colorError }: BrandCardProps) {
  return (
    <Card title="Aparência da vitrine">
      <div className={styles.brand}>
        <Colours saved={color} error={colorError} />
      </div>
    </Card>
  );
}

function Colours({ saved, error }: { saved: BrandColor; error?: string }) {
  const id = useId();
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  return (
    <fieldset className={styles.colours} aria-describedby={error ? `${errorId} ${helpId}` : helpId}>
      <legend className={styles.label}>Cor da loja</legend>
      <div className={styles.palette}>
        {BRAND_COLORS.map(({ id, name }) => (
          <label key={id} className={styles.colour}>
            <input
              className={styles.radio}
              type="radio"
              name="brandColor"
              value={id}
              defaultChecked={id === saved}
              aria-invalid={error ? true : undefined}
            />
            <span className={styles.sample} data-brand={id} />
            {name}
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className={styles.error}>
          {error}
        </p>
      )}
      <p id={helpId} className={styles.help}>
        Vale para botões, links e fundos claros da vitrine.
      </p>
    </fieldset>
  );
}
