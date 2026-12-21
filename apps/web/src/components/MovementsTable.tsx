import type { Language, MovementType } from '@crm/shared';
import { Badge, ScrollArea, Table, Text } from '@mantine/core';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { useIsCompact } from '../hooks/useIsCompact';
import { useLanguage } from '../hooks/useLanguage';
import { formatQuantityChange, movementTypeInfo } from '../utils/movementType';
import { systemNoteText } from '../utils/systemNote';
import { CompactList } from './CompactList';

/** The fields this table needs; fits both product history and the movements journal. */
export interface MovementRow {
  id: number;
  type: MovementType;
  quantity: number;
  unitCost?: string | null;
  note: string | null;
  saleId?: number | null;
  createdAt: string;
  product?: { sku: string; name: string };
}

/** Comment cell text: sale reference first, then the note. */
const movementComment = (movement: MovementRow, language: Language, t: TFunction): string => {
  const note = systemNoteText(movement.note, movement.type, language);
  if (movement.saleId) {
    const saleRef = t('movements.saleRef', { id: movement.saleId });
    if (note) {
      return `${saleRef} · ${note}`;
    }
    return saleRef;
  }
  return note;
};

interface MovementsTableProps {
  movements: MovementRow[];
  /** Show the product column (journal of all products). */
  withProduct?: boolean;
  maxHeight?: number | string;
  /** Show the cost column (owners only). */
  showCost?: boolean;
}

/** Stock ledger: date, operation, signed quantity, cost and comment. */
export const MovementsTable = ({
  movements,
  withProduct = false,
  maxHeight = 400,
  showCost = true,
}: MovementsTableProps) => {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const { formatDateTime, formatMoney } = useFormat();
  const isCompact = useIsCompact();

  if (movements.length === 0) {
    return (
      <Text c="dimmed" ta="center" py="lg">
        {t('movements.empty')}
      </Text>
    );
  }

  if (isCompact) {
    return (
      <CompactList
        items={movements.map((movement) => {
          const info = movementTypeInfo(movement.type, language);
          const comment = movementComment(movement, language, t);
          return {
            key: movement.id,
            title: withProduct ? movement.product?.name : info.label,
            details: (
              <>
                {withProduct && <div>{`${info.label}, ${movement.product?.sku}`}</div>}
                <div>{formatDateTime(movement.createdAt)}</div>
                {showCost && movement.unitCost && (
                  <div>{`${t('movements.cost')}: ${formatMoney(movement.unitCost)}`}</div>
                )}
                {comment && <div>{comment}</div>}
              </>
            ),
            value: (
              <Text span inherit c={movement.quantity < 0 ? 'red' : 'green'}>
                {formatQuantityChange(movement.quantity)}
              </Text>
            ),
          };
        })}
      />
    );
  }

  return (
    <ScrollArea.Autosize mah={maxHeight} type="auto">
      <Table striped stickyHeader>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t('movements.date')}</Table.Th>
            {withProduct && <Table.Th>{t('movements.product')}</Table.Th>}
            <Table.Th>{t('movements.operation')}</Table.Th>
            <Table.Th ta="right">{t('movements.quantity')}</Table.Th>
            {showCost && <Table.Th ta="right">{t('movements.cost')}</Table.Th>}
            <Table.Th>{t('movements.comment')}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {movements.map((movement) => {
            const info = movementTypeInfo(movement.type, language);
            return (
              <Table.Tr key={movement.id}>
                <Table.Td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(movement.createdAt)}</Table.Td>
                {withProduct && (
                  <Table.Td>
                    {movement.product?.name}{' '}
                    <Text span c="dimmed" ff="monospace">
                      {movement.product?.sku}
                    </Text>
                  </Table.Td>
                )}
                <Table.Td>
                  <Badge color={info.color} variant="light">
                    {info.label}
                  </Badge>
                </Table.Td>
                <Table.Td ta="right" fw={600} c={movement.quantity < 0 ? 'red' : 'green'}>
                  {formatQuantityChange(movement.quantity)}
                </Table.Td>
                {showCost && (
                  <Table.Td ta="right">
                    {movement.unitCost === null || movement.unitCost === undefined
                      ? '—'
                      : formatMoney(movement.unitCost)}
                  </Table.Td>
                )}
                <Table.Td c="dimmed">{movementComment(movement, language, t)}</Table.Td>
              </Table.Tr>
            );
          })}
        </Table.Tbody>
      </Table>
    </ScrollArea.Autosize>
  );
};
