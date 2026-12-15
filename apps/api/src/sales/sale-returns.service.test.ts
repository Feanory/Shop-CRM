import { Logger } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../prisma/prisma.service.js';
import type { FiscalService } from './fiscal.service.js';
import { SaleReturnsService } from './sale-returns.service.js';
import { asReporter, createFakeReporter, type FakeReporter } from '../test/fake-reporter.js';
import { expectCoded } from '../test/expect-coded.js';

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
  let reporter: FakeReporter;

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
    reporter = createFakeReporter();
    service = new SaleReturnsService(prisma, { fiscalizeReturn } as unknown as FiscalService, asReporter(reporter));
    saveReturn = vi.fn().mockResolvedValue({ id: RETURN_ID });
    (service as unknown as { saveReturn: unknown }).saveReturn = saveReturn;
  });

  const body = { items: [{ saleItemId: 1, quantity: 1 }] };

  it('AC-19: stores SKIPPED when Checkbox is not configured', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });

    const result = await service.create(5, body, 4);

    expect(saveReturn).toHaveBeenCalledWith(5, expect.objectContaining({ items: [{ saleItemId: 1, quantity: 1 }] }), 4);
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

    const result = await service.create(5, body, 4);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ fiscalStatus: 'FISCALIZED', fiscalId: 'abc-1' }) }),
    );
    expect(result.fiscalStatus).toBe('FISCALIZED');
  });

  it('AC-20: when fiscalizeReturn throws, the return is marked FAILED and still returned, not thrown', async () => {
    fiscalizeReturn.mockRejectedValue(new Error('PRRO down'));

    const result = await service.create(5, body, 4);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: RETURN_ID },
        data: expect.objectContaining({ fiscalStatus: 'FAILED' }),
      }),
    );
    expect(result.fiscalStatus).toBe('FAILED');
    expect(result.id).toBe(RETURN_ID);
  });

  it('AC-3: a failed return fiscalization sends one warning with the error, kind return and the return number', async () => {
    const failure = new Error('PRRO down');
    fiscalizeReturn.mockRejectedValue(failure);

    const result = await service.create(5, body, 4);

    expect(result.fiscalStatus).toBe('FAILED');
    expect(reporter.warn).toHaveBeenCalledTimes(1);
    expect(reporter.warn).toHaveBeenCalledWith('Fiscalization failed', failure, {
      kind: 'return',
      number: String(RETURN_ID),
    });
    expect(reporter.report).not.toHaveBeenCalled();
  });

  it('AC-3a: sale and return warnings share the same message, so they group into one problem', async () => {
    fiscalizeReturn.mockRejectedValue(new Error('PRRO down'));

    await service.create(5, body, 4);

    expect(reporter.warn.mock.calls[0][0]).toBe('Fiscalization failed');
  });

  it('AC-4: SKIPPED and success send no event', async () => {
    fiscalizeReturn.mockResolvedValueOnce({ status: 'SKIPPED', fiscalId: null });
    await service.create(5, body, 4);
    fiscalizeReturn.mockResolvedValueOnce({ status: 'FISCALIZED', fiscalId: 'abc-1' });
    await service.create(5, body, 4);

    expect(reporter.warn).not.toHaveBeenCalled();
    expect(reporter.report).not.toHaveBeenCalled();
  });

  it('does not fiscalize when the transaction fails', async () => {
    saveReturn.mockRejectedValue(new Error('rolled back'));

    await expect(service.create(5, body, 4)).rejects.toThrow('rolled back');

    expect(fiscalizeReturn).not.toHaveBeenCalled();
    expect(update).not.toHaveBeenCalled();
  });

  it('validates the request shape before touching the DB or fiscalization', async () => {
    await expectCoded(() => service.create(5, { items: [] }, 4), 'RETURN_NO_ITEMS');

    expect(saveReturn).not.toHaveBeenCalled();
    expect(fiscalizeReturn).not.toHaveBeenCalled();
  });

  it('AC-18: passes the id of the current user to the transaction', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });

    await service.create(5, body, 9);

    expect(saveReturn).toHaveBeenCalledWith(5, expect.anything(), 9);
  });

  it('AC-18: the returned return carries userName, loaded with include user { select: { name } }', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });
    update.mockImplementation(({ where, data }: { where: { id: number }; data: Record<string, unknown> }) =>
      Promise.resolve({
        id: where.id,
        saleId: 5,
        total: '10.00',
        paymentMethod: 'CARD',
        comment: null,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        fiscalId: null,
        ...data,
        user: { name: 'Іван' },
        items: [],
      }),
    );

    const result = await service.create(5, body, 9);

    expect(update.mock.calls[0][0].include.user).toEqual({ select: { name: true } });
    expect(result.userName).toBe('Іван');
  });

  it('AC-19: userName is null when the return has no author', async () => {
    fiscalizeReturn.mockResolvedValue({ status: 'SKIPPED', fiscalId: null });
    update.mockImplementation(({ where }: { where: { id: number } }) =>
      Promise.resolve({
        id: where.id,
        saleId: 5,
        total: '10.00',
        paymentMethod: 'CARD',
        comment: null,
        createdAt: new Date('2026-12-01T10:00:00Z'),
        fiscalStatus: 'SKIPPED',
        fiscalId: null,
        user: null,
        items: [],
      }),
    );

    const result = await service.create(5, body, 9);

    expect(result.userName).toBeNull();
  });
});
