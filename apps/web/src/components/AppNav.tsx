import { NavLink } from '@mantine/core';
import type { ReactNode } from 'react';

export interface NavItem<Id extends string> {
  id: Id;
  label: string;
  icon: ReactNode;
}

interface AppNavProps<Id extends string> {
  items: NavItem<Id>[];
  activeId: Id;
  onChange: (id: Id) => void;
}

/** Side menu with one link per page. */
export const AppNav = <Id extends string>({ items, activeId, onChange }: AppNavProps<Id>) => (
  <nav>
    {items.map((item) => (
      <NavLink
        key={item.id}
        label={item.label}
        leftSection={item.icon}
        active={item.id === activeId}
        onClick={() => onChange(item.id)}
      />
    ))}
  </nav>
);
