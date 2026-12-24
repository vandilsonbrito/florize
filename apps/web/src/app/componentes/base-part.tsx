import { Example } from './example';
import { SheetExample as Alert } from './examples/alert';
import { SheetExample as Button } from './examples/button';
import { SheetExample as Checkbox } from './examples/checkbox';
import { SheetExample as ConfirmDialog } from './examples/confirm-dialog';
import { SheetExample as Field } from './examples/field';
import { SheetExample as Loading } from './examples/loading';
import { SheetExample as Pagination } from './examples/pagination';
import { SheetExample as StatusBadge } from './examples/status-badge';
import { SheetExample as Switch } from './examples/switch';
import { SheetExample as Table } from './examples/table';
import { SheetExample as Tabs } from './examples/tabs';
import { SheetExample as Toast } from './examples/toast';
import styles from './page.module.css';

export function BasePart() {
  return (
    <section className={styles.part}>
      <h1 className={styles.title}>Componentes base</h1>
      <div className={styles.grid}>
        <Example name="button" kind="sheet" title="Botão">
          <Button />
        </Example>
        <Example name="field" kind="sheet" title="Campo e seleção">
          <Field />
        </Example>
        <Example name="checkbox" kind="sheet" title="Caixa de marcação">
          <Checkbox />
        </Example>
        <Example name="switch" kind="sheet" title="Interruptor">
          <Switch />
        </Example>
        <Example name="status-badge" kind="sheet" title="Etiqueta">
          <StatusBadge />
        </Example>
        <Example name="tabs" kind="sheet" title="Abas">
          <Tabs />
        </Example>
        <Example name="pagination" kind="sheet" title="Paginação">
          <Pagination />
        </Example>
        <Example name="alert" kind="sheet" title="Alerta">
          <Alert />
        </Example>
        <Example name="toast" kind="sheet" title="Aviso temporário">
          <Toast />
        </Example>
        <Example name="confirm-dialog" kind="sheet" title="Janela de confirmação">
          <ConfirmDialog />
        </Example>
        <Example name="table" kind="sheet" title="Tabela">
          <Table />
        </Example>
        <Example name="loading" kind="sheet" title="Carregamento">
          <Loading />
        </Example>
      </div>
    </section>
  );
}
