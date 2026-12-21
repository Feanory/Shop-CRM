import type { Product } from '@crm/shared';
import { Badge, Button, Divider, Group, Loader, ScrollArea, Select, Stack, Table, Text } from '@mantine/core';
import { Fragment } from 'react';
import type { PendingInvoiceLine } from '../types/receipt';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';

interface PendingInvoiceLinesProps {
  lines: PendingInvoiceLine[];
  searchKey: string | null;
  search: string;
  onSearchChange: (key: string, text: string) => void;
  searchResults: Product[];
  searchLoading?: boolean;
  onConfirm: (key: string, product: Product) => void;
  onCreateProduct: (key: string) => void;
  onRemove: (key: string) => void;
}

const invoiceName = (line: PendingInvoiceLine): string => {
  const parts: string[] = [];
  if (line.scent !== null) {
    parts.push(line.scent);
  }
  if (line.type !== null) {
    parts.push(line.type);
  }
  if (line.itemNo !== null) {
    parts.push(`Item No ${line.itemNo}`);
  }
  return parts.join(' · ');
};

/** Recognized invoice lines that wait for the user to confirm or choose a product. */
export const PendingInvoiceLines = ({
  lines,
  searchKey,
  search,
  onSearchChange,
  searchResults,
  searchLoading = false,
  onConfirm,
  onCreateProduct,
  onRemove,
}: PendingInvoiceLinesProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const isCompact = useIsCompact();

  if (lines.length === 0) {
    return null;
  }

  const statusBadge = (line: PendingInvoiceLine) =>
    line.status === 'notFound' ? (
      <Badge color="red">{t('recognition.notFound')}</Badge>
    ) : (
      <Badge color="yellow">{t('recognition.check')}</Badge>
    );

  const actions = (line: PendingInvoiceLine) => {
    const isActive = line.key === searchKey;
    const rowSearch = isActive ? search : '';
    const source = rowSearch.trim() === '' ? line.candidates : searchResults;
    const options = source.map((product) => ({
      value: String(product.id),
      label: product.name,
    }));
    const suggestedProduct = line.product;
    return (
      <Group gap="xs">
        {suggestedProduct !== null && (
          <>
            <Text>{suggestedProduct.name}</Text>
            <Button size="xs" onClick={() => onConfirm(line.key, suggestedProduct)}>
              {t('recognition.confirm')}
            </Button>
          </>
        )}
        <Select
          aria-label={t('recognition.anotherProduct')}
          placeholder={t('recognition.anotherProductPlaceholder')}
          searchable
          maxDropdownHeight={300}
          data={options}
          value={null}
          searchValue={rowSearch}
          onSearchChange={(text) => onSearchChange(line.key, text)}
          filter={({ options: all }) => all}
          rightSection={isActive && searchLoading ? <Loader size="xs" /> : undefined}
          nothingFoundMessage={searchLoading && isActive ? t('recognition.searching') : t('recognition.nothingFound')}
          onChange={(value) => {
            const chosen = source.find((product) => String(product.id) === value);
            if (chosen !== undefined) {
              onConfirm(line.key, chosen);
            }
          }}
        />
        {line.status === 'notFound' && (
          <Button size="xs" variant="default" onClick={() => onCreateProduct(line.key)}>
            {t('recognition.createProduct')}
          </Button>
        )}
        <Button size="xs" variant="subtle" color="red" onClick={() => onRemove(line.key)}>
          {t('recognition.remove')}
        </Button>
      </Group>
    );
  };

  if (isCompact) {
    return (
      <Stack gap="md">
        {lines.map((line, index) => (
          <Fragment key={line.key}>
            {index > 0 && <Divider />}
            <Stack gap="xs">
              <Text fw={500} lh={1.35}>
                {invoiceName(line)}
              </Text>
              <Group justify="space-between">
                <Text size="sm" c="dimmed">
                  {`${line.quantity} × ${line.unitCost === null ? '—' : formatMoney(line.unitCost)}`}
                </Text>
                {statusBadge(line)}
              </Group>
              {actions(line)}
            </Stack>
          </Fragment>
        ))}
      </Stack>
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped verticalSpacing="xs" miw={860}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('recognition.fromInvoice')}</Table.Th>
            <Table.Th>{t('recognition.quantity')}</Table.Th>
            <Table.Th>{t('recognition.price')}</Table.Th>
            <Table.Th>{t('recognition.status')}</Table.Th>
            <Table.Th>{t('recognition.product')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {lines.map((line) => {
            return (
              <Table.Tr key={line.key}>
                <Table.Td>
                  <Text>{invoiceName(line)}</Text>
                </Table.Td>
                <Table.Td>{line.quantity}</Table.Td>
                <Table.Td style={{ whiteSpace: 'nowrap' }}>
                  {line.unitCost === null ? '—' : formatMoney(line.unitCost)}
                </Table.Td>
                <Table.Td>{statusBadge(line)}</Table.Td>
                <Table.Td>{actions(line)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
