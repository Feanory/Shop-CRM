import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { allocateDiscount } from './allocate-discount.js';

/** A line as the client sends it, with an optional line discount (amount or percent). */
export interface SaleLine {
  productId: number;
  quantity: number;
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
  price: Prisma.Decimal;
  /** Whole discount on the line: its own discount plus its share of the receipt discount. */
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
 * 1. Each line gets its own discount, from price × quantity.
 * 2. The receipt discount applies to what is left, and is spread over the lines by their sum after step 1.
 * A percent discount is rounded to kopecks (half up).
 * Uses Decimal math only: money must never go through floats.
 */
export function calculateSaleTotals(
  lines: SaleLine[],
  productsById: Map<number, PricedProduct>,
  receiptDiscount: SaleDiscount = {},
): SaleTotals {
  let subtotal = new Prisma.Decimal(0);
  const pricedLines: PricedSaleLine[] = [];
  const netAmounts: Prisma.Decimal[] = [];

  for (const line of lines) {
    const product = productsById.get(line.productId);
    if (!product) {
      throw new NotFoundException(`Product ${line.productId} not found`);
    }
    if (!product.isActive) {
      throw new BadRequestException(`Товар «${product.name}» в архіві`);
    }

    const lineSum = product.retailPrice.mul(line.quantity);
    const lineDiscount = discountFor(lineSum, { amount: line.discount, percent: line.discountPercent });
    if (lineDiscount.gt(lineSum)) {
      throw new BadRequestException(`Discount exceeds the sum for "${product.name}"`);
    }

    subtotal = subtotal.add(lineSum);
    netAmounts.push(lineSum.sub(lineDiscount));
    pricedLines.push({
      productId: line.productId,
      quantity: line.quantity,
      price: product.retailPrice,
      discount: lineDiscount,
    });
  }

  let netTotal = new Prisma.Decimal(0);
  for (const amount of netAmounts) {
    netTotal = netTotal.add(amount);
  }

  const receiptDiscountAmount = discountFor(netTotal, receiptDiscount);
  if (receiptDiscountAmount.gt(netTotal)) {
    throw new BadRequestException('Discount exceeds subtotal');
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
    throw new BadRequestException('Send either a discount amount or a discount percent, not both');
  }
  if (saleDiscount.percent !== undefined) {
    return sum.mul(saleDiscount.percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }
  return new Prisma.Decimal(saleDiscount.amount ?? 0);
}
