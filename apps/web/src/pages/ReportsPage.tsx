import { Stack, Tabs, Title } from '@mantine/core';
import {
  IconArrowsExchange,
  IconBuildingWarehouse,
  IconChartBar,
  IconDiscount,
  IconMessageQuestion,
  IconZzz,
} from '@tabler/icons-react';
import { useTranslation } from 'react-i18next';
import { useCurrentUser } from '../auth/CurrentUserContext';
import { useIsCompact } from '../hooks/useIsCompact';
import { DeadStockReport } from './reports/DeadStockReport';
import { DiscountsReport } from './reports/DiscountsReport';
import { MovementsReport } from './reports/MovementsReport';
import { QuestionsReport } from './reports/QuestionsReport';
import { SalesReport } from './reports/SalesReport';
import { StockReport } from './reports/StockReport';
import { COMPACT_TABS } from '../theme';

/** Reports split into tabs; each tab loads its own data only when opened. Sellers only get the sales tab. */
export const ReportsPage = () => {
  const { t } = useTranslation();
  const isCompact = useIsCompact();
  const isOwner = useCurrentUser().role === 'OWNER';

  return (
    <Stack>
      <Title order={2}>{t('reports.title')}</Title>
      <Tabs defaultValue="sales" keepMounted={false} styles={isCompact ? COMPACT_TABS : undefined}>
        <Tabs.List mb="md">
          <Tabs.Tab value="sales" leftSection={<IconChartBar size={18} />}>
            {t('reports.tabSales')}
          </Tabs.Tab>
          {isOwner && (
            <Tabs.Tab value="discounts" leftSection={<IconDiscount size={18} />}>
              {t('reports.tabDiscounts')}
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="stock" leftSection={<IconBuildingWarehouse size={18} />}>
              {t('reports.tabStock')}
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="dead" leftSection={<IconZzz size={18} />}>
              {t('reports.tabDead')}
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="movements" leftSection={<IconArrowsExchange size={18} />}>
              {t('reports.tabMovements')}
            </Tabs.Tab>
          )}
          {isOwner && (
            <Tabs.Tab value="questions" leftSection={<IconMessageQuestion size={18} />}>
              {t('reports.tabQuestions')}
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
