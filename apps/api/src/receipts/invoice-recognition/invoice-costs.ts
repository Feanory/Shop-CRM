import type { InvoiceWarning } from '@crm/shared';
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
  warnings: InvoiceWarning[];
}

const ZERO = new Prisma.Decimal(0);

const isPositive = (value: string | null): boolean => value !== null && new Prisma.Decimal(value).gt(ZERO);

const buildWarnings = (
  header: ParsedHeader,
  linesSum: Prisma.Decimal,
  delivery: Prisma.Decimal,
  deliveryDistributed: boolean,
): InvoiceWarning[] => {
  const warnings: InvoiceWarning[] = [];

  if (header.subtotal !== null) {
    const subtotal = new Prisma.Decimal(header.subtotal);
    if (!subtotal.equals(linesSum)) {
      warnings.push({
        code: 'SUBTOTAL_MISMATCH',
        params: { linesSum: linesSum.toFixed(2), subtotal: subtotal.toFixed(2) },
      });
    }
  }

  let tax: string | null = null;
  let orderDiscount: string | null = null;
  if (header.tax !== null && isPositive(header.tax)) {
    tax = new Prisma.Decimal(header.tax).toFixed(2);
  }
  if (header.orderDiscount !== null && isPositive(header.orderDiscount)) {
    orderDiscount = new Prisma.Decimal(header.orderDiscount).toFixed(2);
  }
  if (tax !== null || orderDiscount !== null) {
    warnings.push({ code: 'EXTRAS_NOT_INCLUDED', params: { tax, orderDiscount } });
  }

  if (delivery.gt(ZERO) && !deliveryDistributed) {
    warnings.push({ code: 'DELIVERY_NOT_DISTRIBUTED', params: { delivery: delivery.toFixed(2) } });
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
    return sum.plus(share).times(rate).div(line.quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP).toFixed(2);
  });

  const expectedTotal = linesSum.plus(distributedDelivery).times(rate).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  return {
    unitCosts,
    linesSum: linesSum.toFixed(2),
    expectedTotal: expectedTotal.toFixed(2),
    warnings: buildWarnings(header, linesSum, delivery, deliveryDistributed),
  };
};
