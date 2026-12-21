import {
  ActionIcon,
  Badge,
  Box,
  Divider,
  Group,
  NumberInput,
  ScrollArea,
  SimpleGrid,
  Stack,
  Table,
  Text,
} from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { Fragment } from 'react';
import type { ReceiptLine } from '../types/receipt';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { lineTotal, retailPriceAfter, type ReceiptLineChanges } from '../utils/receiptDraft';

interface ReceiptLinesTableProps {
  lines: ReceiptLine[];
  /** A posted receipt: values are shown as text. */
  readOnly?: boolean;
  onChangeLine: (productId: number, changes: ReceiptLineChanges) => void;
  onRemoveLine: (productId: number) => void;
}

const moneyInput = { min: 0, decimalScale: 2, hideControls: true };

/** Lines of a receipt: quantity, delivery cost and an optional new retail price per product. */
export const ReceiptLinesTable = ({ lines, readOnly = false, onChangeLine, onRemoveLine }: ReceiptLinesTableProps) => {
  const { t } = useTranslation();
  const { formatMoney, formatMarkup } = useFormat();
  const isCompact = useIsCompact();

  if (lines.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="xl">
        {t('receipts.noLines')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <Stack gap="md">
        {lines.map((line, index) => {
          const { product } = line;
          const markup = formatMarkup(retailPriceAfter(line), line.unitCost || 0);
          return (
            <Fragment key={product.id}>
              {index > 0 && <Divider />}
              <Stack gap="xs">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <Box miw={0}>
                    <Text fw={500} lh={1.35} style={{ overflowWrap: 'anywhere' }}>
                      {product.name}
                    </Text>
                    {line.fromMemory && <Badge size="xs">{t('receipts.fromMemory')}</Badge>}
                    <Text size="sm" c="dimmed">
                      {`${product.sku}, ${t('receipts.stock')}: ${product.stock}`}
                    </Text>
                  </Box>
                  {!readOnly && (
                    <ActionIcon
                      size={44}
                      variant="subtle"
                      color="red"
                      aria-label={t('receipts.remove', { name: product.name })}
                      onClick={() => onRemoveLine(product.id)}
                    >
                      <IconTrash size={20} />
                    </ActionIcon>
                  )}
                </Group>
                {readOnly ? (
                  <Text size="sm">
                    {`${line.quantity} × ${formatMoney(line.unitCost)}, ${t('receipts.retail')}: ${formatMoney(retailPriceAfter(line))}`}
                  </Text>
                ) : (
                  <SimpleGrid cols={3} spacing="xs" style={{ alignItems: 'end' }}>
                    <NumberInput
                      label={t('receipts.quantity')}
                      aria-label={t('receipts.quantityLabel', { name: product.name })}
                      min={1}
                      allowDecimal={false}
                      hideControls
                      value={line.quantity}
                      onChange={(quantity) => onChangeLine(product.id, { quantity })}
                    />
                    <NumberInput
                      label={t('receipts.purchase')}
                      aria-label={t('receipts.purchaseLabel', { name: product.name })}
                      {...moneyInput}
                      value={line.unitCost}
                      onChange={(unitCost) => onChangeLine(product.id, { unitCost })}
                    />
                    <NumberInput
                      label={t('receipts.retail')}
                      aria-label={t('receipts.retailLabel', { name: product.name })}
                      {...moneyInput}
                      placeholder={String(Number(product.retailPrice))}
                      value={line.retailPrice}
                      onChange={(retailPrice) => onChangeLine(product.id, { retailPrice })}
                    />
                  </SimpleGrid>
                )}
                <Group justify="space-between">
                  <Text size="sm" c="dimmed">
                    {`${t('receipts.markup')}: ${markup}`}
                  </Text>
                  <Text fw={600}>{formatMoney(lineTotal(line))}</Text>
                </Group>
              </Stack>
            </Fragment>
          );
        })}
      </Stack>
    );
  }

  return (
    <ScrollArea type="auto">
      <Table striped verticalSpacing="xs" miw={860}>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('receipts.product')}</Table.Th>
            <Table.Th ta="right">{t('receipts.stock')}</Table.Th>
            <Table.Th>{t('receipts.quantity')}</Table.Th>
            <Table.Th>{t('receipts.purchase')}</Table.Th>
            <Table.Th ta="right">{t('receipts.total')}</Table.Th>
            <Table.Th>{t('receipts.retail')}</Table.Th>
            <Table.Th ta="right">{t('receipts.markup')}</Table.Th>
            {!readOnly && <Table.Th />}
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {lines.map((line) => {
            const { product } = line;
            return (
              <Table.Tr key={product.id}>
                <Table.Td>
                  <Text>{product.name}</Text>
                  {line.fromMemory && (
                    <Badge size="xs" variant="light">
                      {t('receipts.fromMemory')}
                    </Badge>
                  )}
                  <Text size="xs" c="dimmed" ff="monospace">
                    {product.sku}
                  </Text>
                </Table.Td>
                <Table.Td ta="right" c="dimmed">
                  {product.stock}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    line.quantity
                  ) : (
                    <NumberInput
                      aria-label={t('receipts.quantityLabel', { name: product.name })}
                      w={90}
                      min={1}
                      allowDecimal={false}
                      value={line.quantity}
                      onChange={(quantity) => onChangeLine(product.id, { quantity })}
                    />
                  )}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    formatMoney(line.unitCost)
                  ) : (
                    <NumberInput
                      aria-label={t('receipts.purchaseLabel', { name: product.name })}
                      {...moneyInput}
                      w={110}
                      value={line.unitCost}
                      onChange={(unitCost) => onChangeLine(product.id, { unitCost })}
                    />
                  )}
                </Table.Td>
                <Table.Td ta="right" style={{ whiteSpace: 'nowrap' }}>
                  {formatMoney(lineTotal(line))}
                </Table.Td>
                <Table.Td>
                  {readOnly ? (
                    formatMoney(retailPriceAfter(line))
                  ) : (
                    <NumberInput
                      aria-label={t('receipts.retailLabel', { name: product.name })}
                      {...moneyInput}
                      w={110}
                      placeholder={String(Number(product.retailPrice))}
                      value={line.retailPrice}
                      onChange={(retailPrice) => onChangeLine(product.id, { retailPrice })}
                    />
                  )}
                </Table.Td>
                <Table.Td ta="right" c="dimmed">
                  {formatMarkup(retailPriceAfter(line), line.unitCost || 0)}
                </Table.Td>
                {!readOnly && (
                  <Table.Td>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      aria-label={t('receipts.remove', { name: product.name })}
                      onClick={() => onRemoveLine(product.id)}
                    >
                      <IconTrash size={18} />
                    </ActionIcon>
                  </Table.Td>
                )}
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea>
  );
};
