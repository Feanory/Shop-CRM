import type { SalesChannel } from '@crm/shared';
import { Button, Group, SegmentedControl, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import type { SurchargeStatus } from '../hooks/useCartRefresh';
import { SurchargeButton } from './SurchargeButton';

interface ChannelBarProps {
  channel: SalesChannel;
  onChannelChange: (channel: SalesChannel) => void;
  surchargeStatus: SurchargeStatus;
  surchargePercent: number | null;
  /** Saves the percent for everyone; resolves to false when it was not saved. */
  onSaveSurcharge: (percent: number) => Promise<boolean>;
  onRetry: () => void;
  /** True while a payment is being sent. */
  disabled: boolean;
}

/** Where the receipt is sold, and the Horoshop surcharge. Horoshop cannot be picked until its percent is known. */
export const ChannelBar = ({
  channel,
  onChannelChange,
  surchargeStatus,
  surchargePercent,
  onSaveSurcharge,
  onRetry,
  disabled,
}: ChannelBarProps) => {
  const { t } = useTranslation();
  const ready = surchargeStatus === 'ready' && surchargePercent !== null;

  return (
    <Group gap="sm">
      <SegmentedControl
        aria-label={t('pos.channel.label')}
        data={[
          { value: 'INSTAGRAM', label: t('salesChannel.INSTAGRAM') },
          { value: 'HOROSHOP', label: t('salesChannel.HOROSHOP'), disabled: !ready },
        ]}
        value={channel}
        onChange={(value) => onChannelChange(value as SalesChannel)}
        disabled={disabled}
      />
      {ready && <SurchargeButton percent={surchargePercent} onSave={onSaveSurcharge} disabled={disabled} />}
      {surchargeStatus === 'failed' && (
        <Group gap="xs">
          <Text size="sm" c="red.8">
            {t('pos.channel.loadFailed')}
          </Text>
          <Button size="compact-sm" variant="light" onClick={onRetry} disabled={disabled}>
            {t('pos.channel.retry')}
          </Button>
        </Group>
      )}
    </Group>
  );
};
