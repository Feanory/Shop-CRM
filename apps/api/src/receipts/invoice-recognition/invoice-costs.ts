import { Prisma } from '../../generated/prisma/client.js';
import type { ParsedHeader, ParsedLine } from './recognition-response.js';

export interface InvoiceCostsInput {
  lines: ParsedLine[];
  header: ParsedHeader;
  delivery: Prisma.Decimal;
  rate: Prisma.Decimal;
}

export interface InvoiceCosts {
  unitCosts: (string | null)[];
  linesSum: string;
  expectedTotal: string;
  warnings: string[];
}

const ZERO = new Prisma.Decimal(0);

const isPositive = (value: string | null): boolean => value !== null && new Prisma.Decimal(value).gt(ZERO);

const buildWarnings = (
  header: ParsedHeader,
  linesSum: Prisma.Decimal,
  delivery: Prisma.Decimal,
  deliveryDistributed: boolean,
): string[] => {
  const warnings: string[] = [];

  if (header.subtotal !== null) {
    const subtotal = new Prisma.Decimal(header.subtotal);
    if (!subtotal.equals(linesSum)) {
      warnings.push(
        `Сума рядків $${linesSum.toFixed(2)} не збігається з підсумком накладної $${subtotal.toFixed(2)}. Можливо, якийсь скріншот пропущено`,
      );
    }
  }

  const parts: string[] = [];
  if (header.tax !== null && isPositive(header.tax)) {
    parts.push(`податок $${new Prisma.Decimal(header.tax).toFixed(2)}`);
  }
  if (header.orderDiscount !== null && isPositive(header.orderDiscount)) {
    parts.push(`знижка на замовлення $${new Prisma.Decimal(header.orderDiscount).toFixed(2)}`);
  }
  if (parts.length > 0) {
    warnings.push(`У накладній є ${parts.join(' і ')}. У ціну закупівлі вони не враховані`);
  }

  if (delivery.gt(ZERO) && !deliveryDistributed) {
    warnings.push(`Доставку $${delivery.toFixed(2)} не розподілено: немає рядків із сумою`);
  }

  return warnings;
};

export const calculateInvoiceCosts = ({ lines, header, delivery, rate }: InvoiceCostsInput): InvoiceCosts => {
  let linesSum = ZERO;
  for (const line of lines) {
    if (line.sum !== null) {
      linesSum = linesSum.plus(new Prisma.Decimal(line.sum));
    }
  }

  const deliveryDistributed = linesSum.gt(ZERO);
  const distributedDelivery = deliveryDistributed ? delivery : ZERO;

  const unitCosts = lines.map((line) => {
    if (line.quantity === null || line.quantity === 0 || line.sum === null) {
      return null;
    }
    const sum = new Prisma.Decimal(line.sum);
    let share = ZERO;
    if (deliveryDistributed) {
      share = delivery.times(sum).div(linesSum);
    }
    return sum
      .plus(share)
      .times(rate)
      .div(line.quantity)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      .toFixed(2);
  });

  const expectedTotal = linesSum
    .plus(distributedDelivery)
    .times(rate)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    unitCosts,
    linesSum: linesSum.toFixed(2),
    expectedTotal: expectedTotal.toFixed(2),
    warnings: buildWarnings(header, linesSum, delivery, deliveryDistributed),
  };
};
