import type { Prisma } from '../../generated/prisma/client.js';

export const buildRecognitionNote = (rate: Prisma.Decimal, delivery: Prisma.Decimal): string => {
  const rateDecimals = Math.max(2, rate.decimalPlaces());
  const rateText = rate.toFixed(rateDecimals).replace('.', ',');
  return `Розпізнано: курс ${rateText}, доставка $${delivery.toFixed(2)}`;
};
