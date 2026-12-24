import { Tabs } from '../../../components/tabs/tabs';
import styles from './tabs.module.css';

/** What the capture shows below the title of this component, and nothing else. */
export function SheetExample() {
  return (
    <Tabs
      label="Exemplo de abas"
      tabs={['Dados', 'Fotos', 'Histórico'].map((label) => ({
        id: label,
        label,
        // The capture shows no content.
        content: <span className="visually-hidden">{`Conteúdo de ${label}`}</span>,
      }))}
    />
  );
}

/** What the capture does not show, and the component at work. */
export function ExtraExample() {
  return (
    <Tabs
      label="Partes do produto"
      tabs={[
        { id: 'data', label: 'Dados', content: <Content>Cravos rosa, R$ 48,00</Content> },
        { id: 'photos', label: 'Fotos', content: <Content>Nenhuma foto enviada</Content> },
        { id: 'history', label: 'Histórico', content: <Content>Criado em 7 de maio</Content> },
      ]}
    />
  );
}

function Content({ children }: { children: string }) {
  return <p className={styles.content}>{children}</p>;
}
