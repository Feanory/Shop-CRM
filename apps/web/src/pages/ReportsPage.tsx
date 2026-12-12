import { Stack, Tabs, Title } from '@mantine/core';
import {
  IconArrowsExchange,
  IconBuildingWarehouse,
  IconChartBar,
  IconDiscount,
  IconMessageQuestion,
  IconZzz,
} from '@tabler/icons-react';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { DeadStockReport } from './reports/DeadStockReport';
import { DiscountsReport } from './reports/DiscountsReport';
import { MovementsReport } from './reports/MovementsReport';
import { QuestionsReport } from './reports/QuestionsReport';
import { SalesReport } from './reports/SalesReport';
import { StockReport } from './reports/StockReport';

/** Reports split into tabs; each tab loads its own data only when opened. Sellers only get the sales tab. */
export const ReportsPage = () => {
  const isOwner = useCurrentUser().role === 'OWNER';

  return (
    <Stack>
      <Title order={2}>Звіти</Title>
      <Tabs defaultValue="sales" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="sales" leftSection={<IconChartBar size={18} />}>
            Продажі
          </Tabs.Tab>
          {isOwner && (
            <Tabs.Tab value="discounts" leftSection={<IconDiscount size={18} />}>
              Знижки
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="stock" leftSection={<IconBuildingWarehouse size={18} />}>
              Склад
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="dead" leftSection={<IconZzz size={18} />}>
              Неліквід
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="movements" leftSection={<IconArrowsExchange size={18} />}>
              Рух товару
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="questions" leftSection={<IconMessageQuestion size={18} />}>
              Питання
            </Tabs.Tab>
          )}
        </Tabs.List>
        <Tabs.Panel value="sales">
          <SalesReport />
        </Tabs.Panel>
        {isOwner && (
          <Tabs.Panel value="discounts">
            <DiscountsReport />
          </Tabs.Panel>
        )}
        {isOwner && (
          <Tabs.Panel value="stock">
            <StockReport />
          </Tabs.Panel>
        )}
        {isOwner && (
          <Tabs.Panel value="dead">
            <DeadStockReport />
          </Tabs.Panel>
        )}
        {isOwner && (
          <Tabs.Panel value="movements">
            <MovementsReport />
          </Tabs.Panel>
        )}
        {isOwner && (
          <Tabs.Panel value="questions">
            <QuestionsReport />
          </Tabs.Panel>
        )}
      </Tabs>
    </Stack>
  );
};
