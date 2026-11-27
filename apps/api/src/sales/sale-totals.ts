import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';

export interface SaleLine {
  productId: number;
  quantity: number;
}

/** The product fields needed to price a sale line. */
export interface PricedProduct {
  id: number;
  name: string;
  stock: number;
  retailPrice: Prisma.Decimal;
}

/** A receipt discount: a fixed amount or a percent of the subtotal, never both. */
export interface SaleDiscount {
  amount?: number;
  percent?: number;
}

export interface SaleTotals {
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
}

/**
 * Checks stock for every line and calculates subtotal, discount and total.
 * A percent discount is rounded to kopecks (half up).
 * Uses Decimal math only: money must never go through floats.
 */
export function calculateSaleTotals(
  lines: SaleLine[],
  productsById: Map<number, PricedProduct>,
  saleDiscount: SaleDiscount = {},
): SaleTotals {
  let subtotal = new Prisma.Decimal(0);

  for (const line of lines) {
    const product = productsById.get(line.productId);
    if (!product) {
      throw new NotFoundException(`Product ${line.productId} not found`);
    }
    if (product.stock < line.quantity) {
      throw new BadRequestException(`Not enough stock for "${product.name}": ${product.stock} left`);
    }
    subtotal = subtotal.add(product.retailPrice.mul(line.quantity));
  }

  const discount = discountFor(subtotal, saleDiscount);
  if (discount.gt(subtotal)) {
    throw new BadRequestException('Discount exceeds subtotal');
  }

  return { subtotal, discount, total: subtotal.sub(discount) };
}

function discountFor(subtotal: Prisma.Decimal, saleDiscount: SaleDiscount): Prisma.Decimal {
  if (saleDiscount.amount !== undefined && saleDiscount.percent !== undefined) {
    throw new BadRequestException('Send either a discount amount or a discount percent, not both');
  }
  if (saleDiscount.percent !== undefined) {
    return subtotal.mul(saleDiscount.percent).div(100).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  }
  return new Prisma.Decimal(saleDiscount.amount ?? 0);
}
