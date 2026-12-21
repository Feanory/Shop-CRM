import { NavLink, Stack, Text } from '@mantine/core';
import type { ReactNode } from 'react';

export interface NavItem<Id extends string> {
  id: Id;
  label: string;
  icon: ReactNode;
  /** Section heading shown above the first item of a section. */
  group?: string;
}

interface AppNavProps<Id extends string> {
  items: NavItem<Id>[];
  activeId: Id;
  onChange: (id: Id) => void;
}

/** Side menu with one link per page, split into sections. */
export const AppNav = <Id extends string>({ items, activeId, onChange }: AppNavProps<Id>) => (
  <Stack component="nav" gap={2}>
    {items.map((item, index) => {
      const startsGroup = item.group !== undefined && item.group !== items[index - 1]?.group;
      return (
        <div key={item.id}>
          {startsGroup && (
            <Text size="xs" fw={600} c="dimmed" px="sm" pt={index === 0 ? 0 : 'md'} pb={4}>
              {item.group}
            </Text>
          )}
          <NavLink
            label={item.label}
            leftSection={item.icon}
            active={item.id === activeId}
            onClick={() => onChange(item.id)}
          />
        </div>
      );
    })}
  </Stack>
);
