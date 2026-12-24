'use client';

import { CalendarDays, ClipboardList, Flower2, Map, Settings, Users } from 'lucide-react';
import { useState } from 'react';
import { DashboardMenu } from '../../../components/dashboard-menu/dashboard-menu';
import styles from './dashboard-menu.module.css';

const ORDERS = { href: '#pedidos', label: 'Pedidos', icon: <ClipboardList /> };
const PRODUCTS = { href: '#produtos', label: 'Produtos', icon: <Flower2 /> };
const SCHEDULE = { href: '#agenda', label: 'Agenda', icon: <CalendarDays /> };
const AREAS = { href: '#areas', label: 'Áreas de entrega', icon: <Map /> };
const TEAM = { href: '#equipe', label: 'Equipe', icon: <Users /> };
const SETTINGS = { href: '#configuracoes', label: 'Configurações', icon: <Settings /> };

const OWNER_ITEMS = [ORDERS, PRODUCTS, SCHEDULE, AREAS, TEAM, SETTINGS];
const EMPLOYEE_ITEMS = [ORDERS, SCHEDULE, PRODUCTS];

/** The content of the document, and the component at work. */
export function ExtraExample() {
  const [signOutCount, setSignOutCount] = useState(0);
  const signOut = () => setSignOutCount((count) => count + 1);

  return (
    <>
      <div className={styles.screen}>
        <DashboardMenu
          storeName="Casa Jacinta"
          personName="Marina Lopes"
          roleLabel="dona ou dono"
          items={OWNER_ITEMS.map((item) => ({ ...item, isCurrent: item === ORDERS }))}
          onSignOut={signOut}
        />
        <div className={styles.content}>Conteúdo da página</div>
      </div>
      <div className={styles.screen}>
        <DashboardMenu
          storeName="Casa Jacinta"
          personName="Tiago Reis"
          roleLabel="funcionária ou funcionário"
          items={EMPLOYEE_ITEMS.map((item) => ({ ...item, isCurrent: item === SCHEDULE }))}
          onSignOut={signOut}
        />
      </div>
      <span role="status">
        {`Sair acionado ${signOutCount} ${signOutCount === 1 ? 'vez' : 'vezes'}`}
      </span>
    </>
  );
}
