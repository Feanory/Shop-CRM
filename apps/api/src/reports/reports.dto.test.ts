import { plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { DeadStockQueryDto, GroupedPeriodQueryDto, GroupQueryDto, MovementsQueryDto } from './reports.dto.js';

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
