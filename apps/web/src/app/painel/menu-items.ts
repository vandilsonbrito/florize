import {
  CalendarDays,
  ClipboardList,
  Flower2,
  Map,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '../../lib/access';

interface MenuItem {
  href: string;
  label: string;
  Icon: LucideIcon;
}

const STAFF_ITEMS: MenuItem[] = [
  { href: '/painel/pedidos', label: 'Pedidos', Icon: ClipboardList },
  { href: '/painel/produtos', label: 'Produtos', Icon: Flower2 },
  { href: '/painel/agenda', label: 'Agenda', Icon: CalendarDays },
];

const OWNER_ITEMS: MenuItem[] = [
  ...STAFF_ITEMS,
  { href: '/painel/areas', label: 'Áreas de entrega', Icon: Map },
  { href: '/painel/equipe', label: 'Equipe', Icon: Users },
  { href: '/painel/configuracoes', label: 'Configurações', Icon: Settings },
];

/** Hides what the person cannot open. Each page and the api check the role again. */
export function getMenuItems(role: Role): MenuItem[] {
  return role === 'owner' ? OWNER_ITEMS : STAFF_ITEMS;
}
