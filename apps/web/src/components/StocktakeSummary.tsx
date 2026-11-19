import type { StocktakeItem } from '@crm/shared';
import { Paper, SimpleGrid, Text } from '@mantine/core';
import { formatMoney } from '../utils/money';
import { reviewTotals } from '../utils/stocktake';

interface StocktakeSummaryProps {
  items: StocktakeItem[];
}

/** Totals of a stocktake: missing goods, extra goods and lines nobody counted. */
export const StocktakeSummary = ({ items }: StocktakeSummaryProps) => {
  const totals = reviewTotals(items);

  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }}>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          Недостача (товару менше)
        </Text>
        <Text size="xl" fw={700} c="red">
          {totals.shortageUnits} шт · {formatMoney(totals.shortageCost)}
        </Text>
      </Paper>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          Надлишок (товару більше)
        </Text>
        <Text size="xl" fw={700} c="green">
          {totals.surplusUnits} шт · {formatMoney(totals.surplusCost)}
        </Text>
      </Paper>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          Не пораховано
        </Text>
        <Text size="xl" fw={700} c={totals.uncountedLines > 0 ? 'orange' : undefined}>
          {totals.uncountedLines} поз.
        </Text>
      </Paper>
    </SimpleGrid>
  );
};
