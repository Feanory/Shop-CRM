import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';

/**
 * Seam: the DB transaction lives in a method `saveReturn(saleId, request): Promise<{ id: number }>`
 * (the transaction itself is covered by sale-returns.int.test.ts). Here it is stubbed, and only the
 * fiscalization after commit is tested: create() must call fiscalizeReturn({ id }) and then store the result with
 * prisma.saleReturn.update({ where: { id }, data: { fiscalStatus, fiscalId? }, include: ... }).
 */
describe('SaleReturnsService fiscalization', () => {
  const RETURN_ID = 77;

  let update: ReturnType<typeof vi.fn>;
  let fiscalizeReturn: ReturnType<typeof vi.fn>;
  let service: SaleReturnsService;
  let saveReturn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    update = vi.fn().mockImplementation(({ where, data }: { where: { id: number }; data: Record<string, unknown> }) =>
      Promise.resolve({
        id: where.id,
        saleId: 5,
        total: '10.00',
        paymentMethod: 'CARD',
        comment: null,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        fiscalId: null,
        ...data,
        items: [],
      }),
    );
    fiscalizeReturn = vi.fn();
    const prisma = { saleReturn: { update } } as unknown as PrismaService;
    service = new SaleReturnsService(prisma, { fiscalizeReturn } as unknown as FiscalService);
    saveReturn = vi.fn().mockResolvedValue({ id: RETURN_ID });
    (service as unknown as { saveReturn: unknown }).saveReturn = saveReturn;
  });

  const body = { items: [{ saleItemId: 1, quantity: 1 }] };

  it('AC-19: stores SKIPPED when Checkbox is not configured', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });

    const result = await service.create(5, body);

    expect(saveReturn).toHaveBeenCalledWith(5, expect.objectContaining({ items: [{ saleItemId: 1, quantity: 1 }] }));
    expect(fiscalizeReturn).toHaveBeenCalledWith({ id: RETURN_ID });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: RETURN_ID },
        data: expect.objectContaining({ fiscalStatus: 'SKIPPED', fiscalId: null }),
      }),
    );
    expect(result.fiscalStatus).toBe('SKIPPED');
  });

  it('stores FISCALIZED with the fiscal id on success', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'FISCALIZED', fiscalId: 'abc-1' });

    const result = await service.create(5, body);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ fiscalStatus: 'FISCALIZED', fiscalId: 'abc-1' }) }),
    );
    expect(result.fiscalStatus).toBe('FISCALIZED');
  });

  it('AC-20: when fiscalizeReturn throws, the return is marked FAILED and still returned, not thrown', async () => {
    fiscalizeReturn.mockRejectedValue(new Error('PRRO down'));

    const result = await service.create(5, body);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: RETURN_ID },
        data: expect.objectContaining({ fiscalStatus: 'FAILED' }),
      }),
    );
    expect(result.fiscalStatus).toBe('FAILED');
    expect(result.id).toBe(RETURN_ID);
  });

  it('does not fiscalize when the transaction fails', async () => {
    saveReturn.mockRejectedValue(new Error('rolled back'));

    await expect(service.create(5, body)).rejects.toThrow('rolled back');

    expect(fiscalizeReturn).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('validates the request shape before touching the DB or fiscalization', async () => {
    await expect(service.create(5, { items: [] })).rejects.toThrow('Виберіть хоча б одну позицію');

    expect(saveReturn).not.toHaveBeenCalled();
    expect(fiscalizeReturn).not.toHaveBeenCalled();
  });
});
