import { Stack, Tabs, Title } from '@mantine/core';
import { IconArrowsExchange, IconBuildingWarehouse, IconChartBar, IconDiscount, IconZzz } from '@tabler/icons-react';
import { DeadStockReport } from './reports/DeadStockReport';
import { DiscountsReport } from './reports/DiscountsReport';
import { MovementsReport } from './reports/MovementsReport';
import { SalesReport } from './reports/SalesReport';
import { StockReport } from './reports/StockReport';

/** Reports split into tabs; each tab loads its own data only when opened. */
export const ReportsPage = () => (
  <Stack>
    <Title order={2}>Звіти</Title>
    <Tabs defaultValue="sales" keepMounted={false}>
      <Tabs.List mb="md">
        <Tabs.Tab value="sales" leftSection={<IconChartBar size={18} />}>
          Продажі
        </Tabs.Tab>
        <Tabs.Tab value="discounts" leftSection={<IconDiscount size={18} />}>
          Знижки
        </Tabs.Tab>
        <Tabs.Tab value="stock" leftSection={<IconBuildingWarehouse size={18} />}>
          Склад
        </Tabs.Tab>
        <Tabs.Tab value="dead" leftSection={<IconZzz size={18} />}>
          Неліквід
        </Tabs.Tab>
        <Tabs.Tab value="movements" leftSection={<IconArrowsExchange size={18} />}>
          Рух товару
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="sales">
        <SalesReport />
      </Tabs.Panel>
      <Tabs.Panel value="discounts">
        <DiscountsReport />
      </Tabs.Panel>
      <Tabs.Panel value="stock">
        <StockReport />
      </Tabs.Panel>
      <Tabs.Panel value="dead">
        <DeadStockReport />
      </Tabs.Panel>
      <Tabs.Panel value="movements">
        <MovementsReport />
      </Tabs.Panel>
    </Tabs>
  </Stack>
);
