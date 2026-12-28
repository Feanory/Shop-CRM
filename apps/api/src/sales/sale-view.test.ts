import { describe, expect, it } from 'vitest';
import { Prisma } from '../generated/prisma/client.js';
import { returnStatusOf, toSaleDetail, toSaleListItem } from './sale-view.js';

const D = (value: string) => new Prisma.Decimal(value);

describe('returnStatusOf', () => {
  it('AC-13: NONE when nothing is returned', () => {
    expect(
      returnStatusOf([
        { quantity: 3, returnedQuantity: 0 },
        { quantity: 2, returnedQuantity: 0 },
      ]),
    ).toBe('NONE');
  });

  it('AC-13: PARTIAL when some pieces are returned', () => {
    expect(
      returnStatusOf([
        { quantity: 3, returnedQuantity: 1 },
        { quantity: 2, returnedQuantity: 0 },
      ]),
    ).toBe('PARTIAL');
  });

  it('AC-13: PARTIAL when one line is fully returned but another is not', () => {
    expect(
      returnStatusOf([
        { quantity: 3, returnedQuantity: 3 },
        { quantity: 2, returnedQuantity: 0 },
      ]),
    ).toBe('PARTIAL');
  });

  it('AC-13: FULL when every piece of every line is returned', () => {
    expect(
      returnStatusOf([
        { quantity: 3, returnedQuantity: 3 },
        { quantity: 2, returnedQuantity: 2 },
      ]),
    ).toBe('FULL');
  });
});

describe('toSaleListItem', () => {
  it('AC-1: maps a sale row to the list contract with a money string and ISO date', () => {
    const row = {
      id: 102,
      createdAt: new Date('2026-12-01T10:40:00.000Z'),
      source: 'POS' as const,
      channel: null,
      total: D('300'),
      paymentMethod: 'CARD' as const,
      user: { name: 'Олена' },
      items: [{ quantity: 2, returnedQuantity: 0 }],
    };

    expect(toSaleListItem(row)).toEqual({
      id: 102,
      createdAt: '2026-12-01T10:40:00.000Z',
      source: 'POS',
      channel: null,
      total: '300.00',
      paymentMethod: 'CARD',
      returnStatus: 'NONE',
      sellerName: 'Олена',
    });
  });

  it('AC-19: sellerName is null for a sale without an author', () => {
    const row = {
      id: 1,
      createdAt: new Date('2026-12-01T10:40:00.000Z'),
      source: 'IMPORT' as const,
      channel: null,
      total: D('10.00'),
      paymentMethod: 'CASH' as const,
      user: null,
      items: [{ quantity: 1, returnedQuantity: 0 }],
    };

    expect(toSaleListItem(row).sellerName).toBeNull();
  });

  it('AC-13: carries the return status of the sale', () => {
    const row = {
      id: 1,
      createdAt: new Date('2026-12-01T10:40:00.000Z'),
      source: 'POS' as const,
      channel: null,
      total: D('10.00'),
      paymentMethod: 'CASH' as const,
      user: null,
      items: [{ quantity: 1, returnedQuantity: 1 }],
    };

    expect(toSaleListItem(row).returnStatus).toBe('FULL');
  });
});

