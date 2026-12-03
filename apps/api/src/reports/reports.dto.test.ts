import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import {
  DeadStockQueryDto,
  GroupedPeriodQueryDto,
  GroupQueryDto,
  MovementsQueryDto,
  OrderListQueryDto,
} from './reports.dto.js';

function invalidFields(dtoClass: new () => object, query: object): string[] {
  return validateSync(plainToInstance(dtoClass, query)).map((error) => error.property);
}

describe('report query DTOs', () => {
  it('accept an empty query', () => {
    expect(invalidFields(GroupedPeriodQueryDto, {})).toEqual([]);
    expect(invalidFields(MovementsQueryDto, {})).toEqual([]);
    expect(invalidFields(DeadStockQueryDto, {})).toEqual([]);
  });

  it('allow grouping only by brand or category', () => {
    expect(invalidFields(GroupQueryDto, { groupBy: 'category' })).toEqual([]);
    expect(invalidFields(GroupQueryDto, { groupBy: 'name; DROP TABLE' })).toEqual(['groupBy']);
  });

  it('validate dates and movement types', () => {
    expect(invalidFields(MovementsQueryDto, { from: '2026-11-01T00:00:00.000Z', type: 'WRITE_OFF' })).toEqual([]);
    expect(invalidFields(MovementsQueryDto, { from: 'yesterday', type: 'THEFT' }).sort()).toEqual(['from', 'type']);
  });

  it('parse days from the query string', () => {
    const query = plainToInstance(DeadStockQueryDto, { days: '60' });

    expect(query.days).toBe(60);
    expect(invalidFields(DeadStockQueryDto, { days: '0' })).toEqual(['days']);
  });
});

describe('OrderListQueryDto', () => {
  it('accepts an empty query and parses days from a string', () => {
    expect(invalidFields(OrderListQueryDto, {})).toEqual([]);
    expect(plainToInstance(OrderListQueryDto, { days: '7' }).days).toBe(7);
  });

  it('AC-17: accepts 1 and 90', () => {
    expect(invalidFields(OrderListQueryDto, { days: '1' })).toEqual([]);
    expect(invalidFields(OrderListQueryDto, { days: '90' })).toEqual([]);
  });

  it.each(['0', '91', '-1', '7.5', 'abc'])('AC-17: rejects days=%s', (days) => {
    expect(invalidFields(OrderListQueryDto, { days })).toEqual(['days']);
  });

  it('accepts a brand string', () => {
    expect(invalidFields(OrderListQueryDto, { brand: 'Kallos' })).toEqual([]);
  });
});
