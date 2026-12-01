import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SalesController } from './sales.controller.js';
import type { SaleReturnsService } from './sale-returns.service.js';
import type { SalesService } from './sales.service.js';

const user = { id: 4, name: 'Олена', login: 'olena', role: 'SELLER' as const };

const createController = () => {
  const service = { create: vi.fn(), list: vi.fn(), get: vi.fn() };
  const saleReturns = { create: vi.fn() };
  const controller = new SalesController(
    service as unknown as SalesService,
    saleReturns as unknown as SaleReturnsService,
  );
  return { service, saleReturns, controller };
};

describe('SalesController', () => {
  it('passes every request to the service', () => {
    const { service, controller } = createController();
    const dto = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CARD' as const };

    controller.create(dto, user);
    controller.list('2026-11-01');
    controller.get(7);

    expect(service.create).toHaveBeenCalledWith(dto, 4);
    expect(service.list).toHaveBeenCalledWith('2026-11-01');
    expect(service.get).toHaveBeenCalledWith(7);
  });

  it('AC-1: lists today when no date is given', () => {
    const { service, controller } = createController();

    controller.list(undefined);

    expect(service.list).toHaveBeenCalledWith(undefined);
  });

  it.each(['2026-13-40', '01.12.2026', 'abc'])('AC-1: rejects date %j with 400 and does not query', (date) => {
    const { service, controller } = createController();

    expect(() => controller.list(date)).toThrow(BadRequestException);
    expect(() => controller.list(date)).toThrow('Дата має бути у форматі РРРР-ММ-ДД');
    expect(service.list).not.toHaveBeenCalled();
  });

  it('AC-11: createReturn passes the sale id and body to the returns service and returns its result', async () => {
    const { saleReturns, service, controller } = createController();
    const created = { id: 3, saleId: 7, total: '150.00', fiscalStatus: 'SKIPPED' };
    saleReturns.create.mockResolvedValue(created);
    const body = { items: [{ saleItemId: 501, quantity: 1 }], comment: 'Алергія' };

    const result = await controller.createReturn(7, body, user);

    expect(saleReturns.create).toHaveBeenCalledWith(7, body, 4);
    expect(result).toBe(created);
    expect(service.create).not.toHaveBeenCalled();
  });

  it('AC-12: createReturn passes an invalid body through untouched (the service validates it)', async () => {
    const { saleReturns, controller } = createController();
    saleReturns.create.mockResolvedValue({});
    const body = { items: [{ saleItemId: 501, quantity: 0.5 }] };

    await controller.createReturn(7, body, user);

    expect(saleReturns.create).toHaveBeenCalledWith(7, body, 4);
  });

  it('createReturn propagates service errors', async () => {
    const { saleReturns, controller } = createController();
    const error = new BadRequestException('Виберіть хоча б одну позицію');
    saleReturns.create.mockRejectedValue(error);

    await expect(controller.createReturn(7, { items: [] }, user)).rejects.toBe(error);
  });

  it('AC-17: create passes the id of the current user as the second argument', () => {
    const { service, controller } = createController();
    const dto = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CASH' as const };

    controller.create(dto, { ...user, id: 42 });

    expect(service.create).toHaveBeenCalledWith(dto, 42);
  });

  it('AC-18: createReturn passes the id of the current user as the third argument', async () => {
    const { saleReturns, controller } = createController();
    saleReturns.create.mockResolvedValue({});
    const body = { items: [{ saleItemId: 501, quantity: 1 }] };

    await controller.createReturn(7, body, { ...user, id: 43 });

    expect(saleReturns.create).toHaveBeenCalledWith(7, body, 43);
  });
});
