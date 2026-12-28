import { Prisma } from '../generated/prisma/client.js';
import type {
  FiscalStatus,
  PaymentMethod,
  ReturnStatus,
  SaleDetail,
  SaleListItem,
  SalesChannel,
  SaleSource,
} from '@crm/shared';
import { lineAmount } from './return-amount.js';

export function returnStatusOf(items: { quantity: number; returnedQuantity: number }[]): ReturnStatus {
  let returnedTotal = 0;
  let allReturned = true;
  for (const item of items) {
    returnedTotal += item.returnedQuantity;
    if (item.returnedQuantity < item.quantity) {
      allReturned = false;
    }
  }
  if (returnedTotal === 0) return 'NONE';
  if (allReturned) return 'FULL';
  return 'PARTIAL';
}

export interface SaleListRow {
  id: number;
  createdAt: Date;
  source: SaleSource;
  channel: SalesChannel | null;
  total: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  items: { quantity: number; returnedQuantity: number }[];
  user: { name: string } | null;
}

export function toSaleListItem(sale: SaleListRow): SaleListItem {
  return {
    id: sale.id,
    createdAt: sale.createdAt.toISOString(),
    source: sale.source,
    channel: sale.channel,
    total: sale.total.toFixed(2),
    paymentMethod: sale.paymentMethod,
    returnStatus: returnStatusOf(sale.items),
    sellerName: sale.user ? sale.user.name : null,
  };
}

export interface SaleDetailRow {
  id: number;
  createdAt: Date;
  source: SaleSource;
  channel: SalesChannel | null;
  subtotal: Prisma.Decimal;
  discount: Prisma.Decimal;
  total: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  fiscalStatus: FiscalStatus;
  fiscalId: string | null;
  customer: { phone: string } | null;
  user: { name: string } | null;
  items: {
    id: number;
    productId: number;
    quantity: number;
    returnedQuantity: number;
    price: Prisma.Decimal;
    basePrice: Prisma.Decimal;
    discount: Prisma.Decimal;
    product: { name: string; sku: string };
  }[];
  returns: {
    id: number;
    saleId: number;
    createdAt: Date;
    total: Prisma.Decimal;
    paymentMethod: PaymentMethod;
    fiscalStatus: FiscalStatus;
    fiscalId: string | null;
    comment: string | null;
    user: { name: string } | null;
    items: { saleItemId: number; quantity: number; amount: Prisma.Decimal }[];
  }[];
}

function surchargeOf(items: SaleDetailRow['items']): Prisma.Decimal {
  let surcharge = new Prisma.Decimal(0);
  for (const item of items) {
    surcharge = surcharge.add(item.price.sub(item.basePrice).mul(item.quantity));
  }
  return surcharge;
}

export function toSaleDetail(sale: SaleDetailRow): SaleDetail {
  const returnStatus = returnStatusOf(sale.items);
  const productNameByItemId = new Map(sale.items.map((item) => [item.id, item.product.name]));
  const returnsOldestFirst = [...sale.returns].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

  return {
    id: sale.id,
    createdAt: sale.createdAt.toISOString(),
    source: sale.source,
    channel: sale.channel,
    surcharge: surchargeOf(sale.items).toFixed(2),
    subtotal: sale.subtotal.toFixed(2),
    discount: sale.discount.toFixed(2),
    total: sale.total.toFixed(2),
    paymentMethod: sale.paymentMethod,
    fiscalStatus: sale.fiscalStatus,
    fiscalId: sale.fiscalId,
    customerPhone: sale.customer ? sale.customer.phone : null,
    returnStatus,
    returnable: sale.source === 'POS' && returnStatus !== 'FULL',
    sellerName: sale.user ? sale.user.name : null,
    items: sale.items.map((item) => ({
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      sku: item.product.sku,
      quantity: item.quantity,
      returnedQuantity: item.returnedQuantity,
      price: item.price.toFixed(2),
      discount: item.discount.toFixed(2),
      amount: lineAmount(item.price, item.quantity, item.discount).toFixed(2),
    })),
    returns: returnsOldestFirst.map((saleReturn) => ({
      id: saleReturn.id,
      saleId: saleReturn.saleId,
      createdAt: saleReturn.createdAt.toISOString(),
      total: saleReturn.total.toFixed(2),
      paymentMethod: saleReturn.paymentMethod,
      fiscalStatus: saleReturn.fiscalStatus,
      fiscalId: saleReturn.fiscalId,
      comment: saleReturn.comment,
      userName: saleReturn.user ? saleReturn.user.name : null,
      items: saleReturn.items.map((item) => ({
        saleItemId: item.saleItemId,
        productName: productNameByItemId.get(item.saleItemId) ?? '',
        quantity: item.quantity,
        amount: item.amount.toFixed(2),
      })),
    })),
  };
}
