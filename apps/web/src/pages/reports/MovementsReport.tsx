import type { MovementType } from '@crm/shared';
import { Group, LoadingOverlay, Paper, Select, Stack, Text } from '@mantine/core';
import { useState } from 'react';
import { getMovementsJournal } from '../../api/reports';
import { MovementsTable } from '../../components/MovementsTable';
import { PeriodPicker } from '../../components/PeriodPicker';
import { useLoad } from '../../hooks/useLoad';
import { movementTypeOptions } from '../../utils/movementType';
import { resolvePeriod, type PeriodPreset } from '../../utils/period';

/** Journal of stock movements (receipts, write-offs, counts...) for a period. */
export const MovementsReport = () => {
  const [preset, setPreset] = useState<PeriodPreset>('month');
  const [type, setType] = useState<MovementType | null>(null);
  const journal = useLoad(() => getMovementsJournal(resolvePeriod(preset), type), [preset, type]);
  const movements = journal.data ?? [];

  return (
    <Stack>
      <Group justify="space-between">
        <PeriodPicker value={preset} onChange={setPreset} />
        <Select
          w={220}
          aria-label="Тип операції"
          placeholder="Усі операції"
          data={movementTypeOptions}
          value={type}
          onChange={(value) => setType(value as MovementType | null)}
          clearable
        />
      </Group>
      <Paper withBorder p="md" radius="md" pos="relative" mih={160}>
        <LoadingOverlay visible={journal.loading} />
        <MovementsTable movements={movements} withProduct maxHeight="calc(100dvh - 330px)" />
        {movements.length >= 500 && (
          <Text size="sm" c="dimmed" mt="xs">
            Показано останні 500 операцій. Звузьте період або оберіть тип.
          </Text>
        )}
      </Paper>
    </Stack>
  );
};
