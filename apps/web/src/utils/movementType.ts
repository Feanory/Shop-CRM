import type { Language, MovementType } from '@crm/shared';
import { i18n } from '../i18n';

interface MovementTypeInfo {
  label: string;
  color: string;
}

const movementColors: Record<MovementType, string> = {
  RECEIPT: 'green',
  SALE: 'blue',
  WRITE_OFF: 'red',
  ADJUSTMENT: 'orange',
  RETURN: 'teal',
};

const movementTypeKeys = Object.keys(movementColors) as MovementType[];

export const movementTypeInfo = (type: MovementType, language: Language): MovementTypeInfo => ({
  label: i18n.getFixedT(language)(`movementType.${type}`),
  color: movementColors[type],
});

/** For a Select: every movement type with its label in the given language. */
export const movementTypeOptions = (language: Language) =>
  movementTypeKeys.map((value) => ({
    value,
    label: movementTypeInfo(value, language).label,
  }));

/** "+5" / "-2" for the signed quantity of a movement. */
export const formatQuantityChange = (quantity: number): string => {
  if (quantity > 0) {
    return `+${quantity}`;
  }
  return String(quantity);
};
