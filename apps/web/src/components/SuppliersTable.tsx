import type { Supplier } from '@crm/shared';
import { Badge, Group, ScrollArea, Table, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useIsCompact } from '../hooks/useIsCompact';
import { CompactList } from './CompactList';

interface SuppliersTableProps {
  suppliers: Supplier[];
  onOpen: (supplier: Supplier) => void;
  /** When false, rows are not clickable. */
  canEdit?: boolean;
}

/** Supplier list. Click a row to edit the supplier. */
export const SuppliersTable = ({ suppliers, onOpen, canEdit = true }: SuppliersTableProps) => {
  const { t } = useTranslation();
  const isCompact = useIsCompact();

  if (suppliers.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('suppliers.empty')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <CompactList
        items={suppliers.map((supplier) => ({
          key: supplier.id,
          title: supplier.name,
          details: (
            <>
              {supplier.phone && <div>{supplier.phone}</div>}
              {supplier.email && <div>{supplier.email}</div>}
              {supplier.note && <div>{supplier.note}</div>}
            </>
          ),
          extra: !supplier.isActive && <Badge color="gray">{t('suppliers.archivedBadge')}</Badge>,
          onClick: canEdit ? () => onOpen(supplier) : undefined,
        }))}
      />
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped highlightOnHover miw={600}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('suppliers.name')}</Table.Th>
            <Table.Th>{t('suppliers.phone')}</Table.Th>
            <Table.Th>{t('suppliers.email')}</Table.Th>
            <Table.Th>{t('suppliers.note')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {suppliers.map((supplier) => (
            <Table.Tr
              key={supplier.id}
              onClick={canEdit ? () => onOpen(supplier) : undefined}
              style={canEdit ? { cursor: 'pointer' } : undefined}
            >
              <Table.Td>
                <Group gap="xs" wrap="nowrap">
                  <Text fw={500}>{supplier.name}</Text>
                  {!supplier.isActive && (
                    <Badge color="gray" variant="light">
                      {t('suppliers.archivedBadge')}
                    </Badge>
                  )}
                </Group>
              </Table.Td>
              <Table.Td style={{ whiteSpace: 'nowrap' }}>{supplier.phone}</Table.Td>
              <Table.Td>{supplier.email}</Table.Td>
              <Table.Td c="dimmed">{supplier.note}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
