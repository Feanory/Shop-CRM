import { Group, Pagination, Select, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { useIsCompact } from '../hooks/useIsCompact';

export const PAGE_SIZES = [25, 50, 100, 200];

interface TablePagerProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

/** "Showing 51–100 of 1050", page buttons and a rows-per-page picker. */
export const TablePager = ({ page, pageSize, total, onPageChange, onPageSizeChange }: TablePagerProps) => {
  const { t } = useTranslation();
  const isCompact = useIsCompact();
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const first = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);

  return (
    <Group justify="space-between" gap="sm">
      <Text c="dimmed">{t('pager.showing', { first, last, total })}</Text>
      <Group gap="sm">
        <Pagination
          total={pageCount}
          value={page}
          onChange={onPageChange}
          withEdges={!isCompact}
          siblings={isCompact ? 0 : 1}
        />
        <Select
          w={135}
          aria-label={t('pager.rowsPerPage')}
          data={PAGE_SIZES.map((size) => ({ value: String(size), label: t('pager.pageSize', { size }) }))}
          value={String(pageSize)}
          onChange={(value) => onPageSizeChange(Number(value))}
          allowDeselect={false}
        />
      </Group>
    </Group>
  );
};
