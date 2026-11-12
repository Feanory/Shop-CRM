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

export interface SaleTotals {
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
}

/**
 * Checks stock for every line and calculates subtotal, discount and total.
 * Uses Decimal math only: money must never go through floats.
 */
export function calculateSaleTotals(
  lines: SaleLine[],
  productsById: Map<number, PricedProduct>,
  discountAmount = 0,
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

  const discount = new Prisma.Decimal(discountAmount);
  if (discount.gt(subtotal)) {
    throw new BadRequestException('Discount exceeds subtotal');
  }

  return { subtotal, discount, total: subtotal.sub(discount) };
}
