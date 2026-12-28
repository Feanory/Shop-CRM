import { Button, Group, NumberInput, Popover } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';

interface SurchargeButtonProps {
  percent: number;
  /** Resolves to false when it was not saved; the form then stays open. */
  onSave: (percent: number) => Promise<boolean>;
  disabled: boolean;
}

/** Shows the Horoshop surcharge; opens a small form that changes it for everyone. */
export const SurchargeButton = ({ percent, onSave, disabled }: SurchargeButtonProps) => {
  const { t } = useTranslation();
  const { formatDiscount } = useFormat();
  const [opened, setOpened] = useState(false);
  const [typed, setTyped] = useState<number | string>(percent);
  const [saving, setSaving] = useState(false);

  const handleOpenChange = (open: boolean) => {
    setTyped(percent);
    setOpened(open);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (typed === '') {
      return;
    }
    setSaving(true);
    const saved = await onSave(Number(typed));
    setSaving(false);
    if (saved) {
      setOpened(false);
    }
  };

  return (
    <Popover opened={opened} onChange={handleOpenChange} position="bottom-start" withArrow shadow="md" trapFocus>
      <Popover.Target>
        <Button
          variant="default"
          size="sm"
          rightSection={<IconPencil size={14} />}
          disabled={disabled}
          onClick={() => handleOpenChange(!opened)}
        >
          {t('pos.channel.surcharge', { percent: formatDiscount({ mode: 'percent', value: percent }) })}
        </Button>
      </Popover.Target>
      <Popover.Dropdown>
        <form onSubmit={handleSubmit}>
          <Group gap="xs" align="flex-end" wrap="nowrap">
            <NumberInput
              label={t('pos.channel.surchargeLabel')}
              w={180}
              min={0}
              max={100}
              clampBehavior="strict"
              decimalScale={2}
              allowNegative={false}
              value={typed}
              onChange={setTyped}
            />
            <Button type="submit" loading={saving} disabled={typed === ''}>
              {t('pos.channel.save')}
            </Button>
          </Group>
        </form>
      </Popover.Dropdown>
    </Popover>
  );
};
