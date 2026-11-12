import { Paper, SimpleGrid, Stack, Title } from '@mantine/core';
import { useEffect, useState } from 'react';
import { getLowStock, getSummary } from '../api/reports';
import { LowStockList } from '../components/LowStockList';
import { SalesSummary } from '../components/SalesSummary';
import { TopProductsList } from '../components/TopProductsList';
import type { LowStockItem, Summary } from '../types/reports';
import { notifyError } from '../utils/notify';

export const ReportsPage = () => {
  const [summary, setSummary] = useState<Summary | null>(null);
  const [lowStock, setLowStock] = useState<LowStockItem[]>([]);

  useEffect(() => {
    getSummary().then(setSummary).catch(notifyError);
    getLowStock().then(setLowStock).catch(notifyError);
  }, []);

  return (
    <Stack>
      <Title order={2}>Звіти за сьогодні</Title>
      {summary && <SalesSummary summary={summary} />}

      <SimpleGrid cols={{ base: 1, md: 2 }}>
        <Paper withBorder p="md" radius="md">
          <Title order={4} mb="sm">
            Топ товарів
          </Title>
          <TopProductsList products={summary?.topProducts ?? []} />
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Title order={4} mb="sm">
            Закінчується
          </Title>
          <LowStockList items={lowStock} />
        </Paper>
      </SimpleGrid>
    </Stack>
  );
};
