import { CodedException } from '../common/coded-exception.js';
import { Prisma } from '../generated/prisma/client.js';
import { allocateDiscount } from './allocate-discount.js';
import { automaticPrice } from './channel-price.js';

/** A line as the client sends it, with an optional line discount (amount or percent). */
export interface SaleLine {
  productId: number;
  quantity: number;
  /** The base price the till showed; checked against the current one. */
  basePrice?: number;
  /** Price of one unit typed by hand. */
  unitPrice?: number;
  discount?: number;
  discountPercent?: number;
}

/** The product fields needed to price a sale line. */
export interface PricedProduct {
  id: number;
  name: string;
  isActive: boolean;
  retailPrice: Prisma.Decimal;
}

/** A discount: a fixed amount or a percent of the sum, never both. */
export interface SaleDiscount {
  amount?: number;
  percent?: number;
}

export interface PricedSaleLine {
  productId: number;
  quantity: number;
  /** Price of one unit; never below the base price. */
  price: Prisma.Decimal;
  /** The product's price without the channel surcharge. */
  basePrice: Prisma.Decimal;
  /**
   * Whole discount on the line: its own discount, its share of the receipt discount,
   * and the difference when the unit price is below the base price.
   */
  discount: Prisma.Decimal;
}

export interface SaleTotals {
  subtotal: Prisma.Decimal;
  /** Sum of all line discounts. */
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
  lines: PricedSaleLine[];
}

/**
 * Rejects archived products and calculates the totals. Stock is not checked: it may go negative.
 * 1. The unit price is the typed one, or the base price with the channel surcharge.
 * 2. Each line gets its own discount, from unit price × quantity.
 * 3. The receipt discount applies to what is left, and is spread over the lines by their sum after step 2.
 * 4. A unit price below the base price is stored as the base price with the difference as a discount (ADR 0009).
 * A percent discount is rounded to kopecks (half up).
 * Uses Decimal math only: money must never go through floats.
 */
export function calculateSaleTotals(
  lines: SaleLine[],
  productsById: Map<number, PricedProduct>,
  receiptDiscount: SaleDiscount = {},
  surchargePercent: Prisma.Decimal = new Prisma.Decimal(0),
): SaleTotals {
  let subtotal = new Prisma.Decimal(0);
  const pricedLines: PricedSaleLine[] = [];
  const netAmounts: Prisma.Decimal[] = [];

  for (const line of lines) {
    const product = productsById.get(line.productId);
    if (!product) {
      throw new CodedException('PRODUCT_NOT_FOUND', { id: line.productId });
    }
    if (!product.isActive) {
      throw new CodedException('PRODUCT_ARCHIVED', { name: product.name });
    }

    const basePrice = product.retailPrice;
    if (line.basePrice !== undefined && !basePrice.eq(line.basePrice)) {
      throw new CodedException('PRICES_CHANGED');
    }
    const unitPrice =
      line.unitPrice === undefined ? automaticPrice(basePrice, surchargePercent) : new Prisma.Decimal(line.unitPrice);
    const price = Prisma.Decimal.max(unitPrice, basePrice);
    const belowBase = price.sub(unitPrice).mul(line.quantity);

    const lineSum = unitPrice.mul(line.quantity);
    const lineDiscount = discountFor(lineSum, { amount: line.discount, percent: line.discountPercent });
    if (lineDiscount.gt(lineSum)) {
      throw new CodedException('DISCOUNT_EXCEEDS_LINE', { name: product.name });
    }

    subtotal = subtotal.add(price.mul(line.quantity));
    netAmounts.push(lineSum.sub(lineDiscount));
    pricedLines.push({
      productId: line.productId,
      quantity: line.quantity,
      price,
      basePrice,
      discount: lineDiscount.add(belowBase),
    });
  }

  let netTotal = new Prisma.Decimal(0);
  for (const amount of netAmounts) {
    netTotal = netTotal.add(amount);
  }

  const receiptDiscountAmount = discountFor(netTotal, receiptDiscount);
  if (receiptDiscountAmount.gt(netTotal)) {
    throw new CodedException('DISCOUNT_EXCEEDS_SUBTOTAL');
  }

  const shares = allocateDiscount(receiptDiscountAmount, netAmounts);
  let discount = new Prisma.Decimal(0);
  pricedLines.forEach((line, index) => {
    line.discount = line.discount.add(shares[index]);
    discount = discount.add(line.discount);
  });

  return { subtotal, discount, total: subtotal.sub(discount), lines: pricedLines };
}

function discountFor(sum: Prisma.Decimal, saleDiscount: SaleDiscount): Prisma.Decimal {
  if (saleDiscount.amount !== undefined && saleDiscount.percent !== undefined) {
    throw new CodedException('DISCOUNT_AMOUNT_AND_PERCENT');
  }
  if (saleDiscount.percent !== undefined) {
    return sum.mul(saleDiscount.percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }
  return new Prisma.Decimal(saleDiscount.amount ?? 0);
}
