import { BadRequestException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { SalesController } from './sales.controller.js';
import type { SalesService } from './sales.service.js';

const createController = () => {
  const service = { create: vi.fn(), list: vi.fn(), get: vi.fn() };
  const controller = new SalesController(service as unknown as SalesService);
  return { service, controller };
};

describe('SalesController', () => {
  it('passes every request to the service', () => {
    const { service, controller } = createController();
    const dto = { items: [{ productId: 1, quantity: 1 }], paymentMethod: 'CARD' as const };

    controller.create(dto);
    controller.list('2026-11-01');
    controller.get(7);

    expect(service.create).toHaveBeenCalledWith(dto);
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
});
