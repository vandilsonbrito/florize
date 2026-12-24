import type { ReactNode } from 'react';
import { COMPONENTS, type ComponentName } from './components';
import { Example, getExampleId } from './example';
import { ExtraExample as Alert } from './examples/alert';
import { ExtraExample as Button } from './examples/button';
import { ExtraExample as CapacityIndicator } from './examples/capacity-indicator';
import { ExtraExample as Card } from './examples/card';
import { ExtraExample as CepField } from './examples/cep-field';
import { ExtraExample as Checkbox } from './examples/checkbox';
import { ExtraExample as CheckoutSteps } from './examples/checkout-steps';
import { ExtraExample as ConfirmDialog } from './examples/confirm-dialog';
import { ExtraExample as DashboardMenu } from './examples/dashboard-menu';
import { ExtraExample as Field } from './examples/field';
import { ExtraExample as FilterGroup } from './examples/filter-group';
import { ExtraExample as IconButton } from './examples/icon-button';
import { ExtraExample as Loading } from './examples/loading';
import { ExtraExample as Logo } from './examples/logo';
import { ExtraExample as OrderCard } from './examples/order-card';
import { ExtraExample as Pagination } from './examples/pagination';
import { ExtraExample as PaymentDeadline } from './examples/payment-deadline';
import { ExtraExample as PhotoUpload } from './examples/photo-upload';
import { ExtraExample as ProductCard } from './examples/product-card';
import { ExtraExample as ScheduleEditor } from './examples/schedule-editor';
import { ExtraExample as ScreenState } from './examples/screen-state';
import { ExtraExample as StatusBadge } from './examples/status-badge';
import { ExtraExample as Switch } from './examples/switch';
import { ExtraExample as Table } from './examples/table';
import { ExtraExample as Tabs } from './examples/tabs';
import { ExtraExample as TimeSlotPicker } from './examples/time-slot-picker';
import { ExtraExample as Timeline } from './examples/timeline';
import { ExtraExample as Toast } from './examples/toast';
import styles from './page.module.css';

const EXAMPLES: Record<ComponentName, ReactNode> = {
  tabs: <Tabs />,
  alert: <Alert />,
  toast: <Toast />,
  button: <Button />,
  'icon-button': <IconButton />,
  field: <Field />,
  'cep-field': <CepField />,
  loading: <Loading />,
  card: <Card />,
  'order-card': <OrderCard />,
  'product-card': <ProductCard />,
  'schedule-editor': <ScheduleEditor />,
  'photo-upload': <PhotoUpload />,
  'screen-state': <ScreenState />,
  'checkout-steps': <CheckoutSteps />,
  'filter-group': <FilterGroup />,
  'capacity-indicator': <CapacityIndicator />,
  switch: <Switch />,
  'confirm-dialog': <ConfirmDialog />,
  timeline: <Timeline />,
  logo: <Logo />,
  checkbox: <Checkbox />,
  'dashboard-menu': <DashboardMenu />,
  pagination: <Pagination />,
  'payment-deadline': <PaymentDeadline />,
  'time-slot-picker': <TimeSlotPicker />,
  'status-badge': <StatusBadge />,
  table: <Table />,
};

export function OtherPart() {
  return (
    <section className={styles.part}>
      <h1 className={styles.title}>Outros componentes e exemplos em funcionamento</h1>
      <Index />
      <div className={styles.grid}>
        {COMPONENTS.map(({ name, document }) => (
          <Example key={name} name={name} kind="extra" title={document}>
            {EXAMPLES[name]}
          </Example>
        ))}
      </div>
    </section>
  );
}

/** The titles of the captures are other names. Here each component has the ones to search for. */
function Index() {
  return (
    <nav aria-label="Índice dos componentes">
      <ul className={styles.index}>
        {COMPONENTS.map(({ name, code, document }) => (
          <li key={name}>
            <a href={`#${getExampleId(name, 'extra')}`} className={styles.indexLink}>
              <strong>{document}</strong>
              <span className={styles.code}>{code}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
