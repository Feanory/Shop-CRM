import type { StocktakeItem } from '@crm/shared';
import { Paper, SimpleGrid, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import { reviewTotals } from '../utils/stocktake';

interface StocktakeSummaryProps {
  items: StocktakeItem[];
}

/** Totals of a stocktake: missing goods, extra goods and lines nobody counted. */
export const StocktakeSummary = ({ items }: StocktakeSummaryProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const totals = reviewTotals(items);

  return (
    <SimpleGrid cols={{ base: 1, sm: 3 }}>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          {t('stocktakes.shortageTitle')}
        </Text>
        <Text size="xl" fw={700} c="red">
          {t('stocktakes.pcsCount', { quantity: totals.shortageUnits })} · {formatMoney(totals.shortageCost)}
        </Text>
      </Paper>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          {t('stocktakes.surplusTitle')}
        </Text>
        <Text size="xl" fw={700} c="green">
          {t('stocktakes.pcsCount', { quantity: totals.surplusUnits })} · {formatMoney(totals.surplusCost)}
        </Text>
      </Paper>
      <Paper withBorder p="md" radius="md">
        <Text size="sm" c="dimmed">
          {t('stocktakes.notCountedTitle')}
        </Text>
        <Text size="xl" fw={700} c={totals.uncountedLines > 0 ? 'orange' : undefined}>
          {t('stocktakes.uncountedLines', { count: totals.uncountedLines })}
        </Text>
      </Paper>
    </SimpleGrid>
  );
};
