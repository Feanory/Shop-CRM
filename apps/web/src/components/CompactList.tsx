import { Box, Divider, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import { Fragment, type ReactNode } from 'react';

export interface CompactListItem {
  key: string | number;
  title: ReactNode;
  /** Secondary text under the title. */
  details?: ReactNode;
  /** The main number, on the right. */
  value?: ReactNode;
  /** Badge or note under the value. */
  extra?: ReactNode;
  /** A button on the right; use it instead of `onClick`, not together with it. */
  action?: ReactNode;
  onClick?: () => void;
}

const Row = ({ item }: { item: CompactListItem }) => (
  <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md" py="sm">
    <Box flex={1} miw={0}>
      <Text component="div" fw={500} lh={1.35} style={{ overflowWrap: 'anywhere' }}>
        {item.title}
      </Text>
      {item.details && (
        <Text component="div" size="sm" c="dimmed" mt={2} style={{ overflowWrap: 'anywhere' }}>
          {item.details}
        </Text>
      )}
    </Box>
    {(item.value !== undefined || item.extra) && (
      <Stack gap={6} align="flex-end" ta="right" style={{ flexShrink: 0, fontVariantNumeric: 'tabular-nums' }}>
        <Text component="div" fw={600} lh={1.35}>
          {item.value}
        </Text>
        {item.extra}
      </Stack>
    )}
    {item.action}
  </Group>
);

/** Table rows as a list for small screens: what matters is visible without scrolling sideways. */
export const CompactList = ({ items }: { items: CompactListItem[] }) => (
  <Stack gap={0}>
    {items.map((item, index) => (
      <Fragment key={item.key}>
        {index > 0 && <Divider />}
        {item.onClick ? (
          <UnstyledButton onClick={item.onClick}>
            <Row item={item} />
          </UnstyledButton>
        ) : (
          <Row item={item} />
        )}
      </Fragment>
    ))}
  </Stack>
);
