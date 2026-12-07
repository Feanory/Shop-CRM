import { Injectable, Logger } from '@nestjs/common';
import type { OrderList } from '@crm/shared';
import { Prisma } from '../generated/prisma/client.js';
import { ErrorReporter } from '../error-tracking/error-reporter.js';
import { OrderListService } from '../reports/order-list.service.js';
import { ReportsService } from '../reports/reports.service.js';
import { ProductsService } from '../products/products.service.js';
import { kyivDayRange } from '../sales/kyiv-day.js';
import { AI_MAX_ROWS, AiSalesService } from './ai-sales.service.js';
import { parseToolArgs } from './ai-tool-args.js';

export { AI_TOOL_DEFINITIONS } from './ai-tool-definitions.js';

export interface ToolResult {
  total: number;
  rows: Record<string, unknown>[];
}

export type ToolOutcome =
  | { ok: true; result: ToolResult; orderList?: OrderList }
  | { ok: false; error: string };

type MoneyValue = Prisma.Decimal | string | number;

const money = (value: MoneyValue): string => new Prisma.Decimal(value).toFixed(2);

const capped = (rows: Record<string, unknown>[], total = rows.length): ToolResult => ({
  total,
  rows: rows.slice(0, AI_MAX_ROWS),
});

interface PeriodRange {
  start: string;
  end: string;
}

/** Whole Kyiv days from..to as ISO instants; the end is the last millisecond of the last day. */
const periodRange = (from: string, to: string): PeriodRange => ({
  start: kyivDayRange(from).gte.toISOString(),
  end: new Date(kyivDayRange(to).lt.getTime() - 1).toISOString(),
});

/**
 * Read-only data tools for the model. Every row is built from an explicit list of allowed
 * fields, so costs, people, suppliers and notes cannot get into a result.
 */
@Injectable()
export class AiToolsService {
  private readonly logger = new Logger(AiToolsService.name);

  constructor(
    private readonly orderListService: OrderListService,
    private readonly reports: ReportsService,
    private readonly products: ProductsService,
    private readonly aiSales: AiSalesService,
    private readonly reporter: ErrorReporter,
  ) {}

  /** Runs one tool. Never throws: a problem becomes `ok: false` for the model. */
  async run(name: string, args: unknown, now: Date): Promise<ToolOutcome> {
    const parsed = parseToolArgs(name, args);
    if (!parsed.ok) {
      return { ok: false, error: parsed.error };
    }
    try {
      return await this.runParsed(name, parsed.args, now);
    } catch (error) {
      // Tool name and error only: the arguments came from the model and may hold user text.
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`AI tool ${name} failed: ${message}`);
      this.reporter.report(error, { tool: name });
      return { ok: false, error: 'The data is temporarily unavailable' };
    }
  }

  private async runParsed(name: string, args: Record<string, unknown>, now: Date): Promise<ToolOutcome> {
    if (name === 'order_list') {
      return this.orderList(args, now);
    }
    if (name === 'products') {
      return this.productList(args);
    }
    if (name === 'product_sales') {
      return this.productSales(args);
    }
    if (name === 'dead_stock') {
      return this.deadStock(args, now);
    }
    if (name === 'sales_summary') {
      return this.salesSummary(args);
    }
    if (name === 'sales_by_day') {
      return this.salesByDay(args);
    }
    return this.salesByGroup(args);
  }

  private async productSales(args: Record<string, unknown>): Promise<ToolOutcome> {
    const result = await this.aiSales.productSales({
      from: args.from as string,
      to: args.to as string,
      query: args.query as string | undefined,
    });
    return { ok: true, result };
  }

  private async deadStock(args: Record<string, unknown>, now: Date): Promise<ToolOutcome> {
    const result = await this.aiSales.deadStock({ days: args.days as number }, now);
    return { ok: true, result: capped(result.rows, result.total) };
  }

  private async salesSummary(args: Record<string, unknown>): Promise<ToolOutcome> {
    const { start, end } = periodRange(args.from as string, args.to as string);
    const summary = await this.reports.summary(start, end);
    const row = { revenue: summary.revenue, returns: summary.returns, receipts: summary.receipts };
    return { ok: true, result: capped([row]) };
  }

  private async salesByDay(args: Record<string, unknown>): Promise<ToolOutcome> {
    const { start, end } = periodRange(args.from as string, args.to as string);
    const days = (await this.reports.salesByDay(start, end)) as {
      day: string;
      receipts: number;
      discount: MoneyValue;
      revenue: MoneyValue;
    }[];
    const rows = days.map((day) => ({
      day: day.day,
      receipts: day.receipts,
      discount: money(day.discount),
      revenue: money(day.revenue),
    }));
    return { ok: true, result: capped(rows) };
  }

  private async salesByGroup(args: Record<string, unknown>): Promise<ToolOutcome> {
    const { start, end } = periodRange(args.from as string, args.to as string);
    const groups = (await this.reports.salesByGroup(args.groupBy as 'brand' | 'category', start, end)) as {
      group: string;
      quantity: number;
      discount: MoneyValue;
      revenue: MoneyValue;
    }[];
    const rows = groups.map((group) => ({
      group: group.group,
      quantity: group.quantity,
      discount: money(group.discount),
      revenue: money(group.revenue),
    }));
    return { ok: true, result: capped(rows) };
  }

  private async orderList(args: Record<string, unknown>, now: Date): Promise<ToolOutcome> {
    const list = await this.orderListService.orderList(
      args.days as number | undefined,
      args.brand as string | undefined,
      now,
    );
    const sorted = [...list.items].sort((a, b) => b.order - a.order);
    const rows = sorted.map((item) => ({
      name: item.name,
      sku: item.sku,
      brand: item.brand,
      stock: item.stock,
      sold: item.sold,
      order: item.order,
    }));
    return { ok: true, result: capped(rows), orderList: list };
  }

  private async productList(args: Record<string, unknown>): Promise<ToolOutcome> {
    const page = await this.products.list({
      q: args.query as string | undefined,
      stock: args.stock as 'all' | 'in' | 'low' | 'out' | undefined,
      sort: 'name',
      order: 'asc',
      page: 1,
      pageSize: AI_MAX_ROWS,
    });
    const rows = page.items.map((product) => ({
      name: product.name,
      sku: product.sku,
      brand: product.brand,
      category: product.category,
      stock: product.stock,
      minStock: product.minStock,
      retailPrice: money(product.retailPrice),
    }));
    return { ok: true, result: capped(rows, page.total) };
  }
}
