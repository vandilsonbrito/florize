import { ArrowLeft, ChevronLeft, ChevronRight, Trash2 } from 'lucide-react';
import { IconButton } from '../../../components/icon-button/icon-button';
import styles from './icon-button.module.css';

/** The content of the document, and the component at work. */
export function ExtraExample() {
  return (
    <div className={styles.row}>
      <IconButton label="Voltar para os botões" icon={<ArrowLeft />} href="#button-extra" />
      <IconButton label="Remover Cravos rosa" icon={<Trash2 />} />
      <IconButton label="Dia anterior" icon={<ChevronLeft />} bordered />
      <IconButton label="Próximo dia" icon={<ChevronRight />} bordered />
    </div>
  );
}