describe('toSaleDetail', () => {
  const shampoo = {
    id: 501,
    productId: 7,
    quantity: 3,
    returnedQuantity: 1,
    price: D('150.00'),
    basePrice: D('140.00'),
    discount: D('10.00'),
    product: { name: 'Шампунь', sku: 'SH-01' },
  };
  const cream = {
    id: 502,
    productId: 8,
    quantity: 2,
    returnedQuantity: 0,
    price: D('150.00'),
    basePrice: D('150.00'),
    discount: D('0'),
    product: { name: 'Крем', sku: 'CR-01' },
  };

  const baseSale = {
    id: 101,
    createdAt: new Date('2026-12-01T08:15:00.000Z'),
    source: 'POS' as const,
    channel: 'HOROSHOP' as const,
    subtotal: D('750.00'),
    discount: D('10.00'),
    total: D('740.00'),
    paymentMethod: 'CARD' as const,
    fiscalStatus: 'SKIPPED' as const,
    fiscalId: null,
    customer: null,
    user: { name: 'Олена' } as { name: string } | null,
    items: [shampoo, cream],
    returns: [] as {
      id: number;
      saleId: number;
      createdAt: Date;
      total: Prisma.Decimal;
      paymentMethod: 'CARD' | 'CASH';
      fiscalStatus: 'SKIPPED';
      fiscalId: string | null;
      comment: string | null;
      user: { name: string } | null;
      items: { saleItemId: number; quantity: number; amount: Prisma.Decimal }[];
    }[],
  };

  const returnRow = (id: number, createdAt: string) => ({
    id,
    saleId: 101,
    createdAt: new Date(createdAt),
    total: D('146.67'),
    paymentMethod: 'CARD' as const,
    fiscalStatus: 'SKIPPED' as const,
    fiscalId: null,
    comment: 'Алергія',
    user: { name: 'Іван' } as { name: string } | null,
    items: [{ saleItemId: 501, quantity: 1, amount: D('146.67') }],
  });

  it('AC-3: item amount is price x quantity - discount (шампунь 440.00, крем 300.00)', () => {
    const detail = toSaleDetail(baseSale);

    expect(detail.items).toEqual([
      {
        id: 501,
        productId: 7,
        productName: 'Шампунь',
        sku: 'SH-01',
        quantity: 3,
        returnedQuantity: 1,
        price: '150.00',
        discount: '10.00',
        amount: '440.00',
      },
      {
        id: 502,
        productId: 8,
        productName: 'Крем',
        sku: 'CR-01',
        quantity: 2,
        returnedQuantity: 0,
        price: '150.00',
        discount: '0.00',
        amount: '300.00',
      },
    ]);
  });

  it('AC-2: maps the sale header with money strings and a null phone without a customer', () => {
    const detail = toSaleDetail(baseSale);

    expect(detail).toMatchObject({
      id: 101,
      channel: 'HOROSHOP',
      surcharge: '30.00',
      createdAt: '2026-12-01T08:15:00.000Z',
      source: 'POS',
      subtotal: '750.00',
      discount: '10.00',
      total: '740.00',
      paymentMethod: 'CARD',
      fiscalStatus: 'SKIPPED',
      fiscalId: null,
      customerPhone: null,
      returnStatus: 'PARTIAL',
      returnable: true,
      returns: [],
    });
  });

  it('AC-2: takes customerPhone from the customer', () => {
    const detail = toSaleDetail({ ...baseSale, customer: { phone: '+380501234567' } });

    expect(detail.customerPhone).toBe('+380501234567');
  });

  it('AC-2: returns go oldest first with saleId and items named by product', () => {
    const newer = returnRow(13, '2026-12-05T09:00:00.000Z');
    const older = returnRow(12, '2026-12-03T09:00:00.000Z');

    const detail = toSaleDetail({ ...baseSale, returns: [newer, older] });

    expect(detail.returns.map((r) => r.id)).toEqual([12, 13]);
    expect(detail.returns[0]).toEqual({
      id: 12,
      saleId: 101,
      createdAt: '2026-12-03T09:00:00.000Z',
      total: '146.67',
      paymentMethod: 'CARD',
      fiscalStatus: 'SKIPPED',
      fiscalId: null,
      comment: 'Алергія',
      userName: 'Іван',
      items: [{ saleItemId: 501, productName: 'Шампунь', quantity: 1, amount: '146.67' }],
    });
  });

  it('AC-15: returnable for a POS sale that is not fully returned', () => {
    expect(toSaleDetail(baseSale).returnable).toBe(true);
  });

  it('AC-15: not returnable when the sale is FULL, even for POS', () => {
    const full = {
      ...baseSale,
      items: [
        { ...shampoo, returnedQuantity: 3 },
        { ...cream, returnedQuantity: 2 },
      ],
    };

    const detail = toSaleDetail(full);

    expect(detail.returnStatus).toBe('FULL');
    expect(detail.returnable).toBe(false);
  });

  it('AC-15: not returnable for IMPORT sales', () => {
    expect(toSaleDetail({ ...baseSale, source: 'IMPORT' }).returnable).toBe(false);
  });

  it('AC-15: not returnable for HOROSHOP sales', () => {
    expect(toSaleDetail({ ...baseSale, source: 'HOROSHOP' }).returnable).toBe(false);
  });

  it('AC-17: sellerName is the name of the sale author', () => {
    expect(toSaleDetail(baseSale).sellerName).toBe('Олена');
  });

  it('AC-19: sellerName is null for a sale without an author', () => {
    expect(toSaleDetail({ ...baseSale, user: null }).sellerName).toBeNull();
  });

  it('AC-18: userName of a return is the name of the user who made it, sellerName stays the sale author', () => {
    const detail = toSaleDetail({ ...baseSale, returns: [returnRow(12, '2026-12-03T09:00:00.000Z')] });

    expect(detail.sellerName).toBe('Олена');
    expect(detail.returns[0].userName).toBe('Іван');
  });

  it('AC-19: userName of a return is null when the return has no author', () => {
    const detail = toSaleDetail({
      ...baseSale,
      returns: [{ ...returnRow(12, '2026-12-03T09:00:00.000Z'), user: null }],
    });

    expect(detail.returns[0].userName).toBeNull();
  });
});
