import { Logger } from '@nestjs/common';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { FiscalService } from '../sales/fiscal.service.js';
import { ChannelSurchargeService } from '../sales/channel-surcharge.service.js';
import { SalesService } from '../sales/sales.service.js';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { createTestPrisma, truncateAllTables } from '../test/test-database.js';

describe('error tracking with PostgreSQL', () => {
  let prisma: PrismaService;
  let reporter: FakeReporter;
  let fiscalize: ReturnType<typeof vi.fn>;
  let service: SalesService;

  beforeAll(async () => {
    prisma = createTestPrisma();
    await prisma.$connect();
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  beforeEach(async () => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    await truncateAllTables(prisma);
    reporter = createFakeReporter();
    fiscalize = vi.fn();
    service = new SalesService(
      prisma,
      { fiscalize } as unknown as FiscalService,
      asReporter(reporter),
      new ChannelSurchargeService(prisma),
    );
  });

  it('AC-3: a failed fiscalization after a real sale gives one warning with the receipt number, and the sale is saved as FAILED', async () => {
    const soap = await prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock: 5 },
    });
    const failure = new Error('PRRO timeout');
    fiscalize.mockRejectedValue(failure);

    const sale = await service.create({ items: [{ productId: soap.id, quantity: 2 }], paymentMethod: 'CASH' }, null);

    expect(reporter.warn).toHaveBeenCalledTimes(1);
    expect(reporter.warn).toHaveBeenCalledWith('Fiscalization failed', failure, {
      kind: 'sale',
      number: String(sale.id),
    });
    expect(reporter.report).not.toHaveBeenCalled();

    const saved = await prisma.sale.findUniqueOrThrow({ where: { id: sale.id } });
    expect(saved.fiscalStatus).toBe('FAILED');
    expect(saved.total.toFixed(2)).toBe('100.00');
    const product = await prisma.product.findUniqueOrThrow({ where: { id: soap.id } });
    expect(product.stock).toBe(3);
  });

  it('AC-4: a sale with SKIPPED fiscalization sends no event', async () => {
    const soap = await prisma.product.create({
      data: { sku: 'SOAP-1', name: 'Soap', retailPrice: '50.00', purchasePrice: '30.00', stock: 5 },
    });
    fiscalize.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });

    await service.create({ items: [{ productId: soap.id, quantity: 1 }], paymentMethod: 'CARD' }, null);

    expect(reporter.warn).not.toHaveBeenCalled();
    expect(reporter.report).not.toHaveBeenCalled();
  });
});
