import { describe, expect, it } from 'vitest';
import { AI_TOOL_NAMES, parseToolArgs } from './ai-tool-args.js';

describe('parseToolArgs', () => {
  it('knows the seven tools of the contract', () => {
    expect([...AI_TOOL_NAMES].sort()).toEqual(
      [
        'dead_stock',
        'order_list',
        'product_sales',
        'products',
        'sales_by_day',
        'sales_by_group',
        'sales_summary',
      ].sort(),
    );
  });

  it('rejects an unknown tool name without throwing', () => {
    const parsed = parseToolArgs('drop_table', {});
    expect(parsed.ok).toBe(false);
  });

  it.each([null, undefined, 'text', 5, []])('rejects arguments that are not an object: %j', (args) => {
    expect(parseToolArgs('order_list', args).ok).toBe(false);
  });

  describe('order_list', () => {
    it('accepts days and brand', () => {
      const parsed = parseToolArgs('order_list', { days: 7, brand: 'Kallos' });
      expect(parsed).toEqual({ ok: true, args: expect.objectContaining({ days: 7, brand: 'Kallos' }) });
    });

    it('accepts empty arguments', () => {
      expect(parseToolArgs('order_list', {}).ok).toBe(true);
    });

    it.each([1, 90])('AC-17: accepts days at the boundary %i', (days) => {
      expect(parseToolArgs('order_list', { days }).ok).toBe(true);
    });

    it.each([0, -1, 91, 7.5, '7', null, Number.NaN])('AC-17: rejects days %j with an error text', (days) => {
      const parsed = parseToolArgs('order_list', { days });
      expect(parsed.ok).toBe(false);
      if (!parsed.ok) {
        expect(parsed.error.length).toBeGreaterThan(0);
      }
    });

    it('rejects a brand that is not a string', () => {
      expect(parseToolArgs('order_list', { brand: 5 }).ok).toBe(false);
    });
  });

  describe('dead_stock', () => {
    it('defaults days to 60', () => {
      expect(parseToolArgs('dead_stock', {})).toEqual({ ok: true, args: expect.objectContaining({ days: 60 }) });
    });

    it('accepts 1-3650 days, like the dead stock report', () => {
      expect(parseToolArgs('dead_stock', { days: 180 }).ok).toBe(true);
      expect(parseToolArgs('dead_stock', { days: 3650 }).ok).toBe(true);
      expect(parseToolArgs('dead_stock', { days: 3651 }).ok).toBe(false);
      expect(parseToolArgs('dead_stock', { days: 0 }).ok).toBe(false);
    });
  });

  describe('products', () => {
    it.each(['all', 'in', 'low', 'out'])('accepts stock %s', (stock) => {
      expect(parseToolArgs('products', { stock }).ok).toBe(true);
    });

    it('rejects an unknown stock filter', () => {
      expect(parseToolArgs('products', { stock: 'plenty' }).ok).toBe(false);
    });

    it('accepts a query and empty arguments', () => {
      expect(parseToolArgs('products', { query: 'мус' }).ok).toBe(true);
      expect(parseToolArgs('products', {}).ok).toBe(true);
    });
  });

  describe.each(['product_sales', 'sales_summary', 'sales_by_day'])('%s dates', (tool) => {
    it('accepts from and to as YYYY-MM-DD', () => {
      const parsed = parseToolArgs(tool, { from: '2026-12-01', to: '2026-12-02' });
      expect(parsed).toEqual({ ok: true, args: expect.objectContaining({ from: '2026-12-01', to: '2026-12-02' }) });
    });

    it('accepts a single day (from equals to)', () => {
      expect(parseToolArgs(tool, { from: '2026-12-02', to: '2026-12-02' }).ok).toBe(true);
    });

    it('rejects missing from or to', () => {
      expect(parseToolArgs(tool, { from: '2026-12-01' }).ok).toBe(false);
      expect(parseToolArgs(tool, { to: '2026-12-01' }).ok).toBe(false);
      expect(parseToolArgs(tool, {}).ok).toBe(false);
    });

    it.each(['2026-13-01', '2026-02-30', '02.12.2026', '2026-12-02T10:00:00Z', 'yesterday', ''])(
      'rejects the date %j',
      (date) => {
        expect(parseToolArgs(tool, { from: date, to: '2026-12-02' }).ok).toBe(false);
      },
    );

    it('rejects from later than to', () => {
      expect(parseToolArgs(tool, { from: '2026-12-03', to: '2026-12-02' }).ok).toBe(false);
    });
  });

  describe('sales_by_group', () => {
    it.each(['brand', 'category'])('accepts groupBy %s', (groupBy) => {
      expect(parseToolArgs('sales_by_group', { from: '2026-12-01', to: '2026-12-02', groupBy }).ok).toBe(true);
    });

    it('rejects a missing or unknown groupBy', () => {
      expect(parseToolArgs('sales_by_group', { from: '2026-12-01', to: '2026-12-02' }).ok).toBe(false);
      expect(parseToolArgs('sales_by_group', { from: '2026-12-01', to: '2026-12-02', groupBy: 'supplier' }).ok).toBe(
        false,
      );
    });
  });

  it('product_sales accepts an optional query', () => {
    expect(parseToolArgs('product_sales', { from: '2026-12-01', to: '2026-12-02', query: 'Kallos' }).ok).toBe(true);
  });
});
