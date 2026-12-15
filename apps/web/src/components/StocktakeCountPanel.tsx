import type { Product, StocktakeItem } from '@crm/shared';
import { Alert, Group, Paper, Progress, SegmentedControl, Stack, Text } from '@mantine/core';
import { IconInfoCircle } from '@tabler/icons-react';
import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { countProgress, filterLines, type CountFilter } from '../utils/stocktake';
import { BarcodeForm } from './BarcodeForm';
import { ProductPicker } from './ProductPicker';
import { StocktakeCountTable } from './StocktakeCountTable';

interface StocktakeCountPanelProps {
  items: StocktakeItem[];
  /** The line changed last, to confirm a scan. */
  lastCounted: StocktakeItem | null;
  onScan: (barcode: string) => void;
  search: string;
  onSearchChange: (search: string) => void;
  searchResults: Product[];
  searchLoading?: boolean;
  /** A product picked by name: counts as one scanned unit. */
  onPick: (product: Product) => void;
  onSetCount: (productId: number, counted: number | null) => void;
  onRemoveLine: (productId: number) => void;
}

const emptyKeys = {
  uncounted: 'stocktakes.emptyUncounted',
  counted: 'stocktakes.emptyCounted',
  all: 'stocktakes.emptyAll',
} as const;

/** Step 1 of a stocktake: scan or type the amounts. */
export const StocktakeCountPanel = ({
  items,
  lastCounted,
  onScan,
  search,
  onSearchChange,
  searchResults,
  searchLoading = false,
  onPick,
  onSetCount,
  onRemoveLine,
}: StocktakeCountPanelProps) => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CountFilter>('all');
  const progress = countProgress(items);

  const handlePick = (product: Product) => {
    onPick(product);
    onSearchChange('');
  };

  return (
    <Stack>
      <Alert variant="light" color="blue" icon={<IconInfoCircle />} title={t('stocktakes.countHowTitle')}>
        {t('stocktakes.countHowText')}
      </Alert>

      <BarcodeForm onScan={onScan} />
      <ProductPicker
        search={search}
        onSearchChange={onSearchChange}
        results={searchResults}
        loading={searchLoading}
        onPick={handlePick}
        hideStock
      />

      {lastCounted && (
        <Paper withBorder p="sm" radius="md" bg="var(--mantine-color-green-light)">
          <Text size="lg">
            {lastCounted.product.name}: <b>{t('stocktakes.pcsCount', { quantity: lastCounted.counted ?? 0 })}</b>
          </Text>
        </Paper>
      )}

      <Stack gap={4}>
        <Group justify="space-between">
          <Text size="sm">
            <Trans
              i18nKey="stocktakes.progressLine"
              values={{ counted: progress.counted, total: progress.total }}
              components={{ b: <b /> }}
            />
          </Text>
          <Text size="sm" c="dimmed">
            {progress.percent}%
          </Text>
        </Group>
        <Progress value={progress.percent} />
      </Stack>

      <SegmentedControl
        value={filter}
        onChange={(value) => setFilter(value as CountFilter)}
        data={[
          { value: 'all', label: t('stocktakes.filterAll', { count: progress.total }) },
          { value: 'uncounted', label: t('stocktakes.filterUncounted', { count: progress.total - progress.counted }) },
          { value: 'counted', label: t('stocktakes.filterCounted', { count: progress.counted }) },
        ]}
      />

      <StocktakeCountTable
        items={filterLines(items, filter)}
        onSetCount={onSetCount}
        onRemoveLine={onRemoveLine}
        emptyText={t(emptyKeys[filter])}
      />
    </Stack>
  );
};
