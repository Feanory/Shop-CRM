import type { MovementType } from '@crm/shared';

interface MovementTypeInfo {
  label: string;
  color: string;
}

const movementTypes: Record<MovementType, MovementTypeInfo> = {
  RECEIPT: { label: 'Прихід', color: 'green' },
  SALE: { label: 'Продаж', color: 'blue' },
  WRITE_OFF: { label: 'Списання', color: 'red' },
  ADJUSTMENT: { label: 'Інвентаризація', color: 'orange' },
  RETURN: { label: 'Повернення', color: 'teal' },
};

export const movementTypeInfo = (type: MovementType): MovementTypeInfo => movementTypes[type];

/** For a Select: every movement type with its Ukrainian label. */
export const movementTypeOptions = Object.entries(movementTypes).map(([value, info]) => ({
  value,
  label: info.label,
}));

/** "+5" / "-2" for the signed quantity of a movement. */
export const formatQuantityChange = (quantity: number): string => {
  if (quantity > 0) {
    return `+${quantity}`;
  }
  return String(quantity);
};
