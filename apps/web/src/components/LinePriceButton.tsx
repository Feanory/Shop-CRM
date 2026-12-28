import { Button, NumberInput, Popover, Stack, Text } from '@mantine/core';
import { IconPencil } from '@tabler/icons-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useFormat } from '../hooks/useFormat';
import type { CartLine } from '../types/cart';
import { lineUnitPrice } from '../utils/cart';

const MAX_UNIT_PRICE = 999999.99;

interface UnitPriceInputProps {
  unitPrice: number | undefined;
  onChange: (unitPrice: number | undefined) => void;
}

/** Keeps the text as typed ("0." on the way to "0.50"); an empty field means the automatic price. */
const UnitPriceInput = ({ unitPrice, onChange }: UnitPriceInputProps) => {
  const { t } = useTranslation();
  const [typed, setTyped] = useState<number | string>(unitPrice ?? '');

  const handleChange = (value: number | string) => {
    setTyped(value);
    onChange(value === '' ? undefined : Number(value));
  };

  return (
    <Stack gap="xs">
      <NumberInput
        label={t('pos.price.perItem')}
        w={200}
        min={0}
        max={MAX_UNIT_PRICE}
        clampBehavior="strict"
        decimalScale={2}
        allowNegative={false}
        value={typed}
        onChange={handleChange}
      />
      <Button size="xs" variant="light" disabled={typed === ''} onClick={() => handleChange('')}>
        {t('pos.price.automatic')}
      </Button>
    </Stack>
  );
};

interface LinePriceButtonProps {
  line: CartLine;
  /** Surcharge of the receipt's channel, in percent. */
  surchargePercent: number;
  onChange: (unitPrice: number | undefined) => void;
}

/** The unit price of one line, with the base price when it differs; opens a popover where another price is typed. */
export const LinePriceButton = ({ line, surchargePercent, onChange }: LinePriceButtonProps) => {
  const { t } = useTranslation();
  const { formatMoney } = useFormat();
  const price = lineUnitPrice(line, surchargePercent);
  const differs = price !== Number(line.product.retailPrice);

  return (
    <Stack gap={0} align="flex-start">
      <Popover position="bottom-start" withArrow shadow="md" trapFocus>
        <Popover.Target>
          <Button
            variant="subtle"
            color={line.unitPrice === undefined ? 'gray' : undefined}
            size="compact-sm"
            mx={-8}
            fw={500}
            rightSection={<IconPencil size={14} />}
            aria-label={t('pos.price.ofProduct', { name: line.product.name })}
          >
            {formatMoney(price)}
          </Button>
        </Popover.Target>
        <Popover.Dropdown>
          <UnitPriceInput unitPrice={line.unitPrice} onChange={onChange} />
        </Popover.Dropdown>
      </Popover>
      {differs && (
        <Text size="xs" c="dimmed">
          {t('pos.price.base', { price: formatMoney(line.product.retailPrice) })}
        </Text>
      )}
    </Stack>
  );
};
